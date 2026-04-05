// ===== Stock Price Service =====
// Note: TWSE and Yahoo APIs may have CORS restrictions.
// We use a CORS proxy for development; in production consider a backend proxy.

const CORS_PROXY = ''; // Set to proxy URL if needed, e.g. 'https://corsproxy.io/?'

export async function fetchTWSEPrice(symbol) {
  try {
    const url = `${CORS_PROXY}https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=tse_${symbol}.tw&json=1&delay=0`;
    const res = await fetch(url, {
      headers: { 'Referer': 'https://mis.twse.com.tw/' }
    });
    const data = await res.json();
    if (data.msgArray?.[0]) {
      const item = data.msgArray[0];
      const price = parseFloat(item.z !== '-' ? item.z : item.y);
      return { price, name: item.n || symbol };
    }
  } catch (e) {
    console.warn('[Stock] TWSE fetch failed:', e);
  }
  return null;
}

export async function fetchYahooPrice(symbol) {
  try {
    const url = `${CORS_PROXY}https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=1d`;
    const res = await fetch(url);
    const data = await res.json();
    const meta = data.chart?.result?.[0]?.meta;
    if (meta) {
      return {
        price: meta.regularMarketPrice,
        name: meta.longName || meta.shortName || symbol,
      };
    }
  } catch (e) {
    console.warn('[Stock] Yahoo fetch failed:', e);
  }
  return null;
}

export async function fetchStockPrice(symbol, market) {
  switch (market) {
    case 'TWSE': return fetchTWSEPrice(symbol);
    case 'US':   return fetchYahooPrice(symbol);
    case 'HKEX': return fetchYahooPrice(`${symbol}.HK`);
    default:     return null;
  }
}
