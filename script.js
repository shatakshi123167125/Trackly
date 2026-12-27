
/* ==========================================
   TRACKLY — MAIN JAVASCRIPT
   Version 1.0
========================================== */

const Trackly = {
    currency: "INR",

    data: {
        cash: 0,
        accounts: [],
        transactions: [],
        budgets: [],
        goals: [],
        deadlines: [],
        vault: []
    }
};

const $ = (id) => document.getElementById(id);

const save = () => {
    localStorage.setItem("trackly_data", JSON.stringify(Trackly.data));
};

const load = () => {
    try {
        const stored = JSON.parse(localStorage.getItem("trackly_data"));

        if (stored && typeof stored === "object") {
            Trackly.data = {
                ...Trackly.data,
                ...stored
            };
        }
    } catch {
        console.warn("Could not load Trackly data.");
    }
};

const money = (amount) => {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: Trackly.currency,
        maximumFractionDigits: 2
    }).format(Number(amount) || 0);
};

const escapeHTML = (value) => {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
};

const totalBank = () =>
    Trackly.data.accounts.reduce(
        (sum, account) => sum + Number(account.balance || 0), 0
    );

const totalMoney = () =>
    Number(Trackly.data.cash || 0) + totalBank();

function toast(message) {
    const container = $("toast-container");
    const element = document.createElement("div");

    element.className = "toast";
    element.textContent = message;

    container.appendChild(element);

    setTimeout(() => element.remove(), 3000);
}


/* ==========================================
   NAVIGATION
========================================== */

const pageNames = {
    dashboard: "Dashboard",
    money: "Money",
    transactions: "Transactions",
    budgets: "Budgets",
    analytics: "Analytics",
    goals: "Savings Goals",
    deadlines: "Deadlines",
    vault: "Vault",
    settings: "Settings"
};

function navigate(page) {
    if (!pageNames[page]) return;

    if (page === "money" && !moneyUnlocked) {
        unlockMoney();
        if (!moneyUnlocked) return;
    }

    if (page === "vault" && !vaultUnlocked) {
        toast("Vault security is not available in this demo.");
        return;
    }

    document.querySelectorAll(".page-section").forEach(section => {
        section.classList.remove("active");
    });

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.remove("active");
    });

    const section = $(`${page}-page`);
    if (section) section.classList.add("active");

    const nav = document.querySelector(
        `.nav-item[data-page="${page}"]`
    );

    if (nav) nav.classList.add("active");

    $("current-page-name").textContent = pageNames[page];

    renderAll();

    window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
        navigate(button.dataset.page);
    });
});


/* ==========================================
   MODAL SYSTEM
========================================== */

const modal = $("modal-overlay");
const modalForm = $("modal-form");

function openModal(title, fields, callback) {
    $("modal-title").textContent = title;

    $("modal-fields").innerHTML = fields.map(field => {
        const required = field.required !== false ? "required" : "";

        if (field.type === "select") {
            return `
                <label>
                    ${escapeHTML(field.label)}
                    <select name="${escapeHTML(field.name)}" ${required}>
                        ${field.options.map(option => `
                            <option value="${escapeHTML(option.value)}">
                                ${escapeHTML(option.label)}
                            </option>
                        `).join("")}
                    </select>
                </label>
            `;
        }

        return `
            <label>
                ${escapeHTML(field.label)}
                <input
                    type="${field.type || "text"}"
                    name="${escapeHTML(field.name)}"
                    placeholder="${escapeHTML(field.placeholder || "")}"
                    ${field.min !== undefined ? `min="${field.min}"` : ""}
                    ${field.step ? `step="${field.step}"` : ""}
                    ${required}
                >
            </label>
        `;
    }).join("");

    modal.classList.add("active");

    modalForm.onsubmit = (event) => {
        event.preventDefault();

        const formData = new FormData(modalForm);
        const values = Object.fromEntries(formData.entries());

        callback(values);
        closeModal();
    };
}

function closeModal() {
    modal.classList.remove("active");
    modalForm.reset();
}

$("close-modal").addEventListener("click", closeModal);
$("cancel-modal").addEventListener("click", closeModal);

modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
});


/* ==========================================
   MONEY SECURITY — DEMO ONLY
========================================== */

// This is a local prototype lock, NOT secure authentication.
// Do not use a real password here.

let moneyUnlocked = false;
let vaultUnlocked = false;

