import { getAll, put, remove, generateId, formatCurrency } from '../db.js';
import { showModal, closeModal, render } from '../router.js';

export async function settingsView() {
  const accounts = await getAll('accounts');
  const categories = await getAll('categories');
  const budgets = await getAll('budgets');
  const transactions = await getAll('transactions');

  const totalBudget = budgets.find(b => b.id === 'total');

  const header = `
    <div class="header-row">
      <div class="header-title">設定</div>
    </div>
    <div class="header-curve"></div>
  `;

  const content = `
    <!-- Accounts -->
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="card-title">帳戶管理</span>
        <button class="header-btn" id="add-account" style="background:var(--primary-mid);width:28px;height:28px;font-size:14px">+</button>
      </div>
      ${accounts.map(a => `
        <div class="settings-item">
          <span class="label">${a.icon} ${a.name}</span>
          <span style="font-size:14px;font-weight:600">${formatCurrency(a.balance, a.currency)}</span>
        </div>
      `).join('')}
    </div>

    <!-- Budget -->
    <div class="card">
      <div class="card-title">月預算設定</div>
      <div class="form-group">
        <label class="form-label">每月總預算</label>
        <input type="number" class="form-input" id="budget-amount" value="${totalBudget?.amount || ''}" placeholder="輸入金額">
      </div>
      <button class="btn-primary" id="save-budget">儲存預算</button>
    </div>

    <!-- Export -->
    <div class="card">
      <div class="card-title">資料管理</div>
      <div class="settings-item">
        <span class="label">匯出 CSV</span>
        <button class="header-btn" id="export-csv" style="background:var(--primary-mid);font-size:12px;width:auto;padding:6px 12px;border-radius:8px">匯出</button>
      </div>
      <div class="settings-item">
        <span class="label" style="color:var(--loss)">清除所有資料</span>
        <button class="header-btn" id="clear-data" style="background:var(--loss);font-size:12px;width:auto;padding:6px 12px;border-radius:8px">清除</button>
      </div>
    </div>

    <!-- Info -->
    <div style="text-align:center;padding:var(--space-lg);color:var(--text-secondary);font-size:13px">
      FinTrackPro PWA v1.0<br>
      資料儲存於本機瀏覽器
    </div>
  `;

  return {
    header,
    content,
    onMount() {
      // Add account
      document.getElementById('add-account')?.addEventListener('click', () => {
        const accountTypes = [
          { type: 'cash', name: '現金', icon: '💵' },
          { type: 'bank', name: '銀行', icon: '🏦' },
          { type: 'creditCard', name: '信用卡', icon: '💳' },
          { type: 'eWallet', name: '電子錢包', icon: '📱' },
          { type: 'savings', name: '儲蓄', icon: '🏧' },
        ];

        const html = `
          <h3 style="font-size:17px;font-weight:600;margin-bottom:var(--space-md)">新增帳戶</h3>
          <div class="form-group">
            <label class="form-label">類型</label>
            <select class="form-input" id="acc-type">
              ${accountTypes.map(t => `<option value="${t.type}" data-icon="${t.icon}">${t.icon} ${t.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">名稱</label>
            <input type="text" class="form-input" id="acc-name" placeholder="例如: 中國信託">
          </div>
          <div class="form-group">
            <label class="form-label">初始餘額</label>
            <input type="number" class="form-input" id="acc-balance" value="0">
          </div>
          <button class="btn-primary" id="save-acc">儲存</button>
        `;

        showModal(html, () => {
          document.getElementById('save-acc').addEventListener('click', async () => {
            const type = document.getElementById('acc-type').value;
            const name = document.getElementById('acc-name').value.trim();
            const balance = parseFloat(document.getElementById('acc-balance').value) || 0;
            const icon = document.getElementById('acc-type').selectedOptions[0].dataset.icon;
            if (!name) return;
            await put('accounts', { id: generateId(), name, type, balance, currency: 'TWD', icon });
            closeModal();
            render();
          });
        });
      });

      // Save budget
      document.getElementById('save-budget')?.addEventListener('click', async () => {
        const amount = parseFloat(document.getElementById('budget-amount').value) || 0;
        await put('budgets', { id: 'total', amount });
        alert('預算已儲存');
      });

      // Export CSV
      document.getElementById('export-csv')?.addEventListener('click', async () => {
        const txs = await getAll('transactions');
        const cats = await getAll('categories');
        const catMap = Object.fromEntries(cats.map(c => [c.id, c]));

        const bom = '\uFEFF';
        const header = '日期,類型,分類,金額,帳戶,備註\n';
        const rows = txs
          .sort((a, b) => new Date(b.date) - new Date(a.date))
          .map(t => {
            const cat = catMap[t.categoryId];
            const typeName = t.type === 'expense' ? '支出' : t.type === 'income' ? '收入' : '轉帳';
            return `${t.date},${typeName},${cat?.name || ''},${t.amount},${t.accountName || ''},${t.note || ''}`;
          }).join('\n');

        const blob = new Blob([bom + header + rows], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `FinTrackPro_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      });

      // Clear data
      document.getElementById('clear-data')?.addEventListener('click', async () => {
        if (!confirm('確定要清除所有資料嗎？此操作無法復原。')) return;
        const stores = ['accounts', 'transactions', 'stocks', 'budgets', 'categories'];
        for (const store of stores) {
          const items = await getAll(store);
          for (const item of items) {
            await remove(store, item.id);
          }
        }
        // Re-seed
        const { seedCategories, seedAccounts } = await import('../db.js');
        await seedCategories();
        await seedAccounts();
        render();
      });
    }
  };
}
