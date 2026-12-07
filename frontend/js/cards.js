 requireAuth();

const MAX_CARDS = 5;
const BRANDS = { visa: "VISA", mastercard: "Mastercard" };

let cards = [];
let modalSubmitHandler = null;

document.addEventListener("DOMContentLoaded", () => {
    loadAll();

    document.getElementById("modal").addEventListener("mousedown", (e) => {
        if (e.target.id === "modal") closeModal();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeModal();
    });
    document.addEventListener("click", (e) => {
        const el = e.target.closest("[data-copy]");
        if (el) copyText(el.dataset.copy);
    });
});

async function apiFetch(path, options = {}) {
    let res;
    try {
        res = await fetch(`${API_URL}${path}`, { headers: getAuthHeaders(), ...options });
    } catch (e) {
        throw new Error("Помилка з'єднання з сервером");
    }
    if (res.status === 401) {
        logout();
        throw new Error("Сесію завершено. Увійдіть знову.");
    }
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw new Error(extractErrorMessage(data, "Помилка запиту"));
    return data;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
}

function formatMoney(value, currency) {
    try {
        return new Intl.NumberFormat("uk-UA", { style: "currency", currency }).format(value);
    } catch (e) {
        return `${Number(value).toFixed(2)} ${currency}`;
    }
}

function formatCardNumber(number) {
    return number.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatIban(iban) {
    return iban.replace(/(.{4})(?=.)/g, "$1 ");
}

function findCard(id) {
    return cards.find((c) => c.id === id);
}

function maskedNumber(card) {
    return `•••• ${card.card_number.slice(-4)}`;
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        showAlert("Скопійовано");
    } catch (e) {
        showAlert("Не вдалося скопіювати", "error");
    }
}

async function loadAll() {
    try {
        const [list, summary] = await Promise.all([
            apiFetch("/cards/my-cards"),
            apiFetch("/cards/summary")
        ]);
        cards = list;
        renderSummary(summary);
        renderCards();
    } catch (err) {
        document.getElementById("cards-list").innerHTML = "";
        showAlert(err.message, "error");
    }
}

function renderSummary(summary) {
    document.getElementById("cards-count").textContent = `Активних карток: ${summary.cards_count}`;
    const entries = Object.entries(summary.balances);
    document.getElementById("summary").innerHTML = entries.length
        ? entries.map(([currency, sum]) => `
            <div class="summary-item">
                <span class="muted">${escapeHtml(currency)}</span>
                <strong>${formatMoney(sum, currency)}</strong>
            </div>`).join("")
        : `<p class="muted">Немає активних карток</p>`;
}

function renderCards() {
    const box = document.getElementById("cards-list");
    document.getElementById("cards-limit").textContent = `${cards.length} / ${MAX_CARDS}`;
    document.getElementById("create-btn").disabled = cards.length >= MAX_CARDS;

    if (!cards.length) {
        box.innerHTML = `<div class="card empty">
            <h3>Карток ще немає</h3>
            <p class="muted">Випустіть першу віртуальну картку у формі вище.</p>
        </div>`;
        return;
    }
    box.innerHTML = cards.map(cardTemplate).join("");
}

function cardTemplate(c) {
    const blocked = c.status === "blocked";
    const brand = BRANDS[c.card_type] || escapeHtml(c.card_type);
    return `
    <article class="bank-card-wrap">
        <div class="bank-card ${escapeHtml(c.card_type)} ${blocked ? "is-blocked" : ""}">
            <div class="bank-card-top">
                <span class="brand">${brand}</span>
                <span class="badge">${blocked ? "Заблоковано" : "Активна"}</span>
            </div>
            <div class="bank-card-number" data-copy="${escapeHtml(c.card_number)}"
                 title="Натисніть, щоб скопіювати">${formatCardNumber(escapeHtml(c.card_number))}</div>
            <div class="bank-card-bottom">
                <div>
                    <span class="label">Баланс</span>
                    <span class="balance">${formatMoney(c.balance, c.currency)}</span>
                </div>
                <span class="currency">${escapeHtml(c.currency)}</span>
            </div>
        </div>

        <div class="bank-card-info">
            <div class="row iban">
                <span>IBAN</span>
                <button type="button" class="link-btn" data-copy="${escapeHtml(c.iban)}"
                        title="Натисніть, щоб скопіювати">${formatIban(escapeHtml(c.iban))}</button>
            </div>
            <div class="row"><span>Ліміт на день</span><strong>${formatMoney(c.daily_limit, c.currency)}</strong></div>
            <div class="row"><span>Ліміт на місяць</span><strong>${formatMoney(c.monthly_limit, c.currency)}</strong></div>
        </div>

        <div class="bank-card-actions">
            <button class="btn btn-primary" onclick="openTopUp(${c.id})" ${blocked ? "disabled" : ""}>Поповнити</button>
            <button class="btn btn-secondary" onclick="openLimits(${c.id})">Ліміти</button>
            <button class="btn btn-secondary" onclick="openPin(${c.id})">PIN-код</button>
            <button class="btn ${blocked ? "btn-outline" : "btn-danger"}" onclick="toggleBlock(${c.id})">
                ${blocked ? "Розблокувати" : "Заблокувати"}
            </button>
        </div>
    </article>`;
}

async function handleCreateCard(e) {
    e.preventDefault();
    const btn = document.getElementById("create-btn");
    btn.disabled = true;
    try {
        await apiFetch("/cards/create", {
            method: "POST",
            body: JSON.stringify({
                card_type: document.getElementById("card-type").value,
                currency: document.getElementById("card-currency").value
            })
        });
        showAlert("Картку випущено!");
        await loadAll();
    } catch (err) {
        showAlert(err.message, "error");
    } finally {
        btn.disabled = cards.length >= MAX_CARDS;
    }
}

async function toggleBlock(id) {
    const card = findCard(id);
    if (!card) return;
    const blocked = card.status === "blocked";
    if (!blocked && !confirm("Заблокувати цю картку? Користуватися нею буде неможливо до розблокування.")) return;

    try {
        await apiFetch(`/cards/${id}/${blocked ? "unblock" : "block"}`, { method: "POST" });
        showAlert(blocked ? "Картку розблоковано" : "Картку заблоковано");
        await loadAll();
    } catch (err) {
        showAlert(err.message, "error");
    }
}

function openTopUp(id) {
    const card = findCard(id);
    if (!card) return;
    openModal({
        title: "Поповнення картки",
        hint: `Демо-поповнення картки ${maskedNumber(card)} (${card.currency})`,
        submitText: "Поповнити",
        fields: [{ id: "f-amount", label: `Сума, ${card.currency}`, type: "number", attrs: 'min="0.01" step="0.01"' }],
        onSubmit: async () => {
            const amount = parseFloat(document.getElementById("f-amount").value);
            if (!(amount > 0)) throw new Error("Сума має бути більшою за 0");
            await apiFetch(`/cards/${id}/topup`, { method: "POST", body: JSON.stringify({ amount }) });
            showAlert("Картку поповнено");
        }
    });
}

function openLimits(id) {
    const card = findCard(id);
    if (!card) return;
    openModal({
        title: "Ліміти картки",
        hint: `Картка ${maskedNumber(card)}. Денний ліміт не може перевищувати місячний.`,
        submitText: "Зберегти",
        fields: [
            { id: "f-daily", label: `Денний ліміт, ${card.currency}`, type: "number", value: card.daily_limit, attrs: 'min="0.01" step="0.01"' },
            { id: "f-monthly", label: `Місячний ліміт, ${card.currency}`, type: "number", value: card.monthly_limit, attrs: 'min="0.01" step="0.01"' }
        ],
        onSubmit: async () => {
            const daily = parseFloat(document.getElementById("f-daily").value);
            const monthly = parseFloat(document.getElementById("f-monthly").value);
            if (!(daily > 0) || !(monthly > 0)) throw new Error("Ліміти мають бути більшими за 0");
            if (daily > monthly) throw new Error("Денний ліміт не може перевищувати місячний");
            await apiFetch(`/cards/${id}/limits`, {
                method: "PUT",
                body: JSON.stringify({ daily_limit: daily, monthly_limit: monthly })
            });
            showAlert("Ліміти оновлено");
        }
    });
}

function openPin(id) {
    const card = findCard(id);
    if (!card) return;
    openModal({
        title: "PIN-код картки",
        hint: `Картка ${maskedNumber(card)}. PIN складається з 4 цифр і зберігається в захищеному (хешованому) вигляді.`,
        submitText: "Встановити PIN",
        fields: [{
            id: "f-pin", label: "Новий PIN", type: "password",
            attrs: 'inputmode="numeric" pattern="\\d{4}" maxlength="4" autocomplete="off" title="Рівно 4 цифри"'
        }],
        onSubmit: async () => {
            const pin = document.getElementById("f-pin").value;
            if (!/^\d{4}$/.test(pin)) throw new Error("PIN має складатися рівно з 4 цифр");
            await apiFetch(`/cards/${id}/pin`, { method: "PUT", body: JSON.stringify({ pin }) });
            showAlert("PIN встановлено");
        }
    });
}

function openModal({ title, hint = "", fields, submitText, onSubmit }) {
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-hint").textContent = hint;
    document.getElementById("modal-submit").textContent = submitText;
    document.getElementById("modal-error").classList.add("hidden");
    document.getElementById("modal-fields").innerHTML = fields.map((f) => `
        <div class="form-group">
            <label for="${f.id}">${escapeHtml(f.label)}</label>
            <input id="${f.id}" type="${f.type || "text"}" value="${escapeHtml(f.value ?? "")}" ${f.attrs || ""} required>
        </div>`).join("");

    modalSubmitHandler = onSubmit;
    document.getElementById("modal").classList.remove("hidden");
    document.getElementById(fields[0].id).focus();
}

function closeModal() {
    document.getElementById("modal").classList.add("hidden");
    modalSubmitHandler = null;
}

async function handleModalSubmit(e) {
    e.preventDefault();
    if (!modalSubmitHandler) return;

    const btn = document.getElementById("modal-submit");
    const errorBox = document.getElementById("modal-error");
    btn.disabled = true;
    errorBox.classList.add("hidden");
    try {
        await modalSubmitHandler();
        closeModal();
        await loadAll();
    } catch (err) {
        errorBox.textContent = err.message;
        errorBox.classList.remove("hidden");
    } finally {
        btn.disabled = false;
    }
}
