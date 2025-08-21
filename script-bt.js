// ---- ----
let transactions = [];
let balance = 0;
let goal = 0;
let currencySymbol = "₦";

// ---- Elements  ----
const balanceEl = document.getElementById("balance");
const ringCircle = document.getElementById("ring-progress");

const goalInput = document.getElementById("GoalInput");
const goalFill = document.getElementById("goalfill");
const goalProgressText = document.getElementById("goalprogress");

const form = document.getElementById("transaction-form");
const transactionList = document.getElementById("transaction-timeline");

const searchInput = document.getElementById("search");
const filterCategory = document.getElementById("filtercategory");
const currencySelect = document.getElementById("currency");

const sumIncomeEl  = document.getElementById("summary-income");
const sumExpenseEl = document.getElementById("summary-expense");
const sumBalanceEl = document.getElementById("summary-balance");

// ---- Ring setup (auto-calc circumference from circle r attr) ----
const ringRadius = ringCircle ? parseFloat(ringCircle.getAttribute("r")) || 70 : 70;
const ringCirc = 2 * Math.PI * ringRadius;
if (ringCircle) {
  ringCircle.style.strokeDasharray = ringCirc.toString();
  ringCircle.style.strokeDashoffset = ringCirc.toString();
}

// ---- Utils ----
function getSymbolFromCurrency(value) {
  return value === "USD" ? "$" : "₦";
}
function formatCurrency(amount) {
  return `${currencySymbol}${Number(amount).toFixed(2)}`;
}

// ---- Core updates ----
function updateBalance() {
  balanceEl.textContent = formatCurrency(balance);

  // Ring shows progress vs goal if set, otherwise stays full
  const max = goal > 0 ? goal : Math.abs(balance);
  const pct = max > 0 ? Math.min(Math.max(balance / max, 0), 1) : 0;
  const offset = ringCirc * (1 - pct);
  if (ringCircle) ringCircle.style.strokeDashoffset = offset.toString();
}

function updateGoalProgress() {
  let pct = 0;
  if (goal > 0) pct = Math.min(Math.max((balance / goal) * 100, 0), 100);
  goalFill.style.width = `${pct}%`;
  goalProgressText.textContent = goal > 0 ? `Progress: ${pct.toFixed(1)}%` : "Set a goal to track progress";
}

function updateSummary() {
  if (!sumIncomeEl || !sumExpenseEl || !sumBalanceEl) return; // optional
  const income = transactions.filter(t => t.type === "income").reduce((a, t) => a + t.amount, 0);
  const expense = transactions.filter(t => t.type === "expense").reduce((a, t) => a + t.amount, 0);
  sumIncomeEl.textContent  = formatCurrency(income);
  sumExpenseEl.textContent = formatCurrency(expense);
  sumBalanceEl.textContent = formatCurrency(balance);
}

// ---- Render ----
function renderTransactions() {
  const q = (searchInput.value || "").trim().toLowerCase();
  const cat = filterCategory.value;

  transactionList.innerHTML = "";

  transactions
    .filter(t =>
      t.desc.toLowerCase().includes(q) &&
      (cat === "All" || t.category === cat)
    )
    .forEach(t => {
      const li = document.createElement("li");
      li.className = `transaction ${t.type}`;
      li.innerHTML = `
        <div class="trans-left">
          <span class="trans-desc">${t.desc}</span>
          <span class="trans-category">${t.category}</span>
          <span class="trans-date">${new Date(t.id).toLocaleString()}</span>
        </div>
        <div class="trans-right">
          <span class="trans-amount">${formatCurrency(t.amount)}</span>
          <button class="trans-delete" data-id="${t.id}">✕</button>
        </div>
      `;
      transactionList.appendChild(li);
    });

  updateSummary();
}

// ---- Actions ----
function setGoal() {
  const val = parseFloat(goalInput.value);
  if (isFinite(val) && val > 0) {
    goal = val;
  }
  updateGoalProgress();
  updateBalance();
}


window.setGoal = setGoal;

function toggleDarkMode() {
  document.body.classList.toggle("dark");
}

window.toggleDarkMode = toggleDarkMode;

// ---- Event listeners ----
form.addEventListener("submit", (e) => {
  e.preventDefault();

  const desc = document.getElementById("desc").value.trim();
  const amount = parseFloat(document.getElementById("amount").value);
  const category = document.getElementById("category").value;
  const type = document.getElementById("type").value;

  // keep symbol synced with dropdown
  currencySymbol = getSymbolFromCurrency(currencySelect.value);

  if (!desc || !isFinite(amount) || amount <= 0) return;

  const tx = {
    id: Date.now(),
    desc,
    amount,
    category,
    type
  };
  transactions.push(tx);

  balance += (type === "income" ? amount : -amount);

  form.reset();
  updateBalance();
  updateGoalProgress();
  renderTransactions();
});

transactionList.addEventListener("click", (e) => {
  const btn = e.target.closest(".trans-delete");
  if (!btn) return;

  const id = Number(btn.dataset.id);
  const t = transactions.find(x => x.id === id);
  if (!t) return;

  // reverse its effect on balance
  balance += (t.type === "income" ? -t.amount : t.amount);

  transactions = transactions.filter(x => x.id !== id);

  updateBalance();
  updateGoalProgress();
  renderTransactions();
});

searchInput.addEventListener("input", renderTransactions);
filterCategory.addEventListener("change", renderTransactions);

currencySelect.addEventListener("change", () => {
  currencySymbol = getSymbolFromCurrency(currencySelect.value);
  updateBalance();
  renderTransactions();
  updateSummary();
});

// ---- Initialize ----
currencySymbol = getSymbolFromCurrency(currencySelect.value);
updateBalance();
updateGoalProgress();
renderTransactions();
// Update summary if present