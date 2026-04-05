// ===== IndexedDB Data Layer =====
const DB_NAME = 'FinTrackProDB';
const DB_VERSION = 1;

let dbInstance = null;

export async function getDB() {
  if (dbInstance) return dbInstance;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = e.target.result;

      // Accounts
      if (!db.objectStoreNames.contains('accounts')) {
        const store = db.createObjectStore('accounts', { keyPath: 'id' });
        store.createIndex('type', 'type');
      }

      // Transactions
      if (!db.objectStoreNames.contains('transactions')) {
        const store = db.createObjectStore('transactions', { keyPath: 'id' });
        store.createIndex('date', 'date');
        store.createIndex('type', 'type');
        store.createIndex('accountId', 'accountId');
        store.createIndex('categoryId', 'categoryId');
      }

      // Categories
      if (!db.objectStoreNames.contains('categories')) {
        const store = db.createObjectStore('categories', { keyPath: 'id' });
        store.createIndex('type', 'type');
      }

      // StockHoldings
      if (!db.objectStoreNames.contains('stocks')) {
        const store = db.createObjectStore('stocks', { keyPath: 'id' });
        store.createIndex('symbol', 'symbol');
        store.createIndex('market', 'market');
      }

      // BudgetSettings
      if (!db.objectStoreNames.contains('budgets')) {
        db.createObjectStore('budgets', { keyPath: 'id' });
      }
    };

    req.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

// ===== Generic CRUD =====

async function getStore(name, mode = 'readonly') {
  const db = await getDB();
  return db.transaction(name, mode).objectStore(name);
}

function promisify(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAll(storeName) {
  const store = await getStore(storeName);
  return promisify(store.getAll());
}

export async function getById(storeName, id) {
  const store = await getStore(storeName);
  return promisify(store.get(id));
}

export async function put(storeName, item) {
  const store = await getStore(storeName, 'readwrite');
  return promisify(store.put(item));
}

export async function remove(storeName, id) {
  const store = await getStore(storeName, 'readwrite');
  return promisify(store.delete(id));
}

export async function getAllByIndex(storeName, indexName, value) {
  const store = await getStore(storeName);
  const index = store.index(indexName);
  return promisify(index.getAll(value));
}

// ===== Seed Default Categories =====

const DEFAULT_CATEGORIES = [
  // Expense
  { id: 'c01', name: '餐飲', icon: '🍽️', type: 'expense', color: '#ef4444' },
  { id: 'c02', name: '交通', icon: '🚗', type: 'expense', color: '#f97316' },
  { id: 'c03', name: '購物', icon: '🛍️', type: 'expense', color: '#eab308' },
  { id: 'c04', name: '娛樂', icon: '🎮', type: 'expense', color: '#8b5cf6' },
  { id: 'c05', name: '醫療', icon: '🏥', type: 'expense', color: '#ec4899' },
  { id: 'c06', name: '居住', icon: '🏠', type: 'expense', color: '#06b6d4' },
  { id: 'c07', name: '教育', icon: '📚', type: 'expense', color: '#3b82f6' },
  { id: 'c08', name: '日用品', icon: '🧴', type: 'expense', color: '#14b8a6' },
  { id: 'c09', name: '其他', icon: '📦', type: 'expense', color: '#6b7280' },
  // Income
  { id: 'c10', name: '薪資', icon: '💰', type: 'income', color: '#22c55e' },
  { id: 'c11', name: '獎金', icon: '🎁', type: 'income', color: '#f59e0b' },
  { id: 'c12', name: '投資', icon: '📈', type: 'income', color: '#3b82f6' },
  { id: 'c13', name: '其他收入', icon: '💵', type: 'income', color: '#6b7280' },
];

export async function seedCategories() {
  const existing = await getAll('categories');
  if (existing.length > 0) return;
  for (const cat of DEFAULT_CATEGORIES) {
    await put('categories', cat);
  }
}

// ===== Seed Default Account =====

export async function seedAccounts() {
  const existing = await getAll('accounts');
  if (existing.length > 0) return;
  await put('accounts', {
    id: 'acc01',
    name: '現金',
    type: 'cash',
    currency: 'TWD',
    balance: 0,
    icon: '💵',
  });
  await put('accounts', {
    id: 'acc02',
    name: '銀行帳戶',
    type: 'bank',
    currency: 'TWD',
    balance: 0,
    icon: '🏦',
  });
}

// ===== Helpers =====

export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function formatCurrency(amount, currency = 'TWD') {
  return new Intl.NumberFormat('zh-TW', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateStr) {
  const d = new Date(dateStr);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
