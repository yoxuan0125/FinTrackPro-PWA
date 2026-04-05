import { getAll, formatCurrency, formatDate } from '../db.js';

export async function dashboardView() {
  const accounts = await getAll('accounts');
  const transactions = await getAll('transactions');
  const categories = await getAll('categories');
  const budgets = await getAll('budgets');

  const totalBalance = accounts.reduce((s, a) => s + (a.balance || 0), 0);

  // This month's transactions
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthTx = transactions.filter(t => new Date(t.date) >= monthStart);

  const monthExpense = monthTx
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const monthIncome = monthTx
    .filter(t => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);

  // Budget
  const totalBudget = budgets.find(b => b.id === 'total');
  const budgetAmount = totalBudget?.amount || 0;
  const budgetPercent = budgetAmount > 0 ? Math.min((monthExpense / budgetAmount) * 100, 100) : 0;
  const budgetColor = budgetPercent > 90 ? 'var(--loss)' : budgetPercent > 70 ? '#f59e0b' : 'var(--primary-mid)';

  // Recent transactions (last 5)
  const recent = [...transactions]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  const catMap = Object.fromEntries(categories.map(c => [c.id, c]));

  const header = `
    <div class="header-row">
      <div>
        <div class="header-title">FinTrackPro</div>
        <div class="header-subtitle">個人財務總覽</div>
      </div>
    </div>
    <div class="header-big-number">
      <div class="amount">${formatCurrency(totalBalance)}</div>
      <div class="change" style="color: rgba(255,255,255,0.7)">總資產</div>
    </div>
    <div class="header-curve"></div>
  `;

  const recentHtml = recent.length === 0
    ? '<div style="padding:20px;text-align:center;color:var(--text-secondary)">尚無交易紀錄</div>'
    : recent.map(tx => {
        const cat = catMap[tx.categoryId];
        const isExpense = tx.type === 'expense';
        return `
          <div class="tx-row">
            <div class="tx-icon" style="background:${cat?.color || '#6b7280'}20">
              ${cat?.icon || '📦'}
            </div>
            <div class="tx-info">
              <div class="name">${tx.note || cat?.name || '未分類'}</div>
              <div class="detail">${formatDate(tx.date)} · ${tx.accountName || ''}</div>
            </div>
            <div class="tx-amount ${isExpense ? 'expense' : 'income'}">
              ${isExpense ? '-' : '+'}${formatCurrency(tx.amount)}
            </div>
          </div>`;
      }).join('');

  const content = `
    <div class="stat-row">
      <div class="stat-card">
        <div class="label">本月支出</div>
        <div class="value" style="color:var(--loss)">${formatCurrency(monthExpense)}</div>
      </div>
      <div class="stat-card">
        <div class="label">本月收入</div>
        <div class="value" style="color:var(--gain)">${formatCurrency(monthIncome)}</div>
      </div>
    </div>

    ${budgetAmount > 0 ? `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="card-title">月預算</span>
        <span style="font-size:13px;color:var(--text-secondary)">${formatCurrency(monthExpense)} / ${formatCurrency(budgetAmount)}</span>
      </div>
      <div class="budget-bar">
        <div class="fill" style="width:${budgetPercent}%;background:${budgetColor}"></div>
      </div>
    </div>` : ''}

    <div class="card">
      <div class="card-title">最近交易</div>
      ${recentHtml}
    </div>
  `;

  return { header, content };
}
