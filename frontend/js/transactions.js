const transferForm = document.getElementById("transfer-form");
const senderCard = document.getElementById("sender-card");
const transferButton = document.getElementById("transfer-button");
const cardsStatus = document.getElementById("cards-status");
const historyFilter = document.getElementById("history-filter");
const historyStatus = document.getElementById("history-status");
const historyTable = document.getElementById("history-table");
const historyRows = document.getElementById("history-rows");
const dateFormat = new Intl.DateTimeFormat("uk-UA", {
    dateStyle: "short",
    timeStyle: "short"
});

let cards = new Map();
let historyRequest = 0;

async function transactionRequest(path, options = {}) {
    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: getAuthHeaders()
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(extractErrorMessage(data, "Не вдалося виконати запит"));
    }
    return data;
}

function formatAmount(amount, currency) {
    return amount.toLocaleString("uk-UA", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }) + (currency ? ` ${currency}` : "");
}

async function loadTransferCards(preselected = "") {
    senderCard.disabled = true;
    transferButton.disabled = true;
    cardsStatus.textContent = "Завантаження карток…";
    try {
        const userCards = await transactionRequest("/cards/my-cards");
        cards = new Map(userCards.map(card => [card.card_number, card]));
        senderCard.options.length = 1;

        for (const card of userCards.filter(card => card.status === "active")) {
            const label = `•••• ${card.card_number.slice(-4)} · ${formatAmount(card.balance, card.currency)}`;
            senderCard.add(new Option(label, card.card_number, false, card.card_number === preselected));
        }

        const hasActiveCards = senderCard.options.length > 1;
        senderCard.disabled = !hasActiveCards;
        transferButton.disabled = !hasActiveCards;
        cardsStatus.textContent = hasActiveCards ? "" : "Для переказу потрібна активна картка.";
    } catch (error) {
        cardsStatus.textContent = `Не вдалося завантажити картки. ${error.message}`;
    }
}

async function loadTransactionHistory() {
    const request = ++historyRequest;
    historyTable.classList.add("hidden");
    historyStatus.textContent = "Завантаження історії…";

    try {
        const transactions = await transactionRequest(
            `/transactions/history?tx_type=${historyFilter.value}`
        );
        if (request !== historyRequest) return;

        const rows = document.createDocumentFragment();
        for (const transaction of transactions) {
            const card = cards.get(transaction.sender_card_number) ?? cards.get(transaction.receiver_card_number);
            const row = document.createElement("tr");
            const values = [
                dateFormat.format(new Date(transaction.timestamp)),
                `•••• ${transaction.sender_card_number.slice(-4)}`,
                `•••• ${transaction.receiver_card_number.slice(-4)}`,
                formatAmount(transaction.amount, card?.currency),
                transaction.description
            ];
            for (const value of values) {
                row.insertCell().textContent = value;
            }
            rows.append(row);
        }
        historyRows.replaceChildren(rows);
        historyTable.classList.toggle("hidden", transactions.length === 0);
        historyStatus.textContent = transactions.length ? "" : "Операцій за цим фільтром немає.";
    } catch (error) {
        if (request === historyRequest) {
            historyStatus.textContent = `Не вдалося завантажити історію. ${error.message}`;
        }
    }
}

transferForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (transferButton.disabled) return;

    const sender = senderCard.value;
    transferButton.disabled = true;
    try {
        await transactionRequest("/transactions/transfer", {
            method: "POST",
            body: JSON.stringify({
                sender_card_number: sender,
                receiver_card_number: document.getElementById("receiver-card").value,
                amount: document.getElementById("amount").value,
                description: document.getElementById("description").value
            })
        });
    } catch (error) {
        showAlert(error.message, "error");
        transferButton.disabled = false;
        return;
    }

    transferForm.reset();
    showAlert("Переказ виконано.");
    await loadTransferCards(sender);
    await loadTransactionHistory();
});

requireAuth();
if (getToken()) {
    loadTransferCards().then(() => {
        historyFilter.addEventListener("change", loadTransactionHistory);
        return loadTransactionHistory();
    });
}
