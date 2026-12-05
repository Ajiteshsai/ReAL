const API = {
  metals: 'https://api.gold-api.com/price/',
  fx: 'https://api.frankfurter.dev/v1/latest',
  stocks: 'https://api.twelvedata.com/quote'
};
const UNIT_GRAMS = { g: 1, oz: 31.1034768, kg: 1000, dwt: 1.55517384, gr: 0.06479891 };
const UNIT_LABELS = { g: 'gram', oz: 'troy ounce', kg: 'kilogram', dwt: 'pennyweight', gr: 'grain' };
const CURRENCIES = { INR:'Indian rupee', USD:'US dollar', EUR:'Euro', GBP:'British pound', JPY:'Japanese yen', AUD:'Australian dollar', CAD:'Canadian dollar', CHF:'Swiss franc', CNY:'Chinese yuan', NZD:'New Zealand dollar', SGD:'Singapore dollar', AED:'UAE dirham', SAR:'Saudi riyal', ZAR:'South African rand', BRL:'Brazilian real', MXN:'Mexican peso', KRW:'South Korean won', HKD:'Hong Kong dollar', SEK:'Swedish krona', NOK:'Norwegian krone', DKK:'Danish krone', PLN:'Polish zloty', THB:'Thai baht', TRY:'Turkish lira', IDR:'Indonesian rupiah', MYR:'Malaysian ringgit', PHP:'Philippine peso', BDT:'Bangladeshi taka', PKR:'Pakistani rupee', LKR:'Sri Lankan rupee' };
const METALS = ['XAU','XAG','XPT'];
const STOCK_DEFAULTS = ['AAPL','MSFT','NVDA','GOOGL'];
let fxRates = {};
let metalUsd = {};
let stockSymbols = JSON.parse(localStorage.getItem('real-watchlist') || 'null') || STOCK_DEFAULTS;
let stockTimer;
const $ = (id) => document.getElementById(id);

