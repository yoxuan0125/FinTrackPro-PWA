import { getAll, put, remove, generateId, formatCurrency } from '../db.js';
import { showModal, closeModal, render } from '../router.js';
import { fetchStockPrice } from '../services/stock.js';

export async function portfolioView() {
  const stocks = await getAll('stocks');

  // Group by symbol
  const posMap = {};
  stocks.forEach(s => {
    if (!posMap[s.symbol]) {
      posMap[s.symbol] = {
        symbol: s.symbol, name: s.name, market: s.market,
        currentPrice: s.currentPrice, lots: [],
      };
    }
    posMap[s.symbol].lots.push(s);
    // Use latest price
    if (new Date(s.lastUpdated) > new Date(posMap[s.symbol].lastUpdated || 0)) {
      posMap[s.symbol].currentPrice = s.currentPrice;
    }
  });

  const positions = Object.values(posMap).map(p => {
    const totalShares = p.lots.reduce((s, l) => s + l.shares, 0);
    const totalCost = p.lots.reduce((s, l) => s + l.shares * l.costPrice, 0);
    const avgCost = totalShares > 0 ? totalCost / totalShares : 0;
    const currentValue = totalShares * p.currentPrice;
    const pl = currentValue - totalCost;
    const plPct = totalCost > 0 ? (pl / totalCost) * 100 : 0;
    const currency = p.market === 'TWSE' ? 'TWD' : p.market === 'HKEX' ? 'HKD' : 'USD';
    return { ...p, totalShares, avgCost, totalCost, currentValue, pl, plPct, currency };
  }).sort((a, b) => b.currentValue - a.currentValue);

  const totalValue = positions.reduce((s, p) => s + p.currentValue, 0);
  const totalPL = positions.reduce((s, p) => s + p.pl, 0);
  const totalCost = positions.reduce((s, p) => s + p.totalCost, 0);
  const totalPLPct = totalCost > 0 ? (totalPL / totalCost) * 100 : 0;

  const marketColors = { TWSE: 'var(--loss)', US: 'var(--primary-mid)', HKEX: 'orange' };

  const header = `
    <div class="header-row">
      <div>
        <div class="header-title">股票投資</div>
        <div class="header-subtitle">${positions.length} 檔持股</div>
      </div>
      <div class="header-actions">
        <button class="header-btn" id="sync-stocks">↻</button>
        <button class="header-btn" id="add-stock">+</button>
      </div>
    </div>
    <div class="header-big-number">
      <div class="amount">${positions.length > 0 ? formatCurrency(totalValue, positions[0].currency) : '$0'}</div>
      <div class="change" style="color:${totalPL >= 0 ? 'var(--primary-light)' : 'var(--loss)'}">
        ${totalPL >= 0 ? '▲' : '▼'} ${formatCurrency(Math.abs(totalPL), 'TWD')} (${totalPLPct >= 0 ? '+' : ''}${totalPLPct.toFixed(1)}%)
      </div>
    </div>
    <div class="header-curve"></div>
  `;

  let listHtml;
  if (positions.length === 0) {
    listHtml = `<div class="empty-state">
      <div class="icon">📊</div>
      <div class="title">尚未新增持股</div>
      <button class="btn-primary" style="width:auto;margin:var(--space-md) auto 0;padding:10px 24px" id="add-stock-empty">新增第一支持股</button>
    </div>`;
  } else {
    listHtml = `<div class="card">${positions.map(p => `
      <div class="stock-row" data-symbol="${p.symbol}">
        <div class="stock-avatar" style="background:${marketColors[p.market] || 'gray'}20;color:${marketColors[p.market] || 'gray'}">
          ${p.symbol.slice(0, 2)}
        </div>
        <div class="stock-info">
          <div class="symbol">${p.symbol} <span style="font-size:9px;padding:2px 5px;border-radius:4px;background:${marketColors[p.market]}20;color:${marketColors[p.market]}">${p.market}</span></div>
          <div class="name">${p.name}</div>
        </div>
        <div class="stock-value">
          <div class="price">${formatCurrency(p.currentValue, p.currency)}</div>
          <span class="badge ${p.pl >= 0 ? 'gain' : 'loss'}">${p.pl >= 0 ? '▲' : '▼'} ${Math.abs(p.plPct).toFixed(1)}%</span>
        </div>
      </div>
    `).join('')}</div>`;
  }

  const content = listHtml;

  return {
    header,
    content,
    onMount() {
      document.getElementById('add-stock')?.addEventListener('click', showAddStockModal);
      document.getElementById('add-stock-empty')?.addEventListener('click', showAddStockModal);
      document.getElementById('sync-stocks')?.addEventListener('click', syncAll);
    }
  };
}

function showAddStockModal() {
  const html = `
    <h3 style="font-size:17px;font-weight:600;margin-bottom:var(--space-md)">新增持股</h3>
    <div class="form-group">
      <label class="form-label">市場</label>
      <select class="form-input" id="stock-market">
        <option value="TWSE">台股</option>
        <option value="US">美股</option>
        <option value="HKEX">港股</option>
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">股票代號</label>
      <input type="text" class="form-input" id="stock-symbol" placeholder="例如: 2330">
    </div>
    <div class="form-group">
      <label class="form-label">股數</label>
      <input type="number" class="form-input" id="stock-shares" placeholder="0" step="any">
    </div>
    <div class="form-group">
      <label class="form-label">買入價格</label>
      <input type="number" class="form-input" id="stock-cost" placeholder="0" step="any">
    </div>
    <div class="form-group">
      <label class="form-label">買入日期</label>
      <input type="date" class="form-input" id="stock-date" value="${new Date().toISOString().slice(0, 10)}">
    </div>
    <button class="btn-primary" id="save-stock">查詢股價並儲存</button>
  `;

  showModal(html, () => {
    document.getElementById('save-stock').addEventListener('click', async () => {
      const market = document.getElementById('stock-market').value;
      const symbol = document.getElementById('stock-symbol').value.trim().toUpperCase();
      const shares = parseFloat(document.getElementById('stock-shares').value);
      const costPrice = parseFloat(document.getElementById('stock-cost').value);
      const buyDate = document.getElementById('stock-date').value;

      if (!symbol || !shares || !costPrice) return;

      const btn = document.getElementById('save-stock');
      btn.textContent = '查詢中...';
      btn.disabled = true;

      const info = await fetchStockPrice(symbol, market);
      const currentPrice = info?.price || costPrice;
      const name = info?.name || symbol;

      await put('stocks', {
        id: generateId(),
        symbol, name, shares, costPrice, currentPrice, market, buyDate,
        lastUpdated: new Date().toISOString(),
      });

      closeModal();
      render();
    });
  });
}

async function syncAll() {
  const btn = document.getElementById('sync-stocks');
  if (btn) { btn.textContent = '...'; btn.disabled = true; }

  const stocks = await getAll('stocks');
  const symbols = [...new Set(stocks.map(s => s.symbol))];

  for (const symbol of symbols) {
    const lot = stocks.find(s => s.symbol === symbol);
    if (!lot) continue;
    const info = await fetchStockPrice(symbol, lot.market);
    if (info) {
      for (const s of stocks.filter(s => s.symbol === symbol)) {
        s.currentPrice = info.price;
        s.lastUpdated = new Date().toISOString();
        await put('stocks', s);
      }
    }
  }

  if (btn) { btn.textContent = '↻'; btn.disabled = false; }
  render();
}
