import { getAll, put, getById, generateId, formatCurrency } from '../db.js';
import { navigate } from '../router.js';

let state = {
  type: 'expense',
  amount: '0',
  categoryId: null,
  accountId: null,
  note: '',
  date: new Date().toISOString().slice(0, 10),
};

export async function quickaddView() {
  const categories = await getAll('categories');
  const accounts = await getAll('accounts');

  state.accountId = state.accountId || accounts[0]?.id || null;

  const filtered = categories.filter(c => c.type === state.type);

  const header = `
    <div class="header-row">
      <div class="header-title">新增紀錄</div>
    </div>
    <div class="header-big-number">
      <div class="amount" id="display-amount">${state.amount === '0' ? '$0' : formatCurrency(Number(state.amount))}</div>
    </div>
    <div class="header-curve"></div>
  `;

  const content = `
    <div style="padding: 0 var(--space-md)">
      <!-- Type Switcher -->
      <div class="type-switcher">
        <button class="type-btn ${state.type === 'expense' ? 'active' : ''}" data-type="expense">支出</button>
        <button class="type-btn ${state.type === 'income' ? 'active' : ''}" data-type="income">收入</button>
        <button class="type-btn ${state.type === 'transfer' ? 'active' : ''}" data-type="transfer">轉帳</button>
      </div>

      <!-- Category Grid -->
      ${state.type !== 'transfer' ? `
      <div class="category-grid" id="cat-grid">
        ${filtered.map(c => `
          <div class="category-item ${state.categoryId === c.id ? 'selected' : ''}" data-cat="${c.id}">
            <span class="icon">${c.icon}</span>
            <span class="name">${c.name}</span>
          </div>
        `).join('')}
      </div>` : `
      <div class="form-group">
        <label class="form-label">轉出帳戶</label>
        <select class="form-input" id="from-account">
          ${accounts.map(a => `<option value="${a.id}">${a.icon} ${a.name}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">轉入帳戶</label>
        <select class="form-input" id="to-account">
          ${accounts.map(a => `<option value="${a.id}">${a.icon} ${a.name}</option>`).join('')}
        </select>
      </div>`}

      <!-- Account & Date -->
      ${state.type !== 'transfer' ? `
      <div style="display:flex;gap:var(--space-sm);margin-top:var(--space-md)">
        <div class="form-group" style="flex:1">
          <label class="form-label">帳戶</label>
          <select class="form-input" id="sel-account">
            ${accounts.map(a => `<option value="${a.id}" ${state.accountId === a.id ? 'selected' : ''}>${a.icon} ${a.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group" style="flex:1">
          <label class="form-label">日期</label>
          <input type="date" class="form-input" id="sel-date" value="${state.date}">
        </div>
      </div>` : ''}

      <!-- Note -->
      <div class="form-group">
        <label class="form-label">備註</label>
        <input type="text" class="form-input" id="sel-note" placeholder="選填" value="${state.note}">
      </div>
    </div>

    <!-- Numpad -->
    <div class="numpad" id="numpad">
      ${['7','8','9','4','5','6','1','2','3','.','0','⌫'].map(k => `
        <button class="numpad-btn" data-key="${k}">${k}</button>
      `).join('')}
      <button class="numpad-btn confirm" data-key="save" style="grid-column: 1 / -1">儲存</button>
    </div>
  `;

  return {
    header,
    content,
    onMount() {
      // Type switcher
      document.querySelectorAll('.type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          state.type = btn.dataset.type;
          state.categoryId = null;
          navigate('quickadd');
        });
      });

      // Category selection
      document.querySelectorAll('.category-item').forEach(el => {
        el.addEventListener('click', () => {
          state.categoryId = el.dataset.cat;
          document.querySelectorAll('.category-item').forEach(c => c.classList.remove('selected'));
          el.classList.add('selected');
        });
      });

      // Numpad
      document.getElementById('numpad').addEventListener('click', async (e) => {
        const btn = e.target.closest('.numpad-btn');
        if (!btn) return;
        const key = btn.dataset.key;

        if (key === 'save') {
          await saveTransaction();
          return;
        }

        if (key === '⌫') {
          state.amount = state.amount.length > 1 ? state.amount.slice(0, -1) : '0';
        } else if (key === '.') {
          if (!state.amount.includes('.')) state.amount += '.';
        } else {
          state.amount = state.amount === '0' ? key : state.amount + key;
        }

        const display = document.getElementById('display-amount');
        if (display) {
          display.textContent = state.amount === '0' ? '$0' : formatCurrency(Number(state.amount));
        }
      });

      // Account & date
      document.getElementById('sel-account')?.addEventListener('change', (e) => {
        state.accountId = e.target.value;
      });
      document.getElementById('sel-date')?.addEventListener('change', (e) => {
        state.date = e.target.value;
      });
      document.getElementById('sel-note')?.addEventListener('input', (e) => {
        state.note = e.target.value;
      });
    }
  };
}

async function saveTransaction() {
  const amount = parseFloat(state.amount);
  if (!amount || amount <= 0) return;

  if (state.type === 'transfer') {
    const fromId = document.getElementById('from-account')?.value;
    const toId = document.getElementById('to-account')?.value;
    if (!fromId || !toId || fromId === toId) return;

    const fromAcc = await getById('accounts', fromId);
    const toAcc = await getById('accounts', toId);

    await put('transactions', {
      id: generateId(),
      type: 'transfer',
      amount,
      accountId: fromId,
      toAccountId: toId,
      accountName: fromAcc.name,
      categoryId: null,
      note: state.note || `${fromAcc.name} → ${toAcc.name}`,
      date: state.date,
      currency: fromAcc.currency,
    });

    fromAcc.balance -= amount;
    toAcc.balance += amount;
    await put('accounts', fromAcc);
    await put('accounts', toAcc);
  } else {
    if (!state.categoryId && state.type !== 'transfer') return;

    const account = await getById('accounts', state.accountId);
    if (!account) return;

    await put('transactions', {
      id: generateId(),
      type: state.type,
      amount,
      accountId: state.accountId,
      accountName: account.name,
      categoryId: state.categoryId,
      note: state.note,
      date: state.date,
      currency: account.currency,
    });

    // Update account balance
    account.balance += state.type === 'income' ? amount : -amount;
    await put('accounts', account);
  }

  // Reset
  state.amount = '0';
  state.categoryId = null;
  state.note = '';
  state.date = new Date().toISOString().slice(0, 10);

  navigate('dashboard');
}