function formatMoney(value, currency, maxDigits = 2) {
  if (!Number.isFinite(value)) return '—';
  try { return new Intl.NumberFormat(undefined, { style:'currency', currency, maximumFractionDigits:maxDigits, minimumFractionDigits: currency === 'INR' && value < 1 ? 2 : 0 }).format(value); }
  catch { return `${currency} ${value.toFixed(maxDigits)}`; }
}
function currencyOptions() {
  return Object.entries(CURRENCIES).map(([code, name]) => `<option value="${code}">${code} · ${name}</option>`).join('');
}
function initSelectors() {
  $('metal-currency').innerHTML = currencyOptions();
  $('convert-currency').innerHTML = currencyOptions();
  $('metal-currency').value = 'INR';
  $('convert-currency').value = 'INR';
  $('metal-unit').value = 'g';
  $('weight-from').value = 'g';
  $('weight-to').value = 'oz';
  $('year').textContent = new Date().getFullYear();
  ['metal-currency','metal-unit'].forEach(id => $(id).addEventListener('change', renderMetals));
  $('convert-currency').addEventListener('change', convertCurrency);
  $('usd-amount').addEventListener('input', convertCurrency);
  ['weight-amount','weight-from','weight-to'].forEach(id => $(id).addEventListener('input', convertWeight));
  $('refresh-all').addEventListener('click', () => { fetchMetals(); fetchFx(); fetchStocks(true); });
  $('stock-settings-toggle').addEventListener('click', () => { const panel = $('stock-settings'); panel.hidden = !panel.hidden; });
  $('save-stock-key').addEventListener('click', saveStockKey);
  $('stock-api-key').value = sessionStorage.getItem('real-twelvedata-key') || '';
  $('add-stock-form').addEventListener('submit', addStock);
  renderStockRows();
  convertWeight();
}
async function fetchMetals() {
  $('metal-status').textContent = 'Refreshing metal quotes…';
  const results = await Promise.allSettled(METALS.map(async symbol => {
    const response = await fetch(`${API.metals}${symbol}`, { cache:'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const price = Number(data.price);
    if (!Number.isFinite(price)) throw new Error('No price in response');
    metalUsd[symbol] = price;
  }));
  const good = results.filter(r => r.status === 'fulfilled').length;
  renderMetals();
  $('metal-status').textContent = good ? `${good}/3 metal quotes loaded · USD spot source` : 'Metal feed unavailable; retrying automatically.';
  if (good) $('metal-updated').textContent = `Updated ${new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'})}`;
}
function renderMetals() {
  const currency = $('metal-currency').value || 'INR';
  const unit = $('metal-unit').value || 'g';
  const rate = currency === 'USD' ? 1 : Number(fxRates[currency]);
  METALS.forEach(symbol => {
    const value = metalUsd[symbol] && rate ? metalUsd[symbol] * rate / 31.1034768 * UNIT_GRAMS[unit] : NaN;
    $( `price-${symbol}` ).textContent = Number.isFinite(value) ? formatMoney(value, currency, value < 1 ? 4 : 2) : '—';
    $(`unit-${symbol}`).textContent = `per ${UNIT_LABELS[unit]}`;
  });
}
async function fetchFx() {
  try {
    const response = await fetch(`${API.fx}?base=USD`, { cache:'no-store' });
    if (!response.ok) throw new Error('Exchange-rate request failed');
    const data = await response.json();
    fxRates = data.rates || {};
    fxRates.USD = 1;
    renderMetals(); convertCurrency();
    $('fx-status').textContent = `Reference rates dated ${data.date || 'latest available'} · Frankfurter`;
  } catch {
    $('fx-status').textContent = 'Could not load exchange rates. Try again later.';
  }
}
function convertCurrency() {
  const amount = Number($('usd-amount').value);
  const currency = $('convert-currency').value || 'INR';
  const rate = currency === 'USD' ? 1 : Number(fxRates[currency]);
  $('conversion-label').textContent = `${Number.isFinite(amount) ? amount.toLocaleString() : '—'} USD =`;
  $('conversion-value').textContent = Number.isFinite(amount) && rate ? formatMoney(amount * rate, currency, 2) : 'Loading rate…';
}
function convertWeight() {
  const amount = Number($('weight-amount').value);
  const from = $('weight-from').value;
  const to = $('weight-to').value;
  const converted = amount * UNIT_GRAMS[from] / UNIT_GRAMS[to];
  $('weight-result-label').textContent = `${Number.isFinite(amount) ? amount : '—'} ${from} =`;
  $('weight-result').textContent = Number.isFinite(converted) ? `${new Intl.NumberFormat(undefined,{maximumFractionDigits:6}).format(converted)} ${to}` : '—';
}
function saveStockKey() {
  const key = $('stock-api-key').value.trim();
  if (!key) { $('stock-status').textContent = 'Enter a Twelve Data API key to connect.'; return; }
  sessionStorage.setItem('real-twelvedata-key', key);
  $('stock-settings').hidden = true;
  fetchStocks(true);
}
function addStock(event) {
  event.preventDefault();
  const input = $('stock-symbol-input');
  const symbol = input.value.trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, '');
  if (!symbol || stockSymbols.includes(symbol)) return;
  stockSymbols.push(symbol);
  localStorage.setItem('real-watchlist', JSON.stringify(stockSymbols));
  input.value = '';
  renderStockRows();
  fetchStocks(true);
}
function renderStockRows(quotes = {}) {
  const body = $('stock-rows');
  if (!stockSymbols.length) {
    body.innerHTML = '<tr class="empty-row"><td colspan="5"><div class="empty-state"><strong>Your watchlist is empty</strong><p>Add a stock symbol above to get started.</p></div></td></tr>';
    return;
  }
  body.innerHTML = stockSymbols.map(symbol => {
    const quote = quotes[symbol] || {};
    const value = Number(quote.price);
    const change = Number(quote.change);
    const currency = quote.currency || 'USD';
    const changeClass = Number.isFinite(change) && change < 0 ? 'stock-negative' : 'stock-positive';
    const changeText = Number.isFinite(change) ? `${change >= 0 ? '+' : ''}${change.toFixed(2)} (${Number(quote.percent_change || 0).toFixed(2)}%)` : '—';
    return `<tr><td><div class="stock-name">${escapeHtml(quote.name || symbol)}</div><div class="stock-symbol">${escapeHtml(symbol)}</div></td><td>${Number.isFinite(value) ? formatMoney(value,currency,2) : '<span class="stock-symbol">Waiting for quote</span>'}</td><td class="${changeClass}">${changeText}</td><td><span class="stock-status-pill">${escapeHtml(quote.exchange || 'Quote feed')}</span></td><td><button class="remove-stock" data-symbol="${escapeHtml(symbol)}" aria-label="Remove ${escapeHtml(symbol)}">×</button></td></tr>`;
  }).join('');
  body.querySelectorAll('.remove-stock').forEach(button => button.addEventListener('click', () => {
    stockSymbols = stockSymbols.filter(s => s !== button.dataset.symbol);
    localStorage.setItem('real-watchlist', JSON.stringify(stockSymbols));
    renderStockRows();
  }));
}
function escapeHtml(text) { return String(text).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
async function fetchStocks(force = false) {
  clearTimeout(stockTimer);
  const key = sessionStorage.getItem('real-twelvedata-key');
  if (!key) {
    $('stock-status').textContent = 'Stock quotes need a free Twelve Data API key.';
    renderStockRows();
    return;
  }
  if (!stockSymbols.length) return;
  $('stock-status').textContent = 'Updating quotes…';
  const quotes = {};
  let errors = 0;
  // Space out individual symbol requests to respect free-plan request limits.
  for (const symbol of stockSymbols) {
    try {
      const url = new URL(API.stocks);
      url.searchParams.set('symbol', symbol);
      url.searchParams.set('apikey', key);
      const response = await fetch(url, { cache:'no-store' });
      const data = await response.json();
      if (!response.ok || data.status === 'error' || !data.price) throw new Error(data.message || 'Quote unavailable');
      quotes[symbol] = data;
    } catch { errors++; }
  }
  renderStockRows(quotes);
  $('stock-status').textContent = errors ? `Some quotes unavailable (${errors}); check symbol, key, or plan limits.` : 'Quotes loaded · provider timing and exchange delays may apply.';
  if (!errors) $('stock-updated').textContent = `Updated ${new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'})}`;
  // 800 calls/day is a common free-tier ceiling; four symbols every 10 minutes stays below it.
  stockTimer = setTimeout(() => fetchStocks(), 10 * 60 * 1000);
}
initSelectors();
fetchMetals();
fetchFx();
fetchStocks();
setInterval(fetchMetals, 60 * 1000);
setInterval(fetchFx, 60 * 60 * 1000);