async function hashDemoPassword(password) {
    const bytes = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest("SHA-256", bytes);

    return Array.from(new Uint8Array(digest))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

async function unlockMoney() {
    if (!localStorage.getItem("trackly_money_demo_hash")) {
        const password = prompt(
            "First-time setup: create a DEMO password for Money."
        );

        if (!password) return;

        if (password.length < 6) {
            toast("Use at least 6 characters.");
            return;
        }

        const confirmation = prompt("Confirm your demo password.");

        if (password !== confirmation) {
            toast("Passwords do not match.");
            return;
        }

        const hash = await hashDemoPassword(password);

        localStorage.setItem("trackly_money_demo_hash", hash);

        moneyUnlocked = true;
        navigateUnlockedMoney();
        return;
    }

    const password = prompt("Enter your demo Money password.");

    if (!password) return;

    const hash = await hashDemoPassword(password);
    const savedHash = localStorage.getItem("trackly_money_demo_hash");

    if (hash === savedHash) {
        moneyUnlocked = true;
        navigateUnlockedMoney();
    } else {
        toast("Incorrect password.");
    }
}

function navigateUnlockedMoney() {
    navigate("money");
}

function lockMoney() {
    moneyUnlocked = false;
}

function changeDemoPassword() {
    if (!moneyUnlocked) {
        toast("Unlock Money first.");
        return;
    }

    const password = prompt("Enter a new DEMO password.");

    if (!password || password.length < 6) {
        toast("Password must be at least 6 characters.");
        return;
    }

    hashDemoPassword(password).then(hash => {
        localStorage.setItem("trackly_money_demo_hash", hash);
        toast("Demo password updated.");
    });
}


/* ==========================================
   MONEY — CASH
========================================== */

function editCash() {
    openModal("Update Cash Balance", [
        {
            name: "balance",
            label: "Current cash in hand",
            type: "number",
            min: 0,
            step: "0.01"
        }
    ], values => {
        Trackly.data.cash = Number(values.balance);

        save();
        renderAll();

        toast("Cash balance updated.");
    });
}

$("edit-cash-button").addEventListener("click", editCash);


/* ==========================================
   MONEY — ACCOUNTS
========================================== */

function addAccount() {
    openModal("Add Bank Account", [
        {
            name: "name",
            label: "Account name",
            placeholder: "e.g. Savings account"
        },
        {
            name: "balance",
            label: "Starting balance",
            type: "number",
            min: 0,
            step: "0.01"
        }
    ], values => {
        Trackly.data.accounts.push({
            id: crypto.randomUUID(),
            name: values.name,
            balance: Number(values.balance)
        });

        save();
        renderAll();

        toast("Account added successfully.");
    });
}

$("add-account-button").addEventListener("click", addAccount);
$("new-account-button").addEventListener("click", addAccount);


/* ==========================================
   TRANSACTIONS
========================================== */

function transactionForm() {
    const sources = [
        { value: "cash", label: "Cash in hand" },
        ...Trackly.data.accounts.map(account => ({
            value: account.id,
            label: account.name
        }))
    ];

    if (!sources.length) {
        toast("Add an account before recording a transaction.");
        return;
    }

    openModal("New Transaction", [
        {
            name: "type",
            label: "Transaction type",
            type: "select",
            options: [
                { value: "income", label: "Income" },
                { value: "expense", label: "Expense" }
            ]
        },
        {
            name: "title",
            label: "Description",
            placeholder: "e.g. Shopping"
        },
        {
            name: "amount",
            label: "Amount",
            type: "number",
            min: 0.01,
            step: "0.01"
        },
        {
            name: "category",
            label: "Category",
            type: "select",
            options: [
                "Food", "Shopping", "Transport",
                "Education", "Entertainment",
                "Bills", "Salary", "Other"
            ].map(item => ({
                value: item,
                label: item
            }))
        },
        {
            name: "source",
            label: "Payment source",
            type: "select",
            options: sources
        },
        {
            name: "date",
            label: "Date",
            type: "date"
        }
    ], values => {

        const amount = Number(values.amount);

        if (!Number.isFinite(amount) || amount <= 0) {
            toast("Enter a valid amount.");
            return;
        }

        const source = values.source;

        if (source === "cash") {
            if (values.type === "expense" &&
                amount > Trackly.data.cash) {
                toast("Insufficient cash balance.");
                return;
            }

            Trackly.data.cash +=
                values.type === "income" ? amount : -amount;

        } else {
            const account = Trackly.data.accounts.find(
                item => item.id === source
            );

            if (!account) return;

            if (values.type === "expense" &&
                amount > account.balance) {
                toast("Insufficient account balance.");
                return;
            }

            account.balance +=
                values.type === "income" ? amount : -amount;
        }

        Trackly.data.transactions.unshift({
            id: crypto.randomUUID(),
            ...values,
            amount,
            created: new Date().toISOString()
        });

        save();
        renderAll();

        toast("Transaction recorded.");
    });

    const dateInput = modalForm.querySelector('[name="date"]');

    if (dateInput) {
        dateInput.value = new Date().toISOString().slice(0, 10);
    }
}

$("add-transaction-button").addEventListener(
    "click", transactionForm
);

$("quick-add-button").addEventListener(
    "click", transactionForm
);


/* ==========================================
   BUDGETS
========================================== */

function addBudget() {
    openModal("Create Budget", [
        {
            name: "name",
            label: "Budget name",
            placeholder: "e.g. Shopping"
        },
        {
            name: "amount",
            label: "Budget limit",
            type: "number",
            min: 0.01,
            step: "0.01"
        }
    ], values => {

        Trackly.data.budgets.push({
            id: crypto.randomUUID(),
            name: values.name,
            amount: Number(values.amount)
        });

        save();
        renderAll();

        toast("Budget created.");
    });
}

$("add-budget-button").addEventListener("click", addBudget);


/* ==========================================
   SAVINGS GOALS
========================================== */

function addGoal() {
    openModal("Create Savings Goal", [
        {
            name: "name",
            label: "Goal name",
            placeholder: "e.g. New camera"
        },
        {
            name: "target",
            label: "Target amount",
            type: "number",
            min: 0.01,
            step: "0.01"
        }
    ], values => {

        Trackly.data.goals.push({
            id: crypto.randomUUID(),
            name: values.name,
            target: Number(values.target),
            saved: 0
        });

        save();
        renderAll();

        toast("Savings goal created.");
    });
}

$("add-goal-button").addEventListener("click", addGoal);

function contributeGoal(id) {
    const goal = Trackly.data.goals.find(item => item.id === id);
    if (!goal) return;

    openModal("Add Goal Contribution", [
        {
            name: "amount",
            label: "Contribution amount",
            type: "number",
            min: 0.01,
            step: "0.01"
        }
    ], values => {
        const amount = Number(values.amount);

        if (amount > Trackly.data.cash) {
            toast("Insufficient cash balance.");
            return;
        }

        Trackly.data.cash -= amount;
        goal.saved += amount;

        save();
        renderAll();

        toast("Contribution added.");
    });
}


/* ==========================================
   DEADLINES
========================================== */

function addDeadline() {
    openModal("Add Deadline", [
        {
            name: "title",
            label: "Deadline title",
            placeholder: "e.g. Electricity bill"
        },
        {
            name: "date",
            label: "Due date",
            type: "date"
        },
        {
            name: "description",
            label: "Description",
            placeholder: "Additional details",
            required: false
        }
    ], values => {

        Trackly.data.deadlines.push({
            id: crypto.randomUUID(),
            ...values,
            completed: false
        });

        save();
        renderAll();

        toast("Deadline added.");
    });
}

$("add-deadline-button").addEventListener("click", addDeadline);

function completeDeadline(id) {
    const deadline = Trackly.data.deadlines.find(
        item => item.id === id
    );

    if (!deadline) return;

    deadline.completed = !deadline.completed;

    save();
    renderAll();

    toast(deadline.completed ? "Deadline completed." : "Deadline reopened.");
}


/* ==========================================
   VAULT — LABELS ONLY
========================================== */

// This prototype deliberately does not save actual
// passwords, passcodes or secret credentials.

function addVaultEntry() {
    openModal("Add Vault Label", [
        {
            name: "name",
            label: "Entry name",
            placeholder: "e.g. My email account"
        },
        {
            name: "category",
            label: "Category",
            type: "select",
            options: [
                "Email", "Social Media", "Website", "Other"
            ].map(item => ({
                value: item,
                label: item
            }))
        }
    ], values => {

        Trackly.data.vault.push({
            id: crypto.randomUUID(),
            name: values.name,
            category: values.category
        });

        save();
        renderAll();

        toast("Vault label saved. No password was stored.");
    });
}

$("add-vault-button").addEventListener("click", addVaultEntry);


/* ==========================================
   RENDER ACCOUNTS
========================================== */

function renderAccounts() {
    $("cash-balance").textContent = money(Trackly.data.cash);
    $("bank-balance").textContent = money(totalBank());

    $("accounts-list").innerHTML =
        Trackly.data.accounts.length
        ? Trackly.data.accounts.map(account => `
            <div class="account-row">
                <div class="transaction-left">
                    <div class="transaction-icon">
                        <i class="fa-solid fa-building-columns"></i>
                    </div>
                    <div>
                        <strong>${escapeHTML(account.name)}</strong>
                        <span>Bank account</span>
                    </div>
                </div>
                <strong>${money(account.balance)}</strong>
            </div>
        `).join("")
        : `<div class="empty-state">
            <i class="fa-solid fa-building-columns"></i>
            <p>No accounts added yet.</p>
           </div>`;
}


/* ==========================================
   RENDER TRANSACTIONS
========================================== */

function transactionHTML(transaction) {
    const income = transaction.type === "income";

    return `
        <div class="transaction-row">
            <div class="transaction-left">
                <div class="transaction-icon">
                    <i class="fa-solid ${income
                        ? "fa-arrow-down"
                        : "fa-arrow-up"}"></i>
                </div>

                <div class="transaction-details">
                    <strong>${escapeHTML(transaction.title)}</strong>
                    <span>
                        ${escapeHTML(transaction.category)}
                        · ${escapeHTML(transaction.date)}
                    </span>
                </div>
            </div>

            <span class="${income
                ? "income-amount"
                : "expense-amount"}">
                ${income ? "+" : "-"}${money(transaction.amount)}
            </span>
        </div>
    `;
}

function renderTransactions() {
    const all = Trackly.data.transactions;

    const filter = $("transaction-filter").value;

    const filtered = all.filter(item =>
        filter === "all" || item.type === filter
    );

    $("transactions-list").innerHTML =
        filtered.length
        ? filtered.map(transactionHTML).join("")
        : `<div class="empty-state">
            <i class="fa-solid fa-receipt"></i>
            <p>No transactions found.</p>
           </div>`;

    $("recent-transactions").innerHTML =
        all.length
        ? all.slice(0, 5).map(transactionHTML).join("")
        : `<div class="empty-state">
            <i class="fa-solid fa-receipt"></i>
            <p>No transactions yet.</p>
           </div>`;
}

$("transaction-filter").addEventListener(
    "change", renderTransactions
);


/* ==========================================
   RENDER BUDGETS
========================================== */

function renderBudgets() {
    $("budgets-list").innerHTML =
        Trackly.data.budgets.length
        ? Trackly.data.budgets.map(budget => {

            const spent = Trackly.data.transactions
                .filter(item =>
                    item.type === "expense" &&
                    item.category.toLowerCase() ===
                    budget.name.toLowerCase()
                )
                .reduce((sum, item) => sum + item.amount, 0);

            const percentage = Math.min(
                100, (spent / budget.amount) * 100
            );

            const status = percentage >= 100
                ? "danger"
                : percentage >= 80
                ? "warning"
                : "";

            return `
                <article class="panel">
                    <h3>${escapeHTML(budget.name)}</h3>
                    <h2>${money(spent)}</h2>
                    <p class="subtitle">
                        Budget: ${money(budget.amount)}
                    </p>

                    <div class="progress-track">
                        <div class="progress-fill ${status}"
                            style="width:${percentage}%">
                        </div>
                    </div>

                    <div class="progress-meta">
                        <span>${Math.round(percentage)}% used</span>
                        <span>${money(Math.max(0, budget.amount - spent))} left</span>
                    </div>
                </article>
            `;
        }).join("")
        : `<div class="empty-state">
            <i class="fa-solid fa-chart-pie"></i>
            <p>No budgets created yet.</p>
           </div>`;
}


/* ==========================================
   RENDER GOALS
========================================== */

function renderGoals() {
    const goals = Trackly.data.goals;

    const html = goals.length
        ? goals.map(goal => {
            const percentage = Math.min(
                100, goal.saved / goal.target * 100
            );

            return `
                <article class="panel">
                    <h3>${escapeHTML(goal.name)}</h3>
                    <h2>${money(goal.saved)}</h2>
                    <p class="subtitle">
                        Target: ${money(goal.target)}
                    </p>

                    <div class="progress-track">
                        <div class="progress-fill"
                            style="width:${percentage}%">
                        </div>
                    </div>

                    <div class="progress-meta">
                        <span>${Math.round(percentage)}% saved</span>
                        <span>${money(Math.max(0, goal.target - goal.saved))} remaining</span>
                    </div>

                    <button class="secondary-button"
                        style="margin-top:15px"
                        onclick="contributeGoal('${goal.id}')">
                        Add contribution
                    </button>
                </article>
            `;
        }).join("")
        : `<div class="empty-state">
            <i class="fa-solid fa-bullseye"></i>
            <p>No savings goals created.</p>
           </div>`;

    $("goals-list").innerHTML = html;
    $("dashboard-goals-list").innerHTML = html;
}


/* ==========================================
   RENDER DEADLINES
========================================== */

function renderDeadlines() {
    const sorted = [...Trackly.data.deadlines].sort(
        (a, b) => a.date.localeCompare(b.date)
    );

    const html = sorted.length
        ? sorted.map(deadline => {

            const date = new Date(deadline.date + "T00:00:00");

            const overdue =
                !deadline.completed &&
                date < new Date(new Date().toDateString());

            return `
                <div class="deadline-row">
                    <div class="transaction-left">
                        <div class="deadline-date">
                            <strong>${date.getDate()}</strong>
                            <span>${date.toLocaleString("en", {
                                month: "short"
                            })}</span>
                        </div>

                        <div>
                            <strong>${escapeHTML(deadline.title)}</strong>
                            <span>${escapeHTML(deadline.description || "No description")}</span>
                            ${overdue ? `<span style="color:var(--danger)">Overdue</span>` : ""}
                            ${deadline.completed ? `<span style="color:var(--success)">Completed</span>` : ""}
                        </div>
                    </div>

                    <button class="secondary-button"
                        onclick="completeDeadline('${deadline.id}')">
                        ${deadline.completed ? "Reopen" : "Complete"}
                    </button>
                </div>
            `;
        }).join("")
        : `<div class="empty-state">
            <i class="fa-regular fa-calendar"></i>
            <p>No upcoming deadlines.</p>
           </div>`;

    $("deadlines-list").innerHTML = html;

    $("upcoming-deadlines").innerHTML =
        sorted.filter(item => !item.completed)
            .slice(0, 4)
            .map(item => `
                <div class="deadline-row">
                    <div>
                        <strong>${escapeHTML(item.title)}</strong>
                        <span>${escapeHTML(item.date)}</span>
                    </div>
                </div>
            `).join("") ||
        `<div class="empty-state">
            <p>No upcoming deadlines.</p>
        </div>`;
}


/* ==========================================
   RENDER VAULT LABELS
========================================== */

function renderVault() {
    $("vault-list").innerHTML =
        Trackly.data.vault.length
        ? Trackly.data.vault.map(entry => `
            <div class="vault-entry">
                <div class="vault-entry-info">
                    <div class="vault-entry-icon">
                        <i class="fa-solid fa-lock"></i>
                    </div>
                    <div>
                        <strong>${escapeHTML(entry.name)}</strong>
                        <span>${escapeHTML(entry.category)}</span>
                    </div>
                </div>
                <span class="status-text">Label only</span>
            </div>
        `).join("")
        : `<div class="empty-state">
            <i class="fa-solid fa-shield-halved"></i>
            <p>No vault labels added.</p>
           </div>`;
}


/* ==========================================
   ANALYTICS
========================================== */

function drawBarChart(canvasId, labels, values) {
    const canvas = $(canvasId);
    if (!canvas) return;

    const width = canvas.clientWidth || 400;
    const height = 260;
    const ratio = window.devicePixelRatio || 1;

    canvas.width = width * ratio;
    canvas.height = height * ratio;

    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);

    const max = Math.max(...values, 1);
    const spacing = width / (values.length * 2 + 1);

    ctx.font = "11px DM Sans";
    ctx.textAlign = "center";

    values.forEach((value, index) => {
        const x = spacing + index * spacing * 2;
        const barHeight = (value / max) * 155;
        const y = 190 - barHeight;

        ctx.fillStyle = "#789c88";
        ctx.beginPath();
        ctx.roundRect(x, y, spacing, barHeight, 5);
        ctx.fill();

        ctx.fillStyle = "#8792a2";
        ctx.fillText(labels[index], x + spacing / 2, 215);
    });
}

