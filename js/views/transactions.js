import { getAll, remove, getById, put, formatCurrency, formatDate } from '../db.js';
import { render } from '../router.js';

let currentMonth = new Date();

export async function transactionsView() {
  const transactions = await getAll('transactions');
  const categories = await getAll('categories');
  const catMap = Object.fromEntries(categories.map(c => [c.id, c]));

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const monthTx = transactions
    .filter(t => {
      const d = new Date(t.date);
      return d.getFullYear() === year && d.getMonth() === month;
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  const monthExpense = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const monthIncome = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);

  const header = `
    <div class="header-row">
      <div>
        <div class="header-title">記帳紀錄</div>
        <div class="header-subtitle">${monthTx.length} 筆交易</div>
      </div>
    </div>
    <div style="display:flex;justify-content:center;gap:var(--space-lg);padding-bottom:var(--space-md)">
      <div style="text-align:center">
        <div style="font-size:12px;color:rgba(255,255,255,0.6)">支出</div>
        <div style="font-size:18px;font-weight:700;color:#ef4444">${formatCurrency(monthExpense)}</div>
      </div>
      <div style="text-align:center">
        <div style="font-size:12px;color:rgba(255,255,255,0.6)">收入</div>
        <div style="font-size:18px;font-weight:700;color:#22c55e">${formatCurrency(monthIncome)}</div>
      </div>
      <div style="text-align:center">
        <div style="font-size:12px;color:rgba(255,255,255,0.6)">結餘</div>
        <div style="font-size:18px;font-weight:700;color:white">${formatCurrency(monthIncome - monthExpense)}</div>
      </div>
    </div>
    <div class="header-curve"></div>
  `;

  // Group by date
  const grouped = {};
  monthTx.forEach(tx => {
    const key = tx.date;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(tx);
  });

  let listHtml = '';
  if (monthTx.length === 0) {
    listHtml = `<div class="empty-state">
      <div class="icon">📝</div>
      <div class="title">本月尚無紀錄</div>
    </div>`;
  } else {
    for (const [date, txs] of Object.entries(grouped)) {
      const d = new Date(date);
      const dayLabel = `${d.getMonth() + 1}/${d.getDate()} (${['日','一','二','三','四','五','六'][d.getDay()]})`;
      const dayTotal = txs.reduce((s, t) => s + (t.type === 'expense' ? -t.amount : t.type === 'income' ? t.amount : 0), 0);

      listHtml += `
        <div style="display:flex;justify-content:space-between;padding:var(--space-sm) 0;color:var(--text-secondary);font-size:13px">
          <span>${dayLabel}</span>
          <span style="color:${dayTotal >= 0 ? 'var(--gain)' : 'var(--loss)'}">${dayTotal >= 0 ? '+' : ''}${formatCurrency(Math.abs(dayTotal))}</span>
        </div>`;
      txs.forEach(tx => {
        const cat = catMap[tx.categoryId];
        const isExpense = tx.type === 'expense';
        listHtml += `
          <div class="tx-row" data-txid="${tx.id}">
            <div class="tx-icon" style="background:${cat?.color || '#6b7280'}20">
              ${cat?.icon || (tx.type === 'transfer' ? '🔄' : '📦')}
            </div>
            <div class="tx-info">
              <div class="name">${tx.note || cat?.name || '轉帳'}</div>
              <div class="detail">${tx.accountName || ''}</div>
            </div>
            <div class="tx-amount ${isExpense ? 'expense' : tx.type === 'income' ? 'income' : ''}">
              ${isExpense ? '-' : tx.type === 'income' ? '+' : ''}${formatCurrency(tx.amount)}
            </div>
          </div>`;
      });
    }
  }

  const content = `
    <div class="month-picker">
      <button id="prev-month">&lt;</button>
      <span class="current">${year} 年 ${month + 1} 月</span>
      <button id="next-month">&gt;</button>
    </div>
    <div class="card">
      ${listHtml}
    </div>
  `;

  return {
    header,
    content,
    onMount() {
      document.getElementById('prev-month')?.addEventListener('click', () => {
        currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
        render();
      });
      document.getElementById('next-month')?.addEventListener('click', () => {
        currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
        render();
      });

      // Delete on long press
      document.querySelectorAll('.tx-row[data-txid]').forEach(row => {
        let timer;
        row.addEventListener('touchstart', () => {
          timer = setTimeout(async () => {
            if (confirm('刪除這筆交易？')) {
              const txId = row.dataset.txid;
              const tx = await getById('transactions', txId);
              if (tx) {
                // Revert account balance
                const acc = await getById('accounts', tx.accountId);
                if (acc) {
                  acc.balance += tx.type === 'expense' ? tx.amount : -tx.amount;
                  await put('accounts', acc);
                }
                await remove('transactions', txId);
                render();
              }
            }
          }, 600);
        });
        row.addEventListener('touchend', () => clearTimeout(timer));
        row.addEventListener('touchmove', () => clearTimeout(timer));
      });
    }
  };
}
