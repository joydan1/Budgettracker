

// ---- Persistence key ----
const STORAGE_KEY = 'budget-tracker-state-v1';

// ---- State ----
let state = {
  transactions: [],   // { id, type, desc, amount, category, currency, dateISO }
  goal: 0,
  currency: 'NGN',
  dark: false
};

// ---- Elements ----
const balanceEl = document.getElementById('balance');
const ringCircle = document.getElementById('ring-progress');

const goalInput = document.getElementById('GoalInput');
const setGoalBtn = document.getElementById('set-goal-btn');
const goalFill = document.getElementById('goalfill');
const goalProgressText = document.getElementById('goalprogress');

const showIncomeBtn = document.getElementById('show-income-form');
const showExpenseBtn = document.getElementById('show-expense-form');

const incomeFormSection = document.getElementById('income-form');
const expenseFormSection = document.getElementById('expense-form');
const formIncome = document.getElementById('form-income');
const formExpense = document.getElementById('form-expense');

const searchInput = document.getElementById('search');
const filterCategory = document.getElementById('filtercategory');
const currencySelect = document.getElementById('currency');

const txListEl = document.getElementById('transaction-timeline');
const txEmptyEl = document.getElementById('tx-empty');

const sumIncomeEl = document.getElementById('summary-income');
const sumExpenseEl = document.getElementById('summary-expense');
const sumBalanceEl = document.getElementById('summary-balance');

const toastRoot = document.getElementById('toast-root');
const darkToggle = document.getElementById('dark-toggle');

// ---- Ring setup: derive circumference from r attribute (robust) ----
const ringR = ringCircle ? parseFloat(ringCircle.getAttribute('r')) || 70 : 70;
const ringCirc = 2 * Math.PI * ringR;
if (ringCircle) {
  ringCircle.style.strokeDasharray = `${ringCirc}`;
  ringCircle.style.strokeDashoffset = `${ringCirc}`;
}

// ---- Utils ----
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    Object.assign(state, parsed);
  } catch (e) {
    console.warn('Failed to load saved state', e);
  }
}
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch(e){/*ignore*/}
}
function getSymbol(code) { return code === 'USD' ? '$' : '₦'; }
function fmt(amount) {
  const symbol = getSymbol(state.currency);
  // format without decimals if whole number, else two decimals
  const n = Number(amount);
  const fixed = Number.isInteger(n) ? n.toLocaleString() : n.toFixed(2);
  return `${symbol}${fixed}`;
}
function nowISO() { return new Date().toISOString(); }

// Toast helper
function showToast(text, type='info') {
  const div = document.createElement('div');
  div.className = `toast ${type}`;
  div.textContent = text;
  toastRoot.appendChild(div);
  // show
  requestAnimationFrame(() => div.classList.add('show'));
  // remove after 2.2s
  setTimeout(() => {
    div.classList.remove('show');
    setTimeout(() => div.remove(), 350);
  }, 2200);
}

// ---- Derived & render helpers ----
function totals() {
  let income = 0, expense = 0;
  for (const t of state.transactions) {
    if (t.type === 'income') income += t.amount;
    else expense += t.amount;
  }
  return { income, expense, balance: income - expense };
}

function updateBalanceAndRing() {
  const { balance } = totals();
  balanceEl.textContent = fmt(balance);
  // ring shows progress relative to goal if set, otherwise shows small fill
  const max = state.goal > 0 ? state.goal : Math.max(Math.abs(balance), 1);
  let pct = 0;
  if (max > 0) pct = Math.min(Math.max(balance / max, 0), 1);
  const offset = ringCirc * (1 - pct);
  if (ringCircle) ringCircle.style.strokeDashoffset = `${offset}`;
}

function updateGoalUI() {
  const { balance } = totals();
  let pct = 0;
  if (state.goal > 0) pct = Math.min(Math.max((balance / state.goal) * 100, 0), 100);
  goalFill.style.width = `${pct}%`;
  if (state.goal > 0) {
    goalProgressText.textContent = `${fmt(Math.max(0, balance))} of ${fmt(state.goal)} saved (${pct.toFixed(1)}%)`;
  } else {
    goalProgressText.textContent = 'Set a goal to track progress';
  }
}

function updateSummaryUI() {
  const { income, expense, balance } = totals();
  sumIncomeEl.textContent = fmt(income);
  sumExpenseEl.textContent = fmt(expense);
  sumBalanceEl.textContent = fmt(balance);
}

// render transaction list
function renderTransactions() {
  const q = (searchInput?.value || '').trim().toLowerCase();
  const cat = filterCategory?.value || 'All';
  txListEl.innerHTML = '';
  const items = state.transactions
    .filter(t => (q === '' || t.desc.toLowerCase().includes(q)) && (cat === 'All' || t.category === cat))
    .sort((a,b) => b.id - a.id);

  if (items.length === 0) {
    txEmptyEl.style.display = 'block';
  } else {
    txEmptyEl.style.display = 'none';
  }

  for (const t of items) {
    const li = document.createElement('li');
    li.className = `transaction ${t.type}`;
    li.innerHTML = `
      <div class="trans-left">
        <span class="trans-desc">${escapeHtml(t.desc)}</span>
        <span class="trans-category">${escapeHtml(t.category)}</span>
        <span class="trans-date">${new Date(t.date).toLocaleString()}</span>
      </div>
      <div class="trans-right">
        <span class="trans-amount">${(t.type==='income'?'+':'-')}${fmt(t.amount)}</span>
        <button class="trans-delete" data-id="${t.id}" aria-label="Delete transaction">✕</button>
      </div>
    `;
    txListEl.appendChild(li);
  }
}

// small HTML escape for user text
function escapeHtml(s='') {
  return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[c]));
}

// ---- Actions ----
function setGoal() {
  const v = parseFloat(goalInput.value);
  if (isFinite(v) && v > 0) {
    state.goal = Math.round(v);
    saveState();
    updateGoalUI();
    updateBalanceAndRing();
    showToast(`Goal set to ${fmt(state.goal)}`, 'goal');
  }
}

// show/hide forms
function showIncomeForm() {
  incomeFormSection.classList.remove('hidden');
  expenseFormSection.classList.add('hidden');
}
function showExpenseForm() {
  expenseFormSection.classList.remove('hidden');
  incomeFormSection.classList.add('hidden');
}

// add transaction
function addTransaction({ type, desc, amount, category, currency }) {
  const tx = {
    id: Date.now(),
    type,
    desc,
    amount: Number(amount),
    category,
    currency: currency || state.currency,
    date: nowISO()
  };
  state.transactions.push(tx);
  saveState();
  showToast(`${type==='income'?'+':'-'} ${fmt(tx.amount)} ${type==='income'?'added':'spent'}`, type);
  renderTransactions();
  updateSummaryUI();
  updateBalanceAndRing();
  updateGoalUI();
}

// delete transaction (by id)
function deleteTransaction(id) {
  const t = state.transactions.find(x => x.id === id);
  if (!t) return;
  state.transactions = state.transactions.filter(x => x.id !== id);
  saveState();
  showToast(`Deleted ${t.type}: ${fmt(t.amount)}`, 'delete');
  renderTransactions();
  updateSummaryUI();
  updateBalanceAndRing();
  updateGoalUI();
}

function nowISO(){ return (new Date()).toISOString(); }

// ---- Event wiring ----
function wireEvents() {
  // form toggles
  showIncomeBtn.addEventListener('click', showIncomeForm);
  showExpenseBtn.addEventListener('click', showExpenseForm);

  // cancel buttons (if present)
  const incCancel = document.getElementById('income-cancel');
  const expCancel = document.getElementById('expense-cancel');
  if (incCancel) incCancel.addEventListener('click', () => incomeFormSection.querySelector('form').reset());
  if (expCancel) expCancel.addEventListener('click', () => expenseFormSection.querySelector('form').reset());

  // set goal
  setGoalBtn.addEventListener('click', setGoal);

  // income submit
  formIncome.addEventListener('submit', (e) => {
    e.preventDefault();
    const desc = document.getElementById('income-desc').value.trim();
    const amount = parseFloat(document.getElementById('income-amount').value);
    const category = document.getElementById('income-category').value;
    const currency = document.getElementById('income-currency')?.value || state.currency;
    if (!desc || !isFinite(amount) || amount <= 0) return;
    addTransaction({ type:'income', desc, amount, category, currency });
    formIncome.reset();
  });

  // expense submit
  formExpense.addEventListener('submit', (e) => {
    e.preventDefault();
    const desc = document.getElementById('expense-desc').value.trim();
    const amount = parseFloat(document.getElementById('expense-amount').value);
    const category = document.getElementById('expense-category').value;
    const currency = document.getElementById('expense-currency')?.value || state.currency;
    if (!desc || !isFinite(amount) || amount <= 0) return;
    addTransaction({ type:'expense', desc, amount, category, currency });
    formExpense.reset();
  });

  // transaction delete (event delegation)
  txListEl.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.trans-delete');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    deleteTransaction(id);
  });

  // filters/search
  if (searchInput) searchInput.addEventListener('input', renderTransactions);
  if (filterCategory) filterCategory.addEventListener('change', renderTransactions);

  // currency selector (global)
  if (currencySelect) {
    currencySelect.value = state.currency;
    currencySelect.addEventListener('change', () => {
      state.currency = currencySelect.value;
      saveState();
      renderTransactions();
      updateSummaryUI();
      updateBalanceAndRing();
      updateGoalUI();
    });
    }
  // dark mode toggle (persist)
  if (darkToggle) {
    darkToggle.addEventListener('click', () => {
      state.dark = !state.dark;
      document.body.classList.toggle('dark', state.dark);
      saveState();
      showToast(state.dark ? 'Dark mode enabled' : 'Light mode enabled', 'mode');
    });
  }
}

// ---- Init function ----
function init() {
  loadState();
  // apply dark mode if saved
  if (state.dark) document.body.classList.add('dark');

  // set default visible form: income first (as requested)
  incomeFormSection.classList.remove('hidden');
  expenseFormSection.classList.add('hidden');

  // set goal input initial value if present
  if (state.goal && state.goal > 0) goalInput.value = state.goal;

  // populate currency select
  if (currencySelect) currencySelect.value = state.currency;

  wireEvents();
  // initial render
  renderTransactions();
  updateSummaryUI();
  updateBalanceAndRing();
  updateGoalUI();
}
// ---- Run ----

init();