function renderAnalytics() {
    const now = new Date();

    const currentMonth = Trackly.data.transactions.filter(item => {
        const date = new Date(item.date + "T00:00:00");

        return date.getMonth() === now.getMonth() &&
            date.getFullYear() === now.getFullYear();
    });

    const income = currentMonth
        .filter(item => item.type === "income")
        .reduce((sum, item) => sum + item.amount, 0);

    const expenses = currentMonth
        .filter(item => item.type === "expense")
        .reduce((sum, item) => sum + item.amount, 0);

    drawBarChart(
        "income-expense-chart",
        ["Income", "Expenses"],
        [income, expenses]
    );

    const categories = {};

    currentMonth
        .filter(item => item.type === "expense")
        .forEach(item => {
            categories[item.category] =
                (categories[item.category] || 0) + item.amount;
        });

    const entries = Object.entries(categories);

    drawBarChart(
        "category-chart",
        entries.map(item => item[0]),
        entries.map(item => item[1])
    );
}


/* ==========================================
   DASHBOARD
========================================== */

function renderDashboard() {
    const now = new Date();

    const monthTransactions = Trackly.data.transactions.filter(item => {
        const date = new Date(item.date + "T00:00:00");

        return date.getMonth() === now.getMonth() &&
            date.getFullYear() === now.getFullYear();
    });

    const income = monthTransactions
        .filter(item => item.type === "income")
        .reduce((sum, item) => sum + item.amount, 0);

    const expenses = monthTransactions
        .filter(item => item.type === "expense")
        .reduce((sum, item) => sum + item.amount, 0);

    $("dashboard-total").textContent = money(totalMoney());
    $("dashboard-income").textContent = money(income);
    $("dashboard-expenses").textContent = money(expenses);

    $("dashboard-goals").textContent =
        Trackly.data.goals.length;
}


