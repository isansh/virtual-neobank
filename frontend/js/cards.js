const createCardForm = document.getElementById("create-card-form");
const cardsStatus = document.getElementById("cards-status");
const cardsList = document.getElementById("cards-list");
const cardTemplate = document.getElementById("card-template");

async function requestCards(path, payload) {
    const options = { headers: getAuthHeaders() };
    if (payload !== undefined) {
        options.method = "POST";
        options.body = JSON.stringify(payload);
    }

    const response = await fetch(`${API_URL}/cards${path}`, options);
    const data = await response.json();
    if (!response.ok) {
        throw new Error(extractErrorMessage(data, "Не вдалося виконати операцію з карткою."));
    }
    return data;
}

function renderCard(card) {
    const entry = cardTemplate.content.firstElementChild.cloneNode(true);
    const balance = entry.querySelector(".card-balance");
    const topUpForm = entry.querySelector("form");
    const topUpButton = topUpForm.querySelector("button");
    const format = new Intl.NumberFormat("uk-UA", { style: "currency", currency: card.currency });

    function updateCard(details) {
        balance.textContent = `Баланс ${format.format(details.balance)}`;
        topUpForm.hidden = details.status !== "active";
        entry.querySelector(".blocked-card").classList.toggle("hidden", !topUpForm.hidden);
    }

    entry.querySelector(".card-title").textContent = card.card_type === "visa" ? "Visa" : "Mastercard";
    entry.querySelector(".card-number").textContent = card.card_number;
    updateCard(card);

    topUpForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (topUpButton.disabled) return;

        topUpButton.disabled = true;
        try {
            const amount = topUpForm.elements.namedItem("amount").valueAsNumber;
            const updated = await requestCards(`/${card.id}/topup`, { amount });
            updateCard(updated);
            topUpForm.reset();
            showAlert("Баланс поповнено.");
        } catch (error) {
            showAlert(error.message, "error");
        } finally {
            topUpButton.disabled = false;
        }
    });

    return entry;
}

createCardForm.addEventListener("submit", async event => {
    event.preventDefault();
    const button = createCardForm.querySelector("button");
    if (button.disabled) return;

    button.disabled = true;
    try {
        const payload = Object.fromEntries(new FormData(createCardForm));
        const card = await requestCards("/create", payload);
        cardsList.prepend(renderCard(card));
        cardsStatus.textContent = "";
        showAlert("Картку випущено.");
    } catch (error) {
        showAlert(error.message, "error");
    } finally {
        button.disabled = false;
    }
});

async function loadCards() {
    cardsStatus.textContent = "Завантаження карток…";
    try {
        const cards = await requestCards("/my-cards");
        cardsList.replaceChildren(...cards.map(renderCard));
        cardsStatus.textContent = cards.length ? "" : "Випустіть першу картку, щоб поповнити баланс.";
    } catch (error) {
        cardsStatus.textContent = `Не вдалося завантажити картки. ${error.message}`;
    } finally {
        createCardForm.querySelector("button").disabled = false;
    }
}

requireAuth();
if (getToken()) {
    loadCards();
}
