// ===== Main App Entry =====
import { seedCategories, seedAccounts } from './db.js';
import { registerView, navigate, render } from './router.js';
import { dashboardView } from './views/dashboard.js';
import { transactionsView } from './views/transactions.js';
import { quickaddView } from './views/quickadd.js';
import { portfolioView } from './views/portfolio.js';
import { settingsView } from './views/settings.js';

// Register views
registerView('dashboard', dashboardView);
registerView('transactions', transactionsView);
registerView('quickadd', quickaddView);
registerView('portfolio', portfolioView);
registerView('settings', settingsView);

// Tab bar navigation
document.getElementById('tab-bar').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-item');
  if (!btn) return;
  navigate(btn.dataset.tab);
});

// Init
async function init() {
  // Seed data
  await seedCategories();
  await seedAccounts();

  // Register service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  // Render default view
  await render();
}

init();