/* ==========================================
   SETTINGS
========================================== */

$("currency-setting").addEventListener("change", event => {
    Trackly.currency = event.target.value;

    localStorage.setItem("trackly_currency", Trackly.currency);

    renderAll();
    toast("Currency updated.");
});

$("theme-setting").addEventListener("change", event => {
    const dark = event.target.value === "dark";

    document.body.classList.toggle("dark-theme", dark);

    localStorage.setItem("trackly_theme", event.target.value);
});

function loadSettings() {
    Trackly.currency =
        localStorage.getItem("trackly_currency") || "INR";

    $("currency-setting").value = Trackly.currency;

    const theme = localStorage.getItem("trackly_theme") || "light";

    $("theme-setting").value = theme;

    document.body.classList.toggle(
        "dark-theme", theme === "dark"
    );
}


/* ==========================================
   SEARCH
========================================== */

$("search-button").addEventListener("click", () => {
    const query = prompt("Search your transactions:");

    if (!query) return;

    const results = Trackly.data.transactions.filter(item =>
        item.title.toLowerCase().includes(query.toLowerCase()) ||
        item.category.toLowerCase().includes(query.toLowerCase())
    );

    navigate("transactions");

    $("transactions-list").innerHTML = results.length
        ? results.map(transactionHTML).join("")
        : `<div class="empty-state">
            <p>No matching transactions found.</p>
           </div>`;
});


/* ==========================================
   NOTIFICATIONS
========================================== */

$("notification-button").addEventListener("click", () => {
    const pending = Trackly.data.deadlines.filter(
        item => !item.completed
    ).length;

    toast(
        pending
            ? `You have ${pending} pending deadlines.`
            : "You're all caught up!"
    );
});


/* ==========================================
   TOPBAR DATE
========================================== */

function updateDate() {
    $("current-date").textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        });
}


/* ==========================================
   RENDER EVERYTHING
========================================== */

function renderAll() {
    renderDashboard();
    renderAccounts();
    renderTransactions();
    renderBudgets();
    renderGoals();
    renderDeadlines();
    renderVault();
    renderAnalytics();
}


/* ==========================================
   START TRACKLY
========================================== */

function initTrackly() {
    load();
    loadSettings();
    updateDate();
    renderAll();

    toast("Welcome to Trackly!");
}

initTrackly();
