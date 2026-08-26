// ============================================
// WARDSTONE TRADING - app.js
// Plain JavaScript. Read top to bottom.
// Sections: 1) Supabase+Auth  2) Nav/Topbar  3) App state
// 4) Markets (chart/DOM/market info)  5) Position calc
// 6) Trade form submit  7) Journal  8) Positions  9) Analytics
// 10) Settings
// ============================================

// ---- 1. SUPABASE SETUP ----
const SUPABASE_URL = 'https://qsnazgagswahoavhfbnl.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFzbmF6Z2Fnc3dhaG9hdmhmYm5sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MzI4MzIsImV4cCI6MjA5OTAwODgzMn0.tXJrfDwBvOrU2e5QIjaKdSF9xW0ejoWYuminBcwFvLQ';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ---- 1b. AUTH: same Supabase project + auth system as Portfolio Desk, so a
// person's Portfolio Desk account works here too. ----
let currentUser = null;

function showLoginPanel() {
  document.getElementById('authLoginPanel').classList.remove('hidden');
  document.getElementById('authSignupPanel').classList.add('hidden');
  document.getElementById('authForgotPanel').classList.add('hidden');
  document.getElementById('authResetPanel').classList.add('hidden');
}
function showSignupPanel() {
  document.getElementById('authLoginPanel').classList.add('hidden');
  document.getElementById('authSignupPanel').classList.remove('hidden');
  document.getElementById('authForgotPanel').classList.add('hidden');
  document.getElementById('authResetPanel').classList.add('hidden');
}
function showForgotPanel() {
  document.getElementById('authLoginPanel').classList.add('hidden');
  document.getElementById('authSignupPanel').classList.add('hidden');
  document.getElementById('authForgotPanel').classList.remove('hidden');
  document.getElementById('authResetPanel').classList.add('hidden');
}
function showResetPanel() {
  document.getElementById('authLoginPanel').classList.add('hidden');
  document.getElementById('authSignupPanel').classList.add('hidden');
  document.getElementById('authForgotPanel').classList.add('hidden');
  document.getElementById('authResetPanel').classList.remove('hidden');
}
window.showLoginPanel = showLoginPanel;
window.showSignupPanel = showSignupPanel;
window.showForgotPanel = showForgotPanel;

function showAuthGate() {
  document.getElementById('authGate').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
}
function hideAuthGate() {
  document.getElementById('authGate').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  // Belt-and-suspenders alongside the ResizeObserver in createChart(): the
  // chart was built while this container was hidden (0 width), so give it
  // one immediate resize the moment it becomes visible.
  if (typeof priceChart !== 'undefined' && priceChart) {
    const container = document.getElementById('priceChart');
    priceChart.applyOptions({ width: container.clientWidth });
  }
}

async function handleSignUp() {
  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  const errEl = document.getElementById('signup-error');
  errEl.style.color = 'var(--red)';
  errEl.textContent = '';
  if (!email || !password) { errEl.textContent = 'Enter an email and password.'; return; }
  const { error } = await sb.auth.signUp({ email, password });
  if (error) { errEl.textContent = error.message; return; }
  errEl.style.color = 'var(--green)';
  errEl.textContent = 'Account created — check your email to confirm, then sign in.';
}
window.handleSignUp = handleSignUp;

async function handleSignIn() {
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const errEl = document.getElementById('auth-error');
  errEl.textContent = '';
  if (!email || !password) { errEl.textContent = 'Enter an email and password.'; return; }
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) { errEl.textContent = error.message; return; }
}
window.handleSignIn = handleSignIn;

async function handleMagicLink() {
  const email = document.getElementById('auth-email').value.trim();
  const errEl = document.getElementById('auth-error');
  if (!email) { errEl.textContent = 'Enter your email first.'; return; }
  const { error } = await sb.auth.signInWithOtp({ email });
  errEl.style.color = error ? 'var(--red)' : 'var(--green)';
  errEl.textContent = error ? error.message : 'Magic link sent — check your email.';
}
window.handleMagicLink = handleMagicLink;

async function handleGoogleLogin() {
  const errEl = document.getElementById('auth-error');
  errEl.textContent = '';
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + window.location.pathname },
  });
  if (error) { errEl.textContent = error.message; }
}
window.handleGoogleLogin = handleGoogleLogin;

async function handleForgotPassword() {
  const email = document.getElementById('forgot-email').value.trim();
  const errEl = document.getElementById('forgot-error');
  if (!email) { errEl.textContent = 'Enter your email first.'; return; }
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname,
  });
  errEl.style.color = error ? 'var(--red)' : 'var(--green)';
  errEl.textContent = error ? error.message : 'Reset link sent — check your email.';
}
window.handleForgotPassword = handleForgotPassword;

async function handlePasswordReset() {
  const password = document.getElementById('reset-password').value;
  const errEl = document.getElementById('reset-error');
  if (!password || password.length < 6) { errEl.textContent = 'Enter a password of at least 6 characters.'; return; }
  const { error } = await sb.auth.updateUser({ password });
  if (error) { errEl.textContent = error.message; return; }
  errEl.style.color = 'var(--green)';
  errEl.textContent = 'Password updated — signing you in…';
  setTimeout(showLoginPanel, 1000);
}
window.handlePasswordReset = handlePasswordReset;

async function handleSignOut() {
  await sb.auth.signOut();
}
window.handleSignOut = handleSignOut;

// Called once we know who's signed in: populates account UI + loads their data.
async function onUserReady(user) {
  currentUser = user;
  document.getElementById('userEmailDisplay').textContent = user.email || '—';
  document.getElementById('settingsEmail').textContent = user.email || '—';
  hideAuthGate();
  loadSettingsFromStorage();
  await loadJournal();
  setupFilterListeners(); // Initialize filter listeners after journal loads
  await ptRenderOpenPositions();
}

sb.auth.onAuthStateChange(async (event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    showAuthGate();
    showResetPanel();
    return;
  }
  if (event === 'SIGNED_IN' && session) {
    await onUserReady(session.user);
    return;
  }
  if (event === 'SIGNED_OUT') {
    currentUser = null;
    showAuthGate();
    showLoginPanel();
  }
});

(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (session) {
    await onUserReady(session.user);
  } else {
    showAuthGate();
  }
})();

// ---- 2. TOP BAR + NAVIGATION ----
function toggleUserMenu() {
  document.getElementById('userDropdown').classList.toggle('hidden');
}
window.toggleUserMenu = toggleUserMenu;

document.addEventListener('click', (e) => {
  const menu = document.getElementById('userDropdown');
  const btn = document.getElementById('userMenuBtn');
  if (!menu.classList.contains('hidden') && !menu.contains(e.target) && e.target !== btn) {
    menu.classList.add('hidden');
  }
});

function goToTab(name) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.querySelector(`.tab-btn[data-tab="${name}"]`).classList.add('active');
  document.getElementById('tab-' + name).classList.add('active');
  document.getElementById('userDropdown').classList.add('hidden');
  if (name === 'analytics' && typeof renderAnalyticsDashboard === 'function') {
    // Lazily init the growth chart the first time this tab is shown (its
    // container has zero width while the tab is display:none), then resize
    // + redraw every subsequent visit.
    renderAnalyticsDashboard();
  }
  if (name === 'settings' && typeof loadBrokerConnections === 'function') {
    loadBrokerConnections();
  }
}
window.goToTab = goToTab;

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => goToTab(btn.dataset.tab));
});

// Paper / Real mode toggle — controls the topbar equity + today's P&L
// lens. The trade-entry form itself is paper-only now (real trades only
// ever enter the journal via broker sync + Add Review), so this no
// longer needs to touch anything on that form.
let globalMode = 'paper';
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    globalMode = btn.dataset.mode;
    updatePositionSize();
    renderStats();
  });
});

// ---- 3. APP STATE ----
let journal = [];            // all trades loaded from Supabase
let journalFilter = 'all';   // Journal page filter
let posFilter = 'all';       // Positions page filter
let closeDirection = 'BUY';  // direction for the "Already Closed" entry mode — see closeSetDirection()
let appSettings = { riskPercent: 2, stopDistance: 50, startingCapitalPaper: 10000, startingCapitalReal: 10000, startingCapitalManual: 10000 };

// ---- CLOCK (kept in top bar market status area is static; time no longer
// shown standalone in Phase 1 layout, connection status covers "live" info) ----

document.getElementById('closeDate').value = new Date().toISOString().split('T')[0];

// ---- 4. MARKETS: instrument selector, timeframe selector, chart, DOM,
// market info — all driven through marketDataService (market-data.js) so
// nothing here talks to Binance directly. ----
let selectedInstrument = marketDataService.getInstrument('BTCUSDT');
let selectedInterval = '1m';
let liveDisconnect = null;   // disconnect() fn for whatever provider is currently connected
let latestBids = [];
let latestAsks = [];
let instrumentPanelClassFilter = 'all';

// --- Instrument selector (search + class filter + list) ---
function renderInstrumentList(filterClass, searchTerm) {
  const term = (searchTerm || '').toLowerCase();
  const list = marketDataService.getInstruments().filter(i => {
    const classMatch = filterClass === 'all' || i.class === filterClass;
    const searchMatch = !term || i.label.toLowerCase().includes(term) || i.symbol.toLowerCase().includes(term);
    return classMatch && searchMatch;
  });

  const container = document.getElementById('instrumentList');
  if (list.length === 0) {
    container.innerHTML = '<div class="instrument-empty">No instruments match.</div>';
    return;
  }

  container.innerHTML = list.map(i => `
    <button type="button" class="instrument-row ${i.symbol === selectedInstrument.symbol ? 'active' : ''}" data-symbol="${i.symbol}">
      <span>${i.label}</span>
      <span class="instrument-class-tag ${i.class}">${i.class}</span>
    </button>
  `).join('');

  container.querySelectorAll('.instrument-row').forEach(btn => {
    btn.addEventListener('click', () => selectInstrument(btn.dataset.symbol));
  });
}

document.getElementById('instrumentBtn').addEventListener('click', () => {
  const panel = document.getElementById('instrumentPanel');
  panel.classList.toggle('hidden');
  if (!panel.classList.contains('hidden')) {
    renderInstrumentList(instrumentPanelClassFilter, document.getElementById('instrumentSearch').value);
    document.getElementById('instrumentSearch').focus();
  }
});

document.getElementById('instrumentSearch').addEventListener('input', (e) => {
  renderInstrumentList(instrumentPanelClassFilter, e.target.value);
});

document.querySelectorAll('.class-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.class-filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    instrumentPanelClassFilter = btn.dataset.class;
    renderInstrumentList(instrumentPanelClassFilter, document.getElementById('instrumentSearch').value);
  });
});

// close the instrument panel when clicking outside it
document.addEventListener('click', (e) => {
  const panel = document.getElementById('instrumentPanel');
  const btn = document.getElementById('instrumentBtn');
  if (!panel.classList.contains('hidden') && !panel.contains(e.target) && !btn.contains(e.target)) {
    panel.classList.add('hidden');
  }
});

function selectInstrument(symbol) {
  const instrument = marketDataService.getInstrument(symbol);
  if (!instrument) return;
  selectedInstrument = instrument;
  document.getElementById('instrumentBtnLabel').textContent = instrument.label;
  document.getElementById('chartSymbolLabel').textContent = instrument.label;
  document.getElementById('tradePair').value = instrument.symbol;
  document.getElementById('instrumentPanel').classList.add('hidden');
  updateMarketStatusPill();
  loadMarket();
  ptOnInstrumentChanged(instrument);
}

// --- Timeframe selector ---
document.querySelectorAll('.btn-tf').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.tf === selectedInterval) return;
    document.querySelectorAll('.btn-tf').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedInterval = btn.dataset.tf;
    loadMarket();
  });
});

// --- Market status (open/closed), independent of whether live data exists ---
function getMarketStatus(instrument) {
  if (instrument.class === 'crypto') return { open: true, label: 'MARKET OPEN' };
  // Rough Mon-Fri check for forex/metals (ignores exact session times/timezones —
  // fine for now since we don't have live data for these yet anyway).
  const day = new Date().getUTCDay(); // 0 = Sunday, 6 = Saturday
  const open = day >= 1 && day <= 5;
  return { open, label: open ? 'MARKET OPEN' : 'MARKET CLOSED' };
}

function updateMarketStatusPill() {
  const { open, label } = getMarketStatus(selectedInstrument);
  const pill = document.getElementById('marketStatusPill');
  pill.textContent = label;
  pill.classList.toggle('market-open', open);
  pill.classList.toggle('market-closed', !open);
}

// --- Connection status pill (LIVE / OFFLINE / no data source) ---
function setConnectionStatus(connected) {
  const pill = document.getElementById('statusPill');
  pill.classList.remove('connected', 'disconnected', 'unavailable');
  if (connected) {
    pill.textContent = '● LIVE';
    pill.classList.add('connected');
  } else {
    pill.textContent = '● OFFLINE';
    pill.classList.add('disconnected');
  }
}

function setConnectionUnavailable() {
  const pill = document.getElementById('statusPill');
  pill.classList.remove('connected', 'disconnected');
  pill.classList.add('unavailable');
  pill.textContent = '○ NO LIVE DATA';
}

// --- DOM ladder ---
function renderDOM(bids, asks) {
  const bestBid = parseFloat(bids[0][0]);
  const bestAsk = parseFloat(asks[0][0]);
  const spread = (bestAsk - bestBid).toFixed(2);

  const topAsks = asks.slice(0, 8);
  const topBids = bids.slice(0, 8);
  const maxSize = Math.max(...topAsks.map(a => parseFloat(a[1])), ...topBids.map(b => parseFloat(b[1])));

  let html = '<div class="book-side-label">ASKS</div>';
  topAsks.slice().reverse().forEach(([price, size]) => {
    const pct = (parseFloat(size) / maxSize) * 100;
    html += `<div class="dom-row ask"><div class="dom-bar" style="width:${pct}%"></div><span>$${parseFloat(price).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span><span>${parseFloat(size).toFixed(3)}</span></div>`;
  });

  html += `<div class="book-spread">Spread: $${spread}</div>`;

  html += '<div class="book-side-label">BIDS</div>';
  topBids.forEach(([price, size]) => {
    const pct = (parseFloat(size) / maxSize) * 100;
    html += `<div class="dom-row bid"><div class="dom-bar" style="width:${pct}%"></div><span>$${parseFloat(price).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span><span>${parseFloat(size).toFixed(3)}</span></div>`;
  });

  document.getElementById('domBook').innerHTML = html;
}

function showDomUnavailable(instrument) {
  document.getElementById('domBook').innerHTML =
    `<div class="empty-state-inline">Order book / DOM not available for ${instrument.label} yet.</div>`;
}

function showDomLoading() {
  document.getElementById('domBook').innerHTML =
    `<div class="loading-block"><div class="spinner"></div>Connecting...</div>`;
}

// --- Market info panel (bid/ask, 24h high/low/volume/change) ---
function clearMarketInfo() {
  ['infoBid', 'infoAsk', 'info24hHigh', 'info24hLow', 'info24hVolume', 'info24hChange'].forEach(id => {
    const el = document.getElementById(id);
    el.textContent = '--';
    el.style.color = '';
  });
  document.getElementById('chartPrice').textContent = '--';
  const chartChangeEl = document.getElementById('chartChange');
  chartChangeEl.textContent = '--';
  chartChangeEl.className = 'price-change';
}

function renderTicker(ticker) {
  document.getElementById('infoBid').textContent = isFinite(ticker.bid) ? '$' + ticker.bid.toLocaleString('en-US', { maximumFractionDigits: 4 }) : '--';
  document.getElementById('infoAsk').textContent = isFinite(ticker.ask) ? '$' + ticker.ask.toLocaleString('en-US', { maximumFractionDigits: 4 }) : '--';
  document.getElementById('info24hHigh').textContent = '$' + ticker.high.toLocaleString('en-US', { maximumFractionDigits: 2 });
  document.getElementById('info24hLow').textContent = '$' + ticker.low.toLocaleString('en-US', { maximumFractionDigits: 2 });
  document.getElementById('info24hVolume').textContent = ticker.volume.toLocaleString('en-US', { maximumFractionDigits: 2 });

  const changePct = ticker.changePct;
  const infoChangeEl = document.getElementById('info24hChange');
  infoChangeEl.textContent = (changePct >= 0 ? '+' : '') + changePct.toFixed(2) + '%';
  infoChangeEl.style.color = changePct >= 0 ? 'var(--green)' : 'var(--red)';

  document.getElementById('chartPrice').textContent = '$' + ticker.price.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const chartChangeEl = document.getElementById('chartChange');
  chartChangeEl.textContent = (changePct >= 0 ? '+' : '') + changePct.toFixed(2) + '%';
  chartChangeEl.className = 'price-change ' + (changePct >= 0 ? 'pos' : 'neg');
}

async function refreshTicker() {
  if (!marketDataService.isAvailable(selectedInstrument)) return;
  const provider = marketDataService.getProvider(selectedInstrument);
  try {
    const ticker = await provider.fetchTicker(selectedInstrument.symbol);
    if (ticker) {
      renderTicker(ticker);
      ptOnMarketPrice(ticker.price);
    }
  } catch (err) {
    console.error('Failed to refresh ticker:', err);
  }
}
setInterval(refreshTicker, 30000);

// Guards against a slow, stale loadMarket() call (e.g. from quickly clicking
// through several timeframes) overwriting the results of a newer one. Every
// call gets a token; if a newer call has started by the time an older one's
// async work finishes, the older one just discards its results.
let marketLoadToken = 0;

// --- The main entry point: called on startup, and whenever the instrument
// or timeframe changes. Handles loading / unavailable / error states. ---
async function loadMarket() {
  const myToken = ++marketLoadToken;

  // Tear down whatever was previously connected
  if (liveDisconnect) { liveDisconnect(); liveDisconnect = null; }

  const chartLoadingEl = document.getElementById('chartLoading');
  const chartUnavailableEl = document.getElementById('chartUnavailable');

  if (!marketDataService.isAvailable(selectedInstrument)) {
    chartUnavailableEl.querySelector('div:nth-child(2)').textContent = 'Live data source unavailable for this instrument yet.';
    chartUnavailableEl.classList.remove('hidden');
    chartLoadingEl.classList.add('hidden');
    candleSeries.setData([]);
    clearMarketInfo();
    showDomUnavailable(selectedInstrument);
    setConnectionUnavailable();
    return;
  }

  chartUnavailableEl.classList.add('hidden');
  chartLoadingEl.classList.remove('hidden');
  showDomLoading();

  const provider = marketDataService.getProvider(selectedInstrument);
  const symbol = selectedInstrument.symbol;
  const interval = selectedInterval;

  try {
    const candles = await provider.fetchCandles(symbol, interval);
    if (myToken !== marketLoadToken) return; // a newer call has since started — discard this result
    candleSeries.setData(candles);
  } catch (err) {
    if (myToken !== marketLoadToken) return;
    console.error('Failed to load candles:', err);
    chartUnavailableEl.querySelector('div:nth-child(2)').textContent = 'Could not load chart data — check your connection and try again.';
    chartUnavailableEl.classList.remove('hidden');
  }
  if (myToken !== marketLoadToken) return;
  chartLoadingEl.classList.add('hidden');

  try {
    const ticker = await provider.fetchTicker(symbol);
    if (myToken !== marketLoadToken) return;
    if (ticker) renderTicker(ticker);
  } catch (err) {
    console.error('Failed to fetch ticker:', err);
  }
  if (myToken !== marketLoadToken) return;

  liveDisconnect = provider.connect(symbol, interval, {
    onOpen: () => { if (myToken === marketLoadToken) setConnectionStatus(true); },
    onClose: () => { if (myToken === marketLoadToken) setConnectionStatus(false); },
    onCandle: (candle) => {
      if (myToken !== marketLoadToken) return;
      candleSeries.update(candle);
      document.getElementById('chartPrice').textContent = '$' + candle.close.toLocaleString('en-US', { maximumFractionDigits: 2 });
      ptOnMarketPrice(candle.close);
    },
    onDepth: (bids, asks) => {
      if (myToken !== marketLoadToken) return;
      if (!provider.hasDOM) return;
      latestBids = bids;
      latestAsks = asks;
      renderDOM(bids, asks);
    },
  });
}

// --- Candlestick chart (lightweight-charts) ---
let priceChart = null;
let candleSeries = null;

function createChart() {
  const container = document.getElementById('priceChart');

  priceChart = LightweightCharts.createChart(container, {
    width: container.clientWidth,
    height: 320,
    layout: {
      background: { color: 'transparent' },
      textColor: '#8B92A0',
      fontFamily: 'JetBrains Mono, monospace',
      fontSize: 10,
    },
    grid: {
      vertLines: { color: '#1A2430' },
      horzLines: { color: '#1A2430' },
    },
    rightPriceScale: { borderColor: '#232D38' },
    timeScale: { borderColor: '#232D38', timeVisible: true, secondsVisible: false },
  });

  candleSeries = priceChart.addCandlestickSeries({
    upColor: '#5FAE7B',
    downColor: '#E5484D',
    borderUpColor: '#5FAE7B',
    borderDownColor: '#E5484D',
    wickUpColor: '#5FAE7B',
    wickDownColor: '#E5484D',
  });

  // A plain window 'resize' listener misses cases where the container's
  // size changes without the window itself resizing — e.g. it starts
  // hidden behind the auth gate (0 width) and only becomes visible once
  // sign-in completes. ResizeObserver catches that transition (and tab
  // switches, sidebar changes, mobile rotation, etc.) automatically.
  const resizeObserver = new ResizeObserver(() => {
    if (container.clientWidth > 0) {
      priceChart.applyOptions({ width: container.clientWidth });
    }
  });
  resizeObserver.observe(container);
}

createChart();
updateMarketStatusPill();
loadMarket();

// ---- 5. POSITION SIZE CALCULATOR ----

// A trade's "source" for analytics purposes: manually-logged trades (broker
// === 'Manual') are their own lens regardless of paper/real type; everything
// else is grouped by its type ('paper' or 'real'). This lets the Manual
// ledger show performance of hand-logged trades on their own, while Paper
// and Real equity still include every trade of that type (manual or auto).
function getTradeSource(t) {
  return t.broker === 'Manual' ? 'manual' : t.type;
}

function getStartingCapital(mode) {
  if (mode === 'paper') return appSettings.startingCapitalPaper;
  if (mode === 'real') return appSettings.startingCapitalReal;
  if (mode === 'manual') return appSettings.startingCapitalManual;
  // combined: Paper + Real starting pools (Manual is a separate reference
  // ledger over a subset of the same trades, not new money, so it's not
  // added again here).
  return appSettings.startingCapitalPaper + appSettings.startingCapitalReal;
}

function computeEquity(mode) {
  const trades = mode === 'manual'
    ? journal.filter(t => getTradeSource(t) === 'manual')
    : journal.filter(t => t.type === mode);
  const pnl = trades.reduce((sum, t) => sum + (parseFloat(t.pnl) || 0), 0);
  return getStartingCapital(mode) + pnl;
}

function updatePositionSize() {
  const capital = computeEquity(globalMode);
  const riskPct = parseFloat(document.getElementById('riskPercent').value) || 2;
  const stopPips = parseFloat(document.getElementById('stopDistance').value) || 50;

  const riskAmount = capital * (riskPct / 100);
  // Simplified: 1 pip on a standard lot ~ $10, so lot size = riskAmount / (stopPips * 10)
  const lotSize = (riskAmount / (stopPips * 10)).toFixed(2);

  document.getElementById('suggestedLot').textContent = lotSize;
}
document.getElementById('riskPercent').addEventListener('input', updatePositionSize);
document.getElementById('stopDistance').addEventListener('input', updatePositionSize);
updatePositionSize();

// ---- 6. LOG TRADE FORM SUBMIT (Phase 4: calculate risk%, R-multiple, net P&L) ----
// ---- "ALREADY CLOSED" ENTRY MODE ----
// Replaces the old standalone LOG TRADE form. Always writes type:'paper'
// — real trades only ever reach the journal through broker sync + Add
// Review, never through manual entry, so there's no path to an
// accidental duplicate real trade. Unlike the old form, this asks for
// an actual Exit Price rather than assuming the trade closed exactly at
// Take Profit — a trade can close early, late, or at a different level
// entirely, and this should reflect what actually happened.
async function logClosedTrade() {
  const pair = document.getElementById('closeInstrument').value.toUpperCase().trim();
  const direction = closeDirection; // 'BUY' | 'SELL', set by closeSetDirection()
  const entry = parseFloat(document.getElementById('closeEntry').value);
  const stopLoss = parseFloat(document.getElementById('closeStop').value);
  const exitPrice = parseFloat(document.getElementById('closeExit').value);
  const date = document.getElementById('closeDate').value;
  const notes = document.getElementById('tradeNotes').value;

  const quantity = parseFloat(document.getElementById('closeQuantity')?.value) || 1;
  const fees = parseFloat(document.getElementById('closeFees')?.value) || 0;
  const accountSize = parseFloat(document.getElementById('closeAccountSize')?.value);

  const emotionBefore = document.getElementById('tradeEmotionBefore')?.value || 'Neutral';
  const emotionDuring = document.getElementById('tradeEmotionDuring')?.value || 'Neutral';
  const emotionAfter = document.getElementById('tradeEmotionAfter')?.value || 'Neutral';
  const confidenceScore = parseInt(document.getElementById('tradeConfidence')?.value) || 5;
  const disciplineScore = parseInt(document.getElementById('tradeDiscipline')?.value) || 5;

  const strategy = document.getElementById('tradeStrategy')?.value || '';
  const setup = document.getElementById('tradeSetup')?.value || '';
  const timeframe = document.getElementById('tradeTimeframe')?.value || '';
  const marketSession = document.getElementById('tradeMarketSession')?.value || '';
  const entryReason = document.getElementById('tradeEntryReason')?.value || '';
  const confluenceTags = Array.from(document.querySelectorAll('.confluence-tag:checked')).map(cb => cb.value);

  if (!pair || isNaN(entry) || isNaN(stopLoss) || isNaN(exitPrice) || isNaN(quantity) || quantity <= 0) {
    alert('Please fill in Instrument, Entry, Stop Loss, Exit Price, and Quantity (> 0).');
    return;
  }
  if (!currentUser) {
    alert('You must be signed in to log a trade.');
    return;
  }

  const isLong = direction === 'BUY';
  const pnl = isLong ? (exitPrice - entry) * quantity : (entry - exitPrice) * quantity;
  const initialRisk = Math.abs(entry - stopLoss) * quantity;
  const rMultiple = initialRisk > 0 ? pnl / initialRisk : 0;
  const riskPct = accountSize && accountSize > 0 ? (initialRisk / accountSize) * 100 : null;
  const netPnl = pnl - fees;

  const { data: journalData, error: journalError } = await sb.from('trading_journal').insert([{
    user_id: currentUser.id,
    pair,
    entry_price: entry,
    exit_price: exitPrice,
    quantity,
    side: isLong ? 'BUY' : 'SELL',
    pnl,
    net_pnl: netPnl,
    fees,
    type: 'paper', // always paper — real trades only ever enter via broker sync + Add Review
    broker: 'Manual',
    commission: fees,
    entry_time: new Date(date).toISOString(),
    exit_time: new Date().toISOString(),
    notes,

    stop_loss: stopLoss,
    take_profit: null, // no longer assumed to equal exit — not asked for in this lightweight entry mode
    initial_risk: initialRisk,
    risk_pct: riskPct,
    r_multiple: rMultiple,

    emotion_before: emotionBefore,
    emotion_during: emotionDuring,
    emotion_after: emotionAfter,
    confidence_score: confidenceScore,
    discipline_score: disciplineScore,

    strategy,
    setup,
    timeframe,
    market_session: marketSession,
    entry_reason: entryReason,
  }]);

  if (journalError) {
    alert('Error saving trade: ' + journalError.message);
    return;
  }

  if (confluenceTags.length > 0 && journalData && journalData[0]) {
    const tradeId = journalData[0].id;
    const { data: tagRecords } = await sb
      .from('confluence_tags')
      .select('id')
      .in('tag_name', confluenceTags);

    if (tagRecords && tagRecords.length > 0) {
      const confluenceLinks = tagRecords.map(tag => ({
        trade_id: tradeId,
        tag_id: tag.id,
      }));
      await sb.from('trade_confluences').insert(confluenceLinks);
    }
  }

  resetClosedTradeFields();
  resetSharedJournalFields();
  await loadJournal();
  alert(`Trade logged! P&L: ${formatMoney(pnl)}, Net P&L: ${formatMoney(netPnl)}, R-Multiple: ${rMultiple.toFixed(2)}`);
}

function resetClosedTradeFields() {
  document.getElementById('closeInstrument').value = '';
  document.getElementById('closeEntry').value = '';
  document.getElementById('closeStop').value = '';
  document.getElementById('closeExit').value = '';
  document.getElementById('closeQuantity').value = '1';
  document.getElementById('closeFees').value = '0';
  document.getElementById('closeAccountSize').value = '';
  document.getElementById('closeDate').value = new Date().toISOString().split('T')[0];
  closeSetDirection('BUY');
}

function resetSharedJournalFields() {
  document.getElementById('tradeNotes').value = '';
  document.getElementById('tradeStrategy').value = '';
  document.getElementById('tradeSetup').value = '';
  document.getElementById('tradeTimeframe').value = '';
  document.getElementById('tradeMarketSession').value = '';
  document.getElementById('tradeEntryReason').value = '';
  document.getElementById('tradeConfidence').value = '5';
  document.getElementById('tradeDiscipline').value = '5';
  document.querySelectorAll('.confluence-tag').forEach(cb => cb.checked = false);
}



// ---- PHASE 4 JOURNAL FILTER STATE ----
let journalFilterState = {
  modes: [], // paper, real, manual — empty = all
  instruments: [], // BTC, ETH, etc — empty = all
  strategies: [], // empty = all
  emotions: [], // empty = all
  dateRangeStart: null,
  dateRangeEnd: null,
  searchText: '',
};

// ---- 7. JOURNAL (load from Supabase + render) ----
async function loadJournal() {
  const { data, error } = await sb
    .from('trading_journal')
    .select('*')
    .order('entry_time', { ascending: false });

  if (error) {
    console.error('Failed to load journal:', error);
    return;
  }

  journal = data || [];
  renderFilterUI(); // update filter UI with available options
  applyFiltersAndRender();
  if (typeof renderAnalyticsDashboard === 'function') renderAnalyticsDashboard();
}

function formatMoney(n) {
  const sign = n < 0 ? '-' : '';
  return sign + '$' + Math.abs(n).toFixed(2);
}

function isToday(isoString) {
  const d = new Date(isoString);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

// ---- FILTER APPLICATION & RENDER ----
function getFilteredJournal() {
  let filtered = journal;

  // Mode filter (paper, real, manual)
  if (journalFilterState.modes.length > 0) {
    filtered = filtered.filter(t => journalFilterState.modes.includes(t.type));
  }

  // Instrument filter
  if (journalFilterState.instruments.length > 0) {
    filtered = filtered.filter(t => journalFilterState.instruments.includes(t.pair));
  }

  // Strategy filter
  if (journalFilterState.strategies.length > 0) {
    filtered = filtered.filter(t => journalFilterState.strategies.includes(t.strategy));
  }

  // Emotion filter (before, during, after)
  if (journalFilterState.emotions.length > 0) {
    filtered = filtered.filter(t => 
      journalFilterState.emotions.includes(t.emotion_before) ||
      journalFilterState.emotions.includes(t.emotion_during) ||
      journalFilterState.emotions.includes(t.emotion_after)
    );
  }

  // Date range filter
  if (journalFilterState.dateRangeStart) {
    const startMs = new Date(journalFilterState.dateRangeStart).getTime();
    filtered = filtered.filter(t => new Date(t.entry_time).getTime() >= startMs);
  }
  if (journalFilterState.dateRangeEnd) {
    const endMs = new Date(journalFilterState.dateRangeEnd).getTime() + 86400000; // end of day
    filtered = filtered.filter(t => new Date(t.entry_time).getTime() <= endMs);
  }

  // Search filter (pair, strategy, notes)
  if (journalFilterState.searchText) {
    const search = journalFilterState.searchText.toLowerCase();
    filtered = filtered.filter(t =>
      (t.pair || '').toLowerCase().includes(search) ||
      (t.strategy || '').toLowerCase().includes(search) ||
      (t.notes || '').toLowerCase().includes(search)
    );
  }

  return filtered;
}

function applyFiltersAndRender() {
  const filtered = getFilteredJournal();
  renderStats(filtered);
  renderJournalTable(filtered);
  updateClearFiltersButton();
}

// Lights up the Clear Filters button whenever any filter differs from
// its default, so it's obvious at a glance that the journal isn't
// showing everything — not just when someone happens to remember they
// filtered it earlier.
function isAnyJournalFilterActive() {
  const s = journalFilterState;
  const allModesChecked = s.modes.length === 0 || s.modes.length === 3;
  return (
    !allModesChecked ||
    s.instruments.length > 0 ||
    s.strategies.length > 0 ||
    s.emotions.length > 0 ||
    !!s.dateRangeStart ||
    !!s.dateRangeEnd ||
    !!s.searchText
  );
}

function updateClearFiltersButton() {
  const btn = document.getElementById('filterClearBtn');
  if (!btn) return;
  const active = isAnyJournalFilterActive();
  btn.classList.toggle('has-active-filters', active);
  btn.textContent = active ? 'Clear Filters ✕' : 'Clear Filters';
}

// Resets both the underlying filter state AND every visible control
// back to its default — checking one without the other is exactly what
// made "clearing" not actually work before: the state could reset while
// three checkboxes, two multi-selects, two date inputs, and a search
// box all silently kept their old values.
function clearJournalFilters() {
  journalFilterState = {
    modes: [],
    instruments: [],
    strategies: [],
    emotions: [],
    dateRangeStart: null,
    dateRangeEnd: null,
    searchText: '',
  };

  ['filterPaper', 'filterReal', 'filterManual'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = true;
  });

  ['filterInstruments', 'filterStrategies', 'filterEmotions'].forEach(id => {
    const el = document.getElementById(id);
    if (el) Array.from(el.options).forEach(o => { o.selected = false; });
  });

  const startDate = document.getElementById('filterDateStart');
  if (startDate) startDate.value = '';
  const endDate = document.getElementById('filterDateEnd');
  if (endDate) endDate.value = '';

  const searchInput = document.getElementById('filterSearch');
  if (searchInput) searchInput.value = '';

  applyFiltersAndRender();
}
window.clearJournalFilters = clearJournalFilters;

// ---- BUILD FILTER UI (dropdown options derived from journal) ----
function renderFilterUI() {
  // Collect unique values from journal
  const uniqueInstruments = [...new Set(journal.map(t => t.pair).filter(Boolean))].sort();
  const uniqueStrategies = [...new Set(journal.map(t => t.strategy).filter(Boolean))].sort();
  const uniqueEmotions = [...new Set([
    ...journal.map(t => t.emotion_before),
    ...journal.map(t => t.emotion_during),
    ...journal.map(t => t.emotion_after),
  ].filter(Boolean))].sort();

  // Update instrument filter
  const instrumentSelect = document.getElementById('filterInstruments');
  if (instrumentSelect) {
    const current = Array.from(instrumentSelect.selectedOptions).map(o => o.value);
    instrumentSelect.innerHTML = '<option value="">All Instruments</option>' +
      uniqueInstruments.map(inst => `<option value="${inst}" ${current.includes(inst) ? 'selected' : ''}>${inst}</option>`).join('');
  }

  // Update strategy filter
  const strategySelect = document.getElementById('filterStrategies');
  if (strategySelect) {
    const current = Array.from(strategySelect.selectedOptions).map(o => o.value);
    strategySelect.innerHTML = '<option value="">All Strategies</option>' +
      uniqueStrategies.map(strat => `<option value="${strat}" ${current.includes(strat) ? 'selected' : ''}>${strat}</option>`).join('');
  }

  // Update emotion filter
  const emotionSelect = document.getElementById('filterEmotions');
  if (emotionSelect) {
    const current = Array.from(emotionSelect.selectedOptions).map(o => o.value);
    emotionSelect.innerHTML = '<option value="">All Emotions</option>' +
      uniqueEmotions.map(emot => `<option value="${emot}" ${current.includes(emot) ? 'selected' : ''}>${emot}</option>`).join('');
  }
}

// ---- FILTER EVENT LISTENERS ----
function setupFilterListeners() {
  // Mode filters (paper/real/manual)
  ['filterPaper', 'filterReal', 'filterManual'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', () => {
        journalFilterState.modes = [];
        if (document.getElementById('filterPaper')?.checked) journalFilterState.modes.push('paper');
        if (document.getElementById('filterReal')?.checked) journalFilterState.modes.push('real');
        if (document.getElementById('filterManual')?.checked) journalFilterState.modes.push('manual');
        applyFiltersAndRender();
      });
    }
  });

  // Instrument filter (multi-select)
  const instrumentSelect = document.getElementById('filterInstruments');
  if (instrumentSelect) {
    instrumentSelect.addEventListener('change', () => {
      journalFilterState.instruments = Array.from(instrumentSelect.selectedOptions).map(o => o.value);
      applyFiltersAndRender();
    });
  }

  // Strategy filter (multi-select)
  const strategySelect = document.getElementById('filterStrategies');
  if (strategySelect) {
    strategySelect.addEventListener('change', () => {
      journalFilterState.strategies = Array.from(strategySelect.selectedOptions).map(o => o.value);
      applyFiltersAndRender();
    });
  }

  // Emotion filter (multi-select)
  const emotionSelect = document.getElementById('filterEmotions');
  if (emotionSelect) {
    emotionSelect.addEventListener('change', () => {
      journalFilterState.emotions = Array.from(emotionSelect.selectedOptions).map(o => o.value);
      applyFiltersAndRender();
    });
  }

  // Date range filters
  const startDate = document.getElementById('filterDateStart');
  if (startDate) {
    startDate.addEventListener('change', () => {
      journalFilterState.dateRangeStart = startDate.value;
      applyFiltersAndRender();
    });
  }

  const endDate = document.getElementById('filterDateEnd');
  if (endDate) {
    endDate.addEventListener('change', () => {
      journalFilterState.dateRangeEnd = endDate.value;
      applyFiltersAndRender();
    });
  }

  // Search filter
  const searchInput = document.getElementById('filterSearch');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      journalFilterState.searchText = searchInput.value;
      applyFiltersAndRender();
    });
  }

  // Clear all filters
  const clearBtn = document.getElementById('filterClearBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', clearJournalFilters);
  }
}

// ---- STATS: LIVE COMPUTATION FROM FILTERED DATA ----
function renderStats(filteredJournal) {
  const displayed = filteredJournal || journal;

  // --- top bar, mode-specific ---
  const modeTrades = displayed.filter(t => t.type === globalMode);
  const todayPnL = modeTrades
    .filter(t => isToday(t.entry_time))
    .reduce((sum, t) => sum + (parseFloat(t.pnl) || 0), 0);
  const equity = computeEquity(globalMode);

  document.getElementById('topEquity').textContent = formatMoney(equity);
  const todayEl = document.getElementById('topTodayPnL');
  todayEl.textContent = formatMoney(todayPnL);
  todayEl.style.color = todayPnL >= 0 ? 'var(--green)' : 'var(--red)';

  document.getElementById('journalCount').textContent = displayed.length;

  // Note: the dedicated performance breakdown (win rate, profit factor,
  // avg win/loss, etc.) now lives on the Analytics tab, computed by
  // renderAnalyticsDashboard() from its own date/mode filters — not from
  // whatever filters are currently applied on the Journal tab.
}

// ---- JOURNAL TABLE: COMPACT VIEW ----
function buildTradeRow(t) {
  const pnl = parseFloat(t.pnl) || 0;
  const netPnl = parseFloat(t.net_pnl) || pnl;
  const rMultiple = parseFloat(t.r_multiple) || 0;
  const pnlClass = pnl >= 0 ? 'pnl-pos' : 'pnl-neg';
  const date = new Date(t.entry_time).toLocaleDateString();
  const side = t.side === 'BUY' ? 'LONG' : 'SHORT';

  return `
    <tr onclick="openTradeDetailModal('${t.id}')">
      <td>${date}</td>
      <td><strong>${t.pair}</strong></td>
      <td>${side}</td>
      <td>${parseFloat(t.entry_price).toFixed(4)}</td>
      <td>${parseFloat(t.exit_price).toFixed(4)}</td>
      <td class="${pnlClass}"><strong>${formatMoney(pnl)}</strong></td>
      <td>${rMultiple.toFixed(2)}R</td>
      <td><span class="pill ${t.type}">${t.type}</span></td>
    </tr>
  `;
}

function renderJournalTable(filteredJournal) {
  const rows = filteredJournal || journal;
  const body = document.getElementById('journalBody');
  if (rows.length === 0) {
    body.innerHTML = '<tr><td colspan="8" style="padding: 40px; text-align: center; color: var(--text-dim);">No trades match your filters</td></tr>';
    return;
  }
  body.innerHTML = rows.map(buildTradeRow).join('');
}

// ---- PREMIUM DETAIL MODAL ----
async function openTradeDetailModal(tradeId) {
  const trade = journal.find(t => t.id === tradeId);
  if (!trade) return;

  const pnl = parseFloat(trade.pnl) || 0;
  const netPnl = parseFloat(trade.net_pnl) || pnl;
  const fees = parseFloat(trade.fees) || 0;
  const rMultiple = parseFloat(trade.r_multiple) || 0;
  const initialRisk = parseFloat(trade.initial_risk) || 0;
  const riskPct = parseFloat(trade.risk_pct);
  const entryDate = new Date(trade.entry_time).toLocaleString();
  const exitDate = new Date(trade.exit_time).toLocaleString();
  const side = trade.side === 'BUY' ? 'LONG' : 'SHORT';
  const daysAgo = Math.floor((Date.now() - new Date(trade.entry_time).getTime()) / 86400000);

  // Fetch confluence tags for this trade
  const { data: confluences } = await sb
    .from('trade_confluences')
    .select('confluence_tags(tag_name)')
    .eq('trade_id', tradeId);
  
  const confluenceTags = confluences?.map(c => c.confluence_tags?.tag_name).filter(Boolean) || [];

  const resultClass = pnl >= 0 ? 'modal-result-win' : 'modal-result-loss';
  const resultEmoji = pnl >= 0 ? '📈' : '📉';

  const html = `
    <div class="modal-overlay" id="detailModalOverlay">
      <div class="detail-modal">
        <div class="modal-header">
          <div>
            <h2>${trade.pair} • ${side} • ${daysAgo}d ago</h2>
          </div>
          <button class="modal-close" onclick="closeTradeDetailModal()">&times;</button>
        </div>

        <div class="modal-result ${resultClass}">
          <div class="result-main">
            <span class="result-emoji">${resultEmoji}</span>
            <div>
              <div class="result-pnl">${formatMoney(pnl)} <span class="result-rmultiple">${rMultiple.toFixed(2)}R</span></div>
              <div class="result-net">Net P&L: ${formatMoney(netPnl)} ${fees > 0 ? `<span class="result-fees">(fees: ${formatMoney(fees)})</span>` : ''}</div>
            </div>
          </div>
        </div>

        <div class="modal-section">
          <h3>Trade Details</h3>
          <div class="detail-grid">
            <div class="detail-item">
              <span class="detail-label">Entry</span>
              <span class="detail-value">$${parseFloat(trade.entry_price).toFixed(4)}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Exit</span>
              <span class="detail-value">$${parseFloat(trade.exit_price).toFixed(4)}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Quantity</span>
              <span class="detail-value">${parseFloat(trade.quantity).toFixed(2)}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Stop Loss</span>
              <span class="detail-value">$${parseFloat(trade.stop_loss).toFixed(4)}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Take Profit</span>
              <span class="detail-value">$${parseFloat(trade.take_profit).toFixed(4)}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Initial Risk</span>
              <span class="detail-value">${formatMoney(initialRisk)}</span>
            </div>
            ${riskPct ? `<div class="detail-item">
              <span class="detail-label">Risk %</span>
              <span class="detail-value">${riskPct.toFixed(2)}%</span>
            </div>` : ''}
            <div class="detail-item">
              <span class="detail-label">Mode</span>
              <span class="detail-value pill ${trade.type}">${trade.type}</span>
            </div>
          </div>
        </div>

        <div class="modal-section">
          <h3>Why I Entered</h3>
          <div class="strategy-grid">
            ${trade.strategy ? `<div class="strategy-item"><strong>Strategy:</strong> ${trade.strategy}</div>` : ''}
            ${trade.setup ? `<div class="strategy-item"><strong>Setup:</strong> ${trade.setup}</div>` : ''}
            ${trade.timeframe ? `<div class="strategy-item"><strong>Timeframe:</strong> ${trade.timeframe}</div>` : ''}
            ${trade.market_session ? `<div class="strategy-item"><strong>Session:</strong> ${trade.market_session}</div>` : ''}
          </div>
          ${trade.entry_reason ? `<div class="entry-reason"><strong>Reason:</strong> ${trade.entry_reason}</div>` : ''}
          ${confluenceTags.length > 0 ? `
            <div class="confluence-tags">
              ${confluenceTags.map(tag => `<span class="tag-pill">${tag}</span>`).join('')}
            </div>
          ` : ''}
        </div>

        <div class="modal-section">
          <h3>Psychology Review</h3>
          <div class="psychology-grid">
            <div class="emotion-item">
              <strong>Before</strong>
              <span class="emotion-value">${trade.emotion_before || '—'}</span>
              ${trade.confidence_score ? `<span class="confidence">${trade.confidence_score}/10</span>` : ''}
            </div>
            <div class="emotion-item">
              <strong>During</strong>
              <span class="emotion-value">${trade.emotion_during || '—'}</span>
            </div>
            <div class="emotion-item">
              <strong>After</strong>
              <span class="emotion-value">${trade.emotion_after || '—'}</span>
              ${trade.discipline_score ? `<span class="discipline">${trade.discipline_score}/10</span>` : ''}
            </div>
          </div>
          ${trade.broker_connection_id ? `
            <div class="review-prompt" style="margin-top: 10px;">
              <span>${trade.emotion_before || trade.strategy ? 'Imported from your broker — update your review anytime.' : 'Imported from your broker — no psychology or strategy data yet.'}</span>
              <button class="btn-secondary" style="padding: 6px 12px; font-size: 11px;" onclick="openReviewForm('${trade.id}')">Add Review</button>
            </div>
          ` : ''}
          <div id="reviewFormContainer"></div>
        </div>

        ${trade.notes ? `<div class="modal-section">
          <h3>Notes</h3>
          <p class="notes-text">${trade.notes}</p>
        </div>` : ''}

        <div class="modal-section modal-times">
          <div><small>Entered: ${entryDate}</small></div>
          <div><small>Exited: ${exitDate}</small></div>
        </div>

        <div class="modal-actions">
          <button class="btn-secondary" onclick="closeTradeDetailModal()">Close</button>
          <button class="btn-danger" onclick="deleteTradeWithConfirm('${tradeId}')">Delete</button>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', html);
  document.getElementById('detailModalOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'detailModalOverlay') closeTradeDetailModal();
  });
}

function closeTradeDetailModal() {
  const overlay = document.getElementById('detailModalOverlay');
  if (overlay) overlay.remove();
}

// ---- DELETE WITH CONFIRMATION ----
async function deleteTradeWithConfirm(tradeId) {
  const confirmed = confirm('Delete this trade? This cannot be undone.');
  if (!confirmed) return;

  try {
    const { error } = await sb.from('trading_journal').delete().eq('id', tradeId);
    if (error) throw error;

    closeTradeDetailModal();
    await loadJournal();
  } catch (err) {
    alert('Error deleting trade: ' + err.message);
  }
}

window.openTradeDetailModal = openTradeDetailModal;
window.closeTradeDetailModal = closeTradeDetailModal;
window.deleteTradeWithConfirm = deleteTradeWithConfirm;

// ---- 8. POSITIONS PAGE ----
document.querySelectorAll('.pos-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pos-filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    posFilter = btn.dataset.posfilter;
    renderPositionsTable();
  });
});

function renderPositionsTable() {
  const filtered = posFilter === 'all' ? journal : journal.filter(t => t.type === posFilter);
  const rows = filtered.slice(0, 15); // "recently closed" — most recent 15
  const body = document.getElementById('positionsRecentBody');
  if (rows.length === 0) {
    body.innerHTML = '<tr><td colspan="7" style="padding: 40px; text-align: center; color: var(--text-dim);">No trades yet</td></tr>';
    return;
  }
  body.innerHTML = rows.map(buildTradeRow).join('');
}

// ---- 9. ANALYTICS: card values are populated by renderStats() (section 7) ----

// ---- 10. SETTINGS: risk defaults + starting capital, saved per-user in
// this browser's localStorage. Account-synced settings are a future phase. ----
function loadSettingsFromStorage() {
  if (!currentUser) return;
  const key = 'wardstone_settings_' + currentUser.id;
  const saved = localStorage.getItem(key);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      // Migrate old single-field starting capital to the new per-mode fields
      if (parsed.startingCapital !== undefined && parsed.startingCapitalPaper === undefined) {
        parsed.startingCapitalPaper = parsed.startingCapital;
        parsed.startingCapitalReal = parsed.startingCapital;
        parsed.startingCapitalManual = parsed.startingCapital;
      }
      appSettings = Object.assign(appSettings, parsed);
    } catch (e) {
      console.error('Failed to parse saved settings:', e);
    }
  }
  document.getElementById('riskPercent').value = appSettings.riskPercent;
  document.getElementById('stopDistance').value = appSettings.stopDistance;
  document.getElementById('settingsRiskPercent').value = appSettings.riskPercent;
  document.getElementById('settingsStopDistance').value = appSettings.stopDistance;
  document.getElementById('settingsStartingCapitalPaper').value = appSettings.startingCapitalPaper;
  document.getElementById('settingsStartingCapitalReal').value = appSettings.startingCapitalReal;
  document.getElementById('settingsStartingCapitalManual').value = appSettings.startingCapitalManual;
  updatePositionSize();
}

function saveSettings() {
  if (!currentUser) return;
  appSettings.riskPercent = parseFloat(document.getElementById('settingsRiskPercent').value) || 2;
  appSettings.stopDistance = parseFloat(document.getElementById('settingsStopDistance').value) || 50;
  appSettings.startingCapitalPaper = parseFloat(document.getElementById('settingsStartingCapitalPaper').value) || 10000;
  appSettings.startingCapitalReal = parseFloat(document.getElementById('settingsStartingCapitalReal').value) || 10000;
  appSettings.startingCapitalManual = parseFloat(document.getElementById('settingsStartingCapitalManual').value) || 10000;

  localStorage.setItem('wardstone_settings_' + currentUser.id, JSON.stringify(appSettings));

  document.getElementById('riskPercent').value = appSettings.riskPercent;
  document.getElementById('stopDistance').value = appSettings.stopDistance;
  updatePositionSize();
  renderStats();
  if (typeof renderAnalyticsDashboard === 'function') renderAnalyticsDashboard();
  alert('Settings saved.');
}
window.saveSettings = saveSettings;

// ============================================
// PHASE 3: PAPER TRADING EXECUTION PANEL
// Everything below is prefixed "pt" (paper trade) to avoid
// any collision with existing names above. Uses the global
// `tradingEngine` object from trading-engine.js, and reuses
// existing globals: sb, currentUser, selectedInstrument,
// globalMode, formatMoney(), computeEquity(), loadJournal().
// ============================================

let ptDirection = 'BUY';
let ptMarketPrice = null;
let ptOpenPositionIds = new Set(); // used to detect when a position disappears (closed)

// ---- Direction toggle (LONG / SHORT) ----
function ptSetDirection(direction) {
  ptDirection = direction;
  document.getElementById('execDirBuy').classList.toggle('active', direction === 'BUY');
  document.getElementById('execDirSell').classList.toggle('active', direction === 'SELL');
  ptUpdateCalc();
}
window.ptSetDirection = ptSetDirection;

// ---- "Market" button: fill entry with the latest known price ----
function ptSetEntryToMarket() {
  if (!isFinite(ptMarketPrice)) {
    ptShowStatus('No live market price yet — wait a moment and try again.', 'error');
    return;
  }
  document.getElementById('execEntryPrice').value = ptMarketPrice;
  ptUpdateCalc();
}
window.ptSetEntryToMarket = ptSetEntryToMarket;

// ---- Called whenever a new market price arrives (ticker or candle) ----
function ptOnMarketPrice(price) {
  if (!isFinite(price)) return;
  ptMarketPrice = price;
}
window.ptOnMarketPrice = ptOnMarketPrice;

// ---- Called when the user picks a new instrument on the Markets page ----
function ptOnInstrumentChanged(instrument) {
  ptMarketPrice = null;
  const echo = document.getElementById('execInstrumentEcho');
  if (echo) echo.textContent = instrument.label;
  const summaryInstrument = document.getElementById('execSummaryInstrument');
  if (summaryInstrument) summaryInstrument.textContent = instrument.label;
}
window.ptOnInstrumentChanged = ptOnInstrumentChanged;

// ---- Live risk / reward calculation as the user types ----
function ptUpdateCalc() {
  const entry = parseFloat(document.getElementById('execEntryPrice').value);
  const sl = parseFloat(document.getElementById('execStopLoss').value);
  const tp = parseFloat(document.getElementById('execTakeProfit').value);
  const qty = parseFloat(document.getElementById('execQuantity').value);

  const riskAmount = (isFinite(entry) && isFinite(sl) && isFinite(qty)) ? Math.abs(entry - sl) * qty : 0;
  const rewardAmount = (isFinite(entry) && isFinite(tp) && isFinite(qty)) ? Math.abs(tp - entry) * qty : 0;
  const equity = computeEquity(globalMode);
  const riskPct = equity > 0 ? (riskAmount / equity) * 100 : 0;
  const rr = riskAmount > 0 ? (rewardAmount / riskAmount) : 0;

  document.getElementById('execRiskAmount').textContent = formatMoney(riskAmount);
  document.getElementById('execRiskPercent').textContent = riskPct.toFixed(2) + '%';
  document.getElementById('execRewardAmount').textContent = formatMoney(rewardAmount);
  document.getElementById('execRRRatio').textContent = rr.toFixed(2) + ':1';

  document.getElementById('execSummaryInstrument').textContent = selectedInstrument ? selectedInstrument.label : '—';
  document.getElementById('execSummaryDirection').textContent = ptDirection === 'BUY' ? 'LONG' : 'SHORT';
  document.getElementById('execSummaryEntry').textContent = isFinite(entry) ? '$' + entry : '$—';
  document.getElementById('execSummarySL').textContent = isFinite(sl) ? '$' + sl : '$—';
  document.getElementById('execSummaryTP').textContent = isFinite(tp) ? '$' + tp : '$—';
  document.getElementById('execSummarySize').textContent = isFinite(qty) ? qty : '—';
}
['execEntryPrice', 'execStopLoss', 'execTakeProfit', 'execQuantity'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('input', ptUpdateCalc);
});
ptUpdateCalc();

// ---- Status banner above the execution panel ----
let ptStatusTimer = null;
function ptShowStatus(message, type) {
  const el = document.getElementById('executionStatus');
  el.textContent = message;
  el.className = 'pt-status ' + (type || '');
  el.classList.remove('hidden');
  clearTimeout(ptStatusTimer);
  ptStatusTimer = setTimeout(() => el.classList.add('hidden'), 6000);
}

// ---- EXECUTE PAPER TRADE ----
// ---- ENTRY MODE TOGGLE (Execute Now / Already Closed) ----
let currentEntryMode = 'live';

function setEntryMode(mode) {
  currentEntryMode = mode;
  const liveBtn = document.getElementById('entryModeLiveBtn');
  const closedBtn = document.getElementById('entryModeClosedBtn');
  const liveFields = document.getElementById('liveEntryFields');
  const closedFields = document.getElementById('closedEntryFields');
  const submitBtn = document.getElementById('submitPaperTradeBtn');

  if (mode === 'live') {
    liveBtn.classList.add('active');
    closedBtn.classList.remove('active');
    liveFields.classList.remove('hidden');
    closedFields.classList.add('hidden');
    submitBtn.textContent = 'EXECUTE PAPER TRADE';
  } else {
    closedBtn.classList.add('active');
    liveBtn.classList.remove('active');
    closedFields.classList.remove('hidden');
    liveFields.classList.add('hidden');
    submitBtn.textContent = 'LOG CLOSED TRADE';
  }
}
window.setEntryMode = setEntryMode;

// ---- DIRECTION TOGGLE for "Already Closed" mode ----
function closeSetDirection(side) {
  closeDirection = side;
  const buyBtn = document.getElementById('closeDirBuy');
  const sellBtn = document.getElementById('closeDirSell');
  buyBtn.classList.toggle('active', side === 'BUY');
  sellBtn.classList.toggle('active', side === 'SELL');
}
window.closeSetDirection = closeSetDirection;

// ---- SUBMIT DISPATCHER — one button, routes to whichever mode is active ----
async function submitPaperTrade() {
  if (currentEntryMode === 'live') {
    await executeLiveTrade();
  } else {
    await logClosedTrade();
  }
}
window.submitPaperTrade = submitPaperTrade;

// ---- LIVE EXECUTION — same engine as before, now also capturing the
// shared strategy/confluence/psychology fields so every live-executed
// trade carries full journaling context through to archiveToJournal()
// automatically when it closes (trading-engine.js already supports
// this — this was the missing piece wiring the form up to it). ----
async function executeLiveTrade() {
  if (!currentUser) { ptShowStatus('You must be signed in to execute a trade.', 'error'); return; }
  if (!selectedInstrument) { ptShowStatus('Select an instrument first.', 'error'); return; }

  const entry = parseFloat(document.getElementById('execEntryPrice').value);
  const sl = parseFloat(document.getElementById('execStopLoss').value);
  const tp = parseFloat(document.getElementById('execTakeProfit').value);
  const qty = parseFloat(document.getElementById('execQuantity').value);
  const notes = document.getElementById('tradeNotes').value;

  const strategy = document.getElementById('tradeStrategy')?.value || '';
  const setup = document.getElementById('tradeSetup')?.value || '';
  const timeframe = document.getElementById('tradeTimeframe')?.value || '';
  const marketSession = document.getElementById('tradeMarketSession')?.value || '';
  const entryReason = document.getElementById('tradeEntryReason')?.value || '';
  const confluenceTags = Array.from(document.querySelectorAll('.confluence-tag:checked')).map(cb => cb.value);
  const emotionBefore = document.getElementById('tradeEmotionBefore')?.value || '';
  const emotionDuring = document.getElementById('tradeEmotionDuring')?.value || '';
  const emotionAfter = document.getElementById('tradeEmotionAfter')?.value || '';
  const confidenceScore = parseInt(document.getElementById('tradeConfidence')?.value);
  const disciplineScore = parseInt(document.getElementById('tradeDiscipline')?.value);

  if (!isFinite(entry) || !isFinite(sl) || !isFinite(tp) || !isFinite(qty)) {
    ptShowStatus('Fill in Entry, Stop Loss, Take Profit, and Quantity.', 'error');
    return;
  }
  if (qty <= 0) { ptShowStatus('Quantity must be greater than zero.', 'error'); return; }

  const btn = document.getElementById('submitPaperTradeBtn');
  btn.disabled = true;
  ptShowStatus('Executing…', '');

  try {
    const position = await tradingEngine.executePaperTrade({
      symbol: selectedInstrument.symbol,
      label: selectedInstrument.label,
      side: ptDirection,
      entryPrice: entry,
      quantity: qty,
      stopLoss: sl,
      takeProfit: tp,
      notes,
      strategy, setup, timeframe, marketSession, entryReason, confluenceTags,
      emotionBefore, emotionDuring, emotionAfter, confidenceScore, disciplineScore,
    });

    document.getElementById('execEntryPrice').value = '';
    document.getElementById('execStopLoss').value = '';
    document.getElementById('execTakeProfit').value = '';
    resetSharedJournalFields();
    ptUpdateCalc();

    ptShowStatus('Trade executed — position ' + position.id.slice(0, 8) + ' is now open. Emotion/strategy context will appear in the journal automatically once it closes.', 'success');
    await ptRenderOpenPositions();
  } catch (err) {
    console.error('[EXECUTE] Failed:', err);
    ptShowStatus('Error: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}


// ---- Render OPEN POSITIONS (Positions tab) ----
async function ptRenderOpenPositions() {
  if (!currentUser) return;

  const positions = await tradingEngine.loadOpenPositions();
  const container = document.getElementById('openPositionsContainer');

  // Detect closures: any id we tracked last time that's no longer open
  // means a position closed (auto SL/TP or manual) — refresh the journal
  // so RECENTLY CLOSED / JOURNAL / ANALYTICS pick it up.
  const currentIds = new Set(positions.map(p => p.id));
  let somethingClosed = false;
  for (const id of ptOpenPositionIds) {
    if (!currentIds.has(id)) { somethingClosed = true; break; }
  }
  ptOpenPositionIds = currentIds;
  if (somethingClosed) await loadJournal();

  if (!positions.length) {
    container.innerHTML = '<div class="empty-state-inline">No open positions. Execute a paper trade from the Markets page to get started.</div>';
    return;
  }

  container.innerHTML = positions.map(ptBuildPositionCard).join('');
}
window.onPositionsUpdated = ptRenderOpenPositions; // called by trading-engine.js on every price tick

function ptBuildPositionCard(p) {
  const isLong = p.side === 'BUY';
  const pnl = parseFloat(p.unrealized_pnl) || 0;
  const pnlPct = parseFloat(p.unrealized_pnl_pct) || 0;
  const pnlClass = pnl >= 0 ? 'pnl-pos' : 'pnl-neg';
  const current = isFinite(p.current_price) ? p.current_price : p.entry_price;
  const riskAmount = Math.abs(p.entry_price - p.stop_loss) * p.quantity;
  const rrRatio = riskAmount > 0 ? (Math.abs(p.take_profit - p.entry_price) * p.quantity / riskAmount).toFixed(2) : '0.00';

  return `
    <div class="pt-position-card">
      <div class="pt-position-header">
        <span class="pt-position-symbol">${p.label}</span>
        <span class="pt-position-direction ${isLong ? 'long' : 'short'}">${isLong ? 'LONG' : 'SHORT'}</span>
      </div>
      <div class="pt-position-stats">
        <div class="pt-stat-item"><span>Entry</span><span>$${Number(p.entry_price).toFixed(4)}</span></div>
        <div class="pt-stat-item"><span>Current</span><span>$${Number(current).toFixed(4)}</span></div>
        <div class="pt-stat-item"><span>SL</span><span>$${Number(p.stop_loss).toFixed(4)}</span></div>
        <div class="pt-stat-item"><span>TP</span><span>$${Number(p.take_profit).toFixed(4)}</span></div>
        <div class="pt-stat-item ${pnlClass}"><span>Unrealized P&amp;L</span><span>${formatMoney(pnl)} (${pnlPct.toFixed(2)}%)</span></div>
        <div class="pt-stat-item"><span>Risk</span><span>${formatMoney(riskAmount)}</span></div>
        <div class="pt-stat-item"><span>Size</span><span>${p.quantity}</span></div>
        <div class="pt-stat-item"><span>R:R</span><span>${rrRatio}:1</span></div>
      </div>
      <div class="pt-position-controls">
        <button type="button" class="pt-btn-close" onclick="ptClosePosition('${p.id}')">Close Position</button>
        <button type="button" class="pt-btn-edit" onclick="ptEditSLTP('${p.id}', ${p.stop_loss}, ${p.take_profit})">Edit SL/TP</button>
      </div>
    </div>
  `;
}

// ---- Manual close: uses the position's own instrument price, fetched
// fresh (not just whatever's on screen for the currently selected chart) ----
async function ptClosePosition(positionId) {
  try {
    const { data: position, error } = await sb.from('positions').select('*').eq('id', positionId).single();
    if (error || !position) throw new Error('Position not found');

    const instrument = marketDataService.getInstrument(position.symbol);
    const provider = marketDataService.getProvider(instrument);
    const ticker = await provider.fetchTicker(position.symbol);
    if (!ticker || !isFinite(ticker.price)) throw new Error('No live price available to close at');

    const confirmed = confirm(`Close ${position.label} at $${ticker.price}?`);
    if (!confirmed) return;

    const result = await tradingEngine.closePositionManually(positionId, ticker.price);
    ptShowStatus('Position closed. P&L: ' + formatMoney(result.realizedPnl), 'success');
    await ptRenderOpenPositions();
    await loadJournal();
  } catch (err) {
    ptShowStatus('Error closing position: ' + err.message, 'error');
  }
}
window.ptClosePosition = ptClosePosition;

// ---- Edit SL/TP on an open position ----
async function ptEditSLTP(positionId, currentSL, currentTP) {
  const newSL = prompt('New Stop Loss:', currentSL);
  if (newSL === null) return;
  const newTP = prompt('New Take Profit:', currentTP);
  if (newTP === null) return;

  const sl = parseFloat(newSL);
  const tp = parseFloat(newTP);
  if (!isFinite(sl) || !isFinite(tp)) { ptShowStatus('Invalid SL/TP values.', 'error'); return; }

  try {
    await tradingEngine.editStopOrTP(positionId, sl, tp);
    ptShowStatus('SL/TP updated.', 'success');
    await ptRenderOpenPositions();
  } catch (err) {
    ptShowStatus('Error updating SL/TP: ' + err.message, 'error');
  }
}
window.ptEditSLTP = ptEditSLTP;

// ============================================
// PHASE 5: PERFORMANCE ANALYTICS DASHBOARD
// Every number on this dashboard is derived live from `journal` (the same
// array loaded/refreshed by loadJournal()). Nothing here is hardcoded —
// change a trade, delete one, log a new one, and this whole tab recomputes
// the next time loadJournal() runs or the tab is opened.
// ============================================

let analyticsState = {
  dateRange: '7d',       // '7d' | '30d' | '90d' | '1y' | 'all' | 'custom'
  customStart: null,     // 'YYYY-MM-DD'
  customEnd: null,       // 'YYYY-MM-DD'
  mode: 'all',           // 'all' | 'paper' | 'real' | 'manual' — top stats + risk metrics
  growthCurve: 'combined',// 'combined' | 'paper' | 'real' | 'manual' — chart only
};

let growthChart = null;
let growthSeries = null;
let growthChartInitialized = false;

// ---- DATE FILTERING (based on exit_time — the trade's closed date) ----
function anGetDateFilteredTrades(trades) {
  const { dateRange, customStart, customEnd } = analyticsState;
  if (dateRange === 'all') return trades;

  if (dateRange === 'custom') {
    let filtered = trades;
    if (customStart) {
      const startMs = new Date(customStart).getTime();
      filtered = filtered.filter(t => new Date(t.exit_time).getTime() >= startMs);
    }
    if (customEnd) {
      const endMs = new Date(customEnd).getTime() + 86400000; // inclusive end of day
      filtered = filtered.filter(t => new Date(t.exit_time).getTime() <= endMs);
    }
    return filtered;
  }

  const daysMap = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 };
  const days = daysMap[dateRange];
  if (!days) return trades;
  const cutoff = Date.now() - days * 86400000;
  return trades.filter(t => new Date(t.exit_time).getTime() >= cutoff);
}

// ---- MODE FILTERING (source lens: all / paper / real / manual) ----
function anGetModeFilteredTrades(trades, mode) {
  if (!mode || mode === 'all') return trades;
  if (mode === 'manual') return trades.filter(t => getTradeSource(t) === 'manual');
  return trades.filter(t => t.type === mode);
}

// ---- CORE METRIC COMPUTATION ----
function anComputeMetrics(trades) {
  const total = trades.length;
  const pnlOf = t => parseFloat(t.net_pnl ?? t.pnl) || 0;

  const wins = trades.filter(t => pnlOf(t) > 0);
  const losses = trades.filter(t => pnlOf(t) < 0);

  const totalPnL = trades.reduce((s, t) => s + pnlOf(t), 0);
  const grossProfit = wins.reduce((s, t) => s + pnlOf(t), 0);
  const grossLoss = losses.reduce((s, t) => s + pnlOf(t), 0); // negative

  const winRate = total > 0 ? (wins.length / total) * 100 : 0;
  const avgWin = wins.length ? grossProfit / wins.length : 0;
  const avgLoss = losses.length ? grossLoss / losses.length : 0;
  const profitFactor = grossLoss !== 0 ? Math.abs(grossProfit / grossLoss) : (grossProfit > 0 ? Infinity : null);

  const largestWin = wins.length ? Math.max(...wins.map(pnlOf)) : 0;
  const largestLoss = losses.length ? Math.min(...losses.map(pnlOf)) : 0;

  const rTrades = trades.filter(t => t.r_multiple !== null && t.r_multiple !== undefined && isFinite(parseFloat(t.r_multiple)));
  const avgR = rTrades.length ? rTrades.reduce((s, t) => s + parseFloat(t.r_multiple), 0) / rTrades.length : null;

  // Avg risk per trade + avg intended risk:reward, from trades that have
  // stop_loss/take_profit/entry_price/quantity recorded.
  const riskTrades = trades.filter(t => t.initial_risk !== null && t.initial_risk !== undefined && isFinite(parseFloat(t.initial_risk)) && parseFloat(t.initial_risk) > 0);
  const avgRisk = riskTrades.length ? riskTrades.reduce((s, t) => s + parseFloat(t.initial_risk), 0) / riskTrades.length : null;

  const rrTrades = trades.filter(t => {
    const entry = parseFloat(t.entry_price), sl = parseFloat(t.stop_loss), tp = parseFloat(t.take_profit);
    return isFinite(entry) && isFinite(sl) && isFinite(tp) && Math.abs(entry - sl) > 0;
  });
  const avgRR = rrTrades.length
    ? rrTrades.reduce((s, t) => {
        const entry = parseFloat(t.entry_price), sl = parseFloat(t.stop_loss), tp = parseFloat(t.take_profit);
        return s + (Math.abs(tp - entry) / Math.abs(entry - sl));
      }, 0) / rrTrades.length
    : null;

  return {
    total, winCount: wins.length, lossCount: losses.length,
    totalPnL, avgWin, avgLoss, winRate, profitFactor,
    largestWin, largestLoss, avgR, avgRisk, avgRR,
  };
}

// ---- EQUITY SERIES + DRAWDOWN (for the growth curve) ----
// Groups trades by calendar day (local time) and walks a cumulative balance
// forward from the mode's starting capital. Returns the series plus derived
// stats (current/highest balance, max drawdown $, and the peak->trough dates
// that produced it).
function anBuildEquitySeries(trades, mode) {
  const startingBalance = getStartingCapital(mode);
  const pnlOf = t => parseFloat(t.net_pnl ?? t.pnl) || 0;

  const sorted = [...trades].sort((a, b) => new Date(a.exit_time) - new Date(b.exit_time));

  // Aggregate P&L by day so the chart gets one clean point per day.
  const byDay = new Map(); // 'YYYY-MM-DD' -> pnl sum
  for (const t of sorted) {
    const d = new Date(t.exit_time);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    byDay.set(key, (byDay.get(key) || 0) + pnlOf(t));
  }

  const days = [...byDay.keys()].sort();
  const series = [];

  // Baseline point one day before the first trade (or today, if there are
  // no trades at all) so the curve always starts flat at the starting balance.
  const firstDayMs = days.length ? new Date(days[0] + 'T00:00:00Z').getTime() : Date.now();
  const baselineMs = firstDayMs - 86400000;
  series.push({ time: Math.floor(baselineMs / 1000), value: startingBalance });

  let running = startingBalance;
  let peak = startingBalance;
  let peakDay = days.length ? days[0] : null;
  let maxDrawdown = 0;
  let ddPeakDay = null, ddTroughDay = null;

  for (const day of days) {
    running += byDay.get(day);
    series.push({ time: Math.floor(new Date(day + 'T00:00:00Z').getTime() / 1000), value: running });

    if (running > peak) {
      peak = running;
      peakDay = day;
    }
    const dd = peak - running;
    if (dd > maxDrawdown) {
      maxDrawdown = dd;
      ddPeakDay = peakDay;
      ddTroughDay = day;
    }
  }

  const highestBalance = series.reduce((max, p) => Math.max(max, p.value), startingBalance);
  const currentBalance = series.length ? series[series.length - 1].value : startingBalance;
  const maxDrawdownPct = peak > 0 ? (maxDrawdown / peak) * 100 : 0;

  return {
    series, startingBalance, currentBalance, highestBalance,
    maxDrawdown, maxDrawdownPct, ddPeakDay, ddTroughDay,
  };
}

function anFormatDay(dayStr) {
  if (!dayStr) return '—';
  const d = new Date(dayStr + 'T00:00:00Z');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// ---- RENDER: TOP STAT GRID ----
function anRenderStatGrid(metrics) {
  document.getElementById('anTotalPnL').textContent = formatMoney(metrics.totalPnL);
  document.getElementById('anTotalPnL').className = 'an-stat-value ' + (metrics.totalPnL >= 0 ? 'text-success' : 'text-danger');

  document.getElementById('anWinRate').textContent = metrics.winRate.toFixed(1) + '%';
  document.getElementById('anProfitFactor').textContent =
    metrics.profitFactor === null ? '—' : (metrics.profitFactor === Infinity ? '∞' : metrics.profitFactor.toFixed(2));
  document.getElementById('anAvgR').textContent = metrics.avgR === null ? '—' : metrics.avgR.toFixed(2) + 'R';

  document.getElementById('anTotal').textContent = metrics.total;
  document.getElementById('anWinCount').textContent = metrics.winCount;
  document.getElementById('anLossCount').textContent = metrics.lossCount;

  document.getElementById('anAvgWin').textContent = formatMoney(metrics.avgWin);
  document.getElementById('anAvgLoss').textContent = formatMoney(metrics.avgLoss);
  document.getElementById('anLargestWin').textContent = formatMoney(metrics.largestWin);
  document.getElementById('anLargestLoss').textContent = formatMoney(metrics.largestLoss);

  document.getElementById('anAvgRisk').textContent = metrics.avgRisk === null ? '—' : formatMoney(metrics.avgRisk);
  document.getElementById('anAvgRR').textContent = metrics.avgRR === null ? '—' : `1 : ${metrics.avgRR.toFixed(2)}`;
}

// ---- RENDER: GROWTH CURVE (lightweight-charts area series) ----
function anInitGrowthChart() {
  const container = document.getElementById('growthChart');
  if (!container || growthChartInitialized) return;

  growthChart = LightweightCharts.createChart(container, {
    width: container.clientWidth,
    height: 320,
    layout: { background: { color: 'transparent' }, textColor: '#8B96A9', fontFamily: 'JetBrains Mono, monospace' },
    grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
    rightPriceScale: { borderColor: 'rgba(255,255,255,0.08)' },
    timeScale: { borderColor: 'rgba(255,255,255,0.08)', timeVisible: false },
    crosshair: { mode: 0 },
  });

  growthSeries = growthChart.addAreaSeries({
    lineColor: '#D4AF37',
    topColor: 'rgba(212, 165, 55, 0.25)',
    bottomColor: 'rgba(212, 165, 55, 0.02)',
    lineWidth: 2,
  });

  growthChartInitialized = true;

  window.addEventListener('resize', () => {
    if (growthChart && container.clientWidth > 0) {
      growthChart.applyOptions({ width: container.clientWidth });
    }
  });
}

function anRenderGrowthCurve(dateFilteredTrades) {
  const container = document.getElementById('growthChart');
  if (!container) return;

  anInitGrowthChart();
  if (!growthChart) return;

  // Resize in case the tab was hidden (0-width) when the chart was created.
  if (container.clientWidth > 0) growthChart.applyOptions({ width: container.clientWidth });

  const curveMode = analyticsState.growthCurve;
  const modeTrades = curveMode === 'combined' ? dateFilteredTrades : anGetModeFilteredTrades(dateFilteredTrades, curveMode);

  const result = anBuildEquitySeries(modeTrades, curveMode);

  if (result.series.length > 1) {
    growthSeries.setData(result.series);
    growthChart.timeScale().fitContent();
  } else {
    growthSeries.setData(result.series); // just the flat baseline point
  }

  const lineColor = result.currentBalance >= result.startingBalance ? '#5FAE7B' : '#E5484D';
  growthSeries.applyOptions({
    lineColor,
    topColor: result.currentBalance >= result.startingBalance ? 'rgba(95, 174, 123, 0.25)' : 'rgba(229, 72, 77, 0.2)',
    bottomColor: result.currentBalance >= result.startingBalance ? 'rgba(95, 174, 123, 0.02)' : 'rgba(229, 72, 77, 0.02)',
  });

  document.getElementById('anStartBalance').textContent = formatMoney(result.startingBalance);
  document.getElementById('anCurrentBalance').textContent = formatMoney(result.currentBalance);
  document.getElementById('anHighestBalance').textContent = formatMoney(result.highestBalance);

  const ddEl = document.getElementById('anDrawdownPeriod');
  if (result.maxDrawdown > 0 && result.ddPeakDay && result.ddTroughDay) {
    ddEl.textContent = `${formatMoney(-result.maxDrawdown)} (${result.maxDrawdownPct.toFixed(1)}%) · ${anFormatDay(result.ddPeakDay)} → ${anFormatDay(result.ddTroughDay)}`;
  } else {
    ddEl.textContent = 'No drawdown';
  }

  // Feed the top-grid Max Drawdown card from the CURRENT filter selection's
  // mode (not always "combined"), so it matches whatever the Mode filter
  // above is set to rather than always reflecting the chart toggle.
  const statMode = analyticsState.mode === 'all' ? 'combined' : analyticsState.mode;
  if (statMode === curveMode) {
    document.getElementById('anMaxDrawdown').textContent = result.maxDrawdown > 0
      ? `${formatMoney(-result.maxDrawdown)} (${result.maxDrawdownPct.toFixed(1)}%)`
      : '$0.00';
  }
}

// ---- MAX DRAWDOWN FOR THE STAT GRID (respects the Mode filter, independent
// of whatever the chart toggle is currently showing) ----
function anRenderMaxDrawdownForStatGrid(dateFilteredTrades) {
  const statMode = analyticsState.mode === 'all' ? 'combined' : analyticsState.mode;
  const modeTrades = statMode === 'combined' ? dateFilteredTrades : anGetModeFilteredTrades(dateFilteredTrades, statMode);
  const result = anBuildEquitySeries(modeTrades, statMode);
  document.getElementById('anMaxDrawdown').textContent = result.maxDrawdown > 0
    ? `${formatMoney(-result.maxDrawdown)} (${result.maxDrawdownPct.toFixed(1)}%)`
    : '$0.00';
}

// ---- ORCHESTRATOR ----
function renderAnalyticsDashboard() {
  if (!document.getElementById('tab-analytics')) return;

  const dateFiltered = anGetDateFilteredTrades(journal);
  const modeFiltered = anGetModeFilteredTrades(dateFiltered, analyticsState.mode);

  const metrics = anComputeMetrics(modeFiltered);
  anRenderStatGrid(metrics);
  anRenderMaxDrawdownForStatGrid(dateFiltered);
  anRenderGrowthCurve(dateFiltered);
}
window.renderAnalyticsDashboard = renderAnalyticsDashboard;

// ---- FILTER EVENT LISTENERS ----
function anSetupFilterListeners() {
  document.querySelectorAll('.an-range-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.an-range-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      analyticsState.dateRange = btn.dataset.range;
      document.getElementById('anCustomDateRow').style.display = analyticsState.dateRange === 'custom' ? 'flex' : 'none';
      renderAnalyticsDashboard();
    });
  });

  const customStart = document.getElementById('anCustomStart');
  const customEnd = document.getElementById('anCustomEnd');
  if (customStart) customStart.addEventListener('change', () => {
    analyticsState.customStart = customStart.value;
    renderAnalyticsDashboard();
  });
  if (customEnd) customEnd.addEventListener('change', () => {
    analyticsState.customEnd = customEnd.value;
    renderAnalyticsDashboard();
  });

  document.querySelectorAll('.an-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.an-mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      analyticsState.mode = btn.dataset.mode;
      renderAnalyticsDashboard();
    });
  });

  document.querySelectorAll('.an-curve-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.an-curve-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      analyticsState.growthCurve = btn.dataset.curve;
      renderAnalyticsDashboard();
    });
  });
}
anSetupFilterListeners();

// ============================================
// PHASE 6: ASSET TRADING ACTIVITY
// Which instruments the user actually trades, viewed by trade count,
// capital exposure, or P&L contribution. Everything here is derived
// live from `journal` (same source Phase 5 uses) — nothing hardcoded.
// Grouped by the trade's `pair` field (e.g. "BTC/USD"), which is what
// both auto-executed and manually-logged trades already store.
// ============================================

let assetActivityState = {
  dateRange: '7d',   // '7d' | '30d' | '90d' | '1y' | 'all'
  metric: 'count',   // 'count' | 'capital' | 'pnl'
};

// Brand-consistent categorical palette for chart segments. Assigned by
// sort position each render, not pinned to a specific instrument.
const AA_PALETTE = [
  '#D4AF37', // amber
  '#8B96A9', // info gray-blue
  '#5FAE7B', // green
  '#E8C547', // amber-light
  '#6E7B93', // muted blue-gray
  '#C9944A', // bronze
  '#7FB6A8', // teal-green
  '#A88BC2', // muted violet
  '#5A6470', // text-dim gray
  '#E5484D', // red (reserved for last/"Other")
];

// ---- PERIOD FILTER (same "exit_time" basis as the Analytics tab) ----
function aaGetDateFilteredTrades(trades) {
  const { dateRange } = assetActivityState;
  if (dateRange === 'all') return trades;
  const daysMap = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 };
  const days = daysMap[dateRange];
  if (!days) return trades;
  const cutoff = Date.now() - days * 86400000;
  return trades.filter(t => new Date(t.exit_time).getTime() >= cutoff);
}

// ---- GROUP TRADES BY INSTRUMENT ----
function aaComputeInstrumentStats(trades) {
  const byPair = new Map(); // pair -> { pair, trades, wins, pnl, capital }

  for (const t of trades) {
    const pair = (t.pair || 'UNKNOWN').trim();
    if (!byPair.has(pair)) byPair.set(pair, { pair, trades: 0, wins: 0, pnl: 0, capital: 0 });
    const row = byPair.get(pair);

    const pnl = parseFloat(t.net_pnl ?? t.pnl) || 0;
    const entry = parseFloat(t.entry_price) || 0;
    const qty = parseFloat(t.quantity) || 0;

    row.trades += 1;
    if (pnl > 0) row.wins += 1;
    row.pnl += pnl;
    row.capital += entry * qty; // notional exposure at entry
  }

  return [...byPair.values()].map(row => ({
    ...row,
    winRate: row.trades > 0 ? (row.wins / row.trades) * 100 : 0,
  }));
}

function aaMetricValue(stat, metric) {
  if (metric === 'capital') return stat.capital;
  if (metric === 'pnl') return Math.abs(stat.pnl);
  return stat.trades; // 'count'
}

// Sorts by the active metric, caps the chart/table to the top 9
// instruments and folds the remainder into a single "Other" bucket so
// the donut stays legible even with a long trading history.
function aaBuildActivityRows(stats, metric) {
  const sorted = [...stats].sort((a, b) => aaMetricValue(b, metric) - aaMetricValue(a, metric));
  const MAX_ROWS = 9;

  if (sorted.length <= MAX_ROWS) return sorted;

  const top = sorted.slice(0, MAX_ROWS);
  const rest = sorted.slice(MAX_ROWS);
  const other = rest.reduce((acc, r) => ({
    pair: 'Other',
    trades: acc.trades + r.trades,
    wins: acc.wins + r.wins,
    pnl: acc.pnl + r.pnl,
    capital: acc.capital + r.capital,
  }), { pair: 'Other', trades: 0, wins: 0, pnl: 0, capital: 0 });
  other.winRate = other.trades > 0 ? (other.wins / other.trades) * 100 : 0;

  return [...top, other];
}

// ---- SVG DONUT HELPERS (angle 0 = 12 o'clock, increases clockwise) ----
function aaPolarToCartesian(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

function aaDescribeDonutSegment(cx, cy, rOuter, rInner, startAngle, endAngle) {
  const startOuter = aaPolarToCartesian(cx, cy, rOuter, startAngle);
  const endOuter = aaPolarToCartesian(cx, cy, rOuter, endAngle);
  const endInner = aaPolarToCartesian(cx, cy, rInner, endAngle);
  const startInner = aaPolarToCartesian(cx, cy, rInner, startAngle);
  const largeArc = (endAngle - startAngle) > 180 ? 1 : 0;
  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${endInner.x} ${endInner.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${startInner.x} ${startInner.y}`,
    'Z',
  ].join(' ');
}

function aaEsc(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ---- RENDER: DONUT CHART ----
function aaRenderDonut(rows, metric, totalValue) {
  const svg = document.getElementById('aaDonutSvg');
  if (!svg) return;

  const cx = 170, cy = 170, rOuter = 150, rInner = 92;
  let angle = 0;
  const parts = [];

  if (!rows.length || totalValue <= 0) {
    // Empty state: a flat dim ring.
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${(rOuter + rInner) / 2}" fill="none" stroke="var(--border-soft)" stroke-width="${rOuter - rInner}" />`);
  } else {
    rows.forEach((row, i) => {
      const value = aaMetricValue(row, metric);
      const share = value / totalValue; // 0..1
      const sweep = share * 360;
      const startAngle = angle;
      const endAngle = angle + sweep;
      angle = endAngle;

      const color = row.pair === 'Other' ? '#3A3F47' : AA_PALETTE[i % AA_PALETTE.length];
      const pct = share * 100;
      const path = aaDescribeDonutSegment(cx, cy, rOuter, rInner, startAngle, endAngle);
      parts.push(`<path d="${path}" fill="${color}" stroke="var(--panel)" stroke-width="1.5" />`);

      // Only annotate segments large enough to hold readable text; skip
      // slivers rather than crowd the chart with unreadable labels.
      if (pct >= 4) {
        const midAngle = (startAngle + endAngle) / 2;
        const labelR = (rOuter + rInner) / 2;
        const pt = aaPolarToCartesian(cx, cy, labelR, midAngle);
        const nameSize = pct >= 8 ? 11 : 9.5;
        const pctSize = pct >= 8 ? 13 : 11;
        const label = pct >= 8 ? aaEsc(row.pair) : aaEsc(row.pair.split('/')[0]);
        parts.push(`
          <text x="${pt.x}" y="${pt.y - 5}" text-anchor="middle" class="aa-donut-label" font-size="${nameSize}">${label}</text>
          <text x="${pt.x}" y="${pt.y + 10}" text-anchor="middle" class="aa-donut-label" font-size="${pctSize}">${pct.toFixed(0)}%</text>
        `);
      } else {
        // Small segment: leader line out to a label past the ring edge.
        const midAngle = (startAngle + endAngle) / 2;
        const innerPt = aaPolarToCartesian(cx, cy, rOuter + 2, midAngle);
        const bendPt = aaPolarToCartesian(cx, cy, rOuter + 16, midAngle);
        const goingRight = Math.sin((midAngle * Math.PI) / 180) >= 0;
        const outPt = { x: bendPt.x + (goingRight ? 14 : -14), y: bendPt.y };
        const anchor = goingRight ? 'start' : 'end';
        parts.push(`
          <polyline points="${innerPt.x},${innerPt.y} ${bendPt.x},${bendPt.y} ${outPt.x},${outPt.y}" fill="none" stroke="var(--text-dim)" stroke-width="1" />
          <text x="${outPt.x + (goingRight ? 3 : -3)}" y="${outPt.y + 3}" text-anchor="${anchor}" class="aa-donut-label-outside" font-size="10">${aaEsc(row.pair.split('/')[0])} ${pct.toFixed(0)}%</text>
        `);
      }
    });
  }

  const centerLabel = metric === 'capital' ? 'CAPITAL' : metric === 'pnl' ? 'P&amp;L IMPACT' : 'TRADES';
  const centerValue = metric === 'capital' ? formatMoney(totalValue)
    : metric === 'pnl' ? formatMoney(totalValue)
    : String(Math.round(totalValue));

  parts.push(`
    <text x="${cx}" y="${cy - 6}" text-anchor="middle" class="aa-donut-center-value" font-size="20">${aaEsc(centerValue)}</text>
    <text x="${cx}" y="${cy + 14}" text-anchor="middle" class="aa-donut-center-label" font-size="10">${centerLabel}</text>
  `);

  svg.setAttribute('viewBox', '0 0 340 340');
  svg.innerHTML = parts.join('');
}

// ---- RENDER: SUPPORTING TABLE ----
function aaRenderTable(rows, metric, totalValue) {
  const tbody = document.getElementById('aaTableBody');
  if (!tbody) return;

  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="aa-empty">No trades in this period yet.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map((row, i) => {
    const color = row.pair === 'Other' ? '#3A3F47' : AA_PALETTE[i % AA_PALETTE.length];
    const pct = totalValue > 0 ? (aaMetricValue(row, metric) / totalValue) * 100 : 0;
    const pnlClass = row.pnl > 0 ? 'text-success' : (row.pnl < 0 ? 'text-danger' : '');
    return `
      <tr>
        <td><span class="aa-swatch" style="background:${color}"></span>${aaEsc(row.pair)}</td>
        <td>${row.trades}</td>
        <td>${row.winRate.toFixed(1)}%</td>
        <td class="${pnlClass}">${formatMoney(row.pnl)}</td>
        <td>${pct.toFixed(1)}%</td>
      </tr>
    `;
  }).join('');
}

// ---- DYNAMIC INSIGHT CARD ----
// Compares each instrument's share of trade activity against its share
// of total profit (or, if nothing is profitable, its share of total
// loss) and surfaces whichever gap is largest — i.e. the instrument
// that's punching furthest above or below its trading frequency. If no
// gap clears a meaningful threshold, or there isn't enough distinct
// activity to compare, the card is hidden rather than forcing a claim.
function aaComputeInsight(stats, totalTrades) {
  if (!stats.length || totalTrades === 0) return null;
  const withTrades = stats.filter(s => s.trades > 0);
  if (withTrades.length < 2) return null; // need at least 2 instruments to compare

  const totalProfit = withTrades.filter(s => s.pnl > 0).reduce((s, r) => s + r.pnl, 0);
  const totalLoss = withTrades.filter(s => s.pnl < 0).reduce((s, r) => s + Math.abs(r.pnl), 0);

  let best = null; // { row, tradeShare, valueShare, kind }

  for (const row of withTrades) {
    const tradeShare = (row.trades / totalTrades) * 100;

    if (row.pnl > 0 && totalProfit > 0) {
      const profitShare = (row.pnl / totalProfit) * 100;
      const gap = profitShare - tradeShare;
      if (gap >= 5 && (!best || gap > best.gap)) {
        best = { row, tradeShare, valueShare: profitShare, gap, kind: 'profit' };
      }
    }
    if (row.pnl < 0 && totalLoss > 0) {
      const lossShare = (Math.abs(row.pnl) / totalLoss) * 100;
      const gap = lossShare - tradeShare;
      if (gap >= 5 && (!best || gap > best.gap)) {
        best = { row, tradeShare, valueShare: lossShare, gap, kind: 'loss' };
      }
    }
  }

  if (!best) return null;

  const name = best.row.pair;
  const tradeSharePct = Math.round(best.tradeShare);
  const valueSharePct = Math.round(best.valueShare);

  return best.kind === 'profit'
    ? `${name} represents ${tradeSharePct}% of your trades but generated ${valueSharePct}% of your total profits.`
    : `${name} represents ${tradeSharePct}% of your trades but accounts for ${valueSharePct}% of your total losses.`;
}

function aaRenderInsight(stats, totalTrades) {
  const card = document.getElementById('aaInsightCard');
  const textEl = document.getElementById('aaInsightText');
  if (!card || !textEl) return;

  const insight = aaComputeInsight(stats, totalTrades);
  if (!insight) {
    card.style.display = 'none';
    textEl.textContent = '';
    return;
  }
  textEl.textContent = insight;
  card.style.display = 'flex';
}

// ---- ORCHESTRATOR ----
function renderAssetActivity() {
  if (!document.getElementById('tab-analytics')) return;

  const periodTrades = aaGetDateFilteredTrades(journal);
  const stats = aaComputeInstrumentStats(periodTrades);
  const rows = aaBuildActivityRows(stats, assetActivityState.metric);

  const totalValue = rows.reduce((s, r) => s + aaMetricValue(r, assetActivityState.metric), 0);

  aaRenderDonut(rows, assetActivityState.metric, totalValue);
  aaRenderTable(rows, assetActivityState.metric, totalValue);
  aaRenderInsight(stats, periodTrades.length);
}
window.renderAssetActivity = renderAssetActivity;

// ---- FILTER EVENT LISTENERS ----
function aaSetupFilterListeners() {
  document.querySelectorAll('.aa-range-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.aa-range-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      assetActivityState.dateRange = btn.dataset.range;
      renderAssetActivity();
    });
  });

  document.querySelectorAll('.aa-metric-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.aa-metric-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      assetActivityState.metric = btn.dataset.metric;
      renderAssetActivity();
    });
  });
}
aaSetupFilterListeners();

// Hook into the same orchestrator Phase 5 uses, so Asset Activity stays
// current whenever the Analytics tab re-renders (tab switch, new trade,
// edit, delete — anything that calls renderAnalyticsDashboard()).
const _renderAnalyticsDashboardPre6 = renderAnalyticsDashboard;
function renderAnalyticsDashboardWithAssetActivity() {
  _renderAnalyticsDashboardPre6();
  renderAssetActivity();
}
window.renderAnalyticsDashboard = renderAnalyticsDashboardWithAssetActivity;

// ============================================
// PHASE 7: TRADING PSYCHOLOGY / BEHAVIORAL ANALYTICS
// Looks for patterns across emotion, strategy, time-of-day, day-of-week,
// and session — all derived live from `journal`. Psychology fields
// (emotion_before/during/after, strategy, market_session) only exist on
// manually-logged trades (auto-executed trades don't collect them), so
// those sections naturally scope to whatever subset of trades has that
// field filled in. Nothing here is hardcoded: every card and sentence
// below is computed from whatever's actually in the journal, and small
// samples are labeled as such rather than used to assert a pattern.
// ============================================

// Sample-size gates. Below BH_MIN_MENTION a group isn't shown at all in
// the insights list (raw stat cards can still show it, tagged "n=1" etc,
// since displaying a number isn't the same as claiming a pattern).
// Between BH_MIN_MENTION and BH_MIN_CONFIDENT an insight can be shown
// but is visually flagged as a limited sample. At/above BH_MIN_CONFIDENT
// it's shown as a normal finding.
const BH_MIN_MENTION = 3;
const BH_MIN_CONFIDENT = 5;

let bhState = {
  dateRange: '30d', // '7d' | '30d' | '90d' | '1y' | 'all' — psychology patterns need more data than a week to mean much, so this defaults wider than the other Analytics filters
};

const BH_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function bhPnlOf(t) { return parseFloat(t.net_pnl ?? t.pnl) || 0; }

function bhGetDateFilteredTrades(trades) {
  const { dateRange } = bhState;
  if (dateRange === 'all') return trades;
  const daysMap = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 };
  const days = daysMap[dateRange];
  if (!days) return trades;
  const cutoff = Date.now() - days * 86400000;
  return trades.filter(t => new Date(t.exit_time).getTime() >= cutoff);
}

// ---- GENERIC GROUP STATS ----
// Groups `trades` by whatever key `keyFn` returns (skipping null/empty
// keys), and computes trade count, win rate, avg R, total P&L, and avg
// loss size for each group.
function bhGroupStats(trades, keyFn, displayFn) {
  const groups = new Map(); // key -> { key, display, trades: [] }
  for (const t of trades) {
    const raw = keyFn(t);
    if (raw === null || raw === undefined) continue;
    const key = String(raw).trim();
    if (!key) continue;
    const normKey = key.toLowerCase();
    if (!groups.has(normKey)) {
      groups.set(normKey, { key: normKey, display: displayFn ? displayFn(key) : key, trades: [] });
    }
    groups.get(normKey).trades.push(t);
  }

  return [...groups.values()].map(g => {
    const n = g.trades.length;
    const wins = g.trades.filter(t => bhPnlOf(t) > 0);
    const losses = g.trades.filter(t => bhPnlOf(t) < 0);
    const totalPnL = g.trades.reduce((s, t) => s + bhPnlOf(t), 0);
    const winRate = n > 0 ? (wins.length / n) * 100 : 0;
    const avgLoss = losses.length ? losses.reduce((s, t) => s + bhPnlOf(t), 0) / losses.length : 0; // negative or 0
    const rVals = g.trades.filter(t => t.r_multiple !== null && t.r_multiple !== undefined && isFinite(parseFloat(t.r_multiple)));
    const avgR = rVals.length ? rVals.reduce((s, t) => s + parseFloat(t.r_multiple), 0) / rVals.length : null;

    return { key: g.key, display: g.display, n, winRate, totalPnL, avgLoss, avgR, trades: g.trades };
  });
}

function bhTitleCase(str) {
  return str.split(/\s+/).map(w => w.length ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w).join(' ');
}

// ---- RENDER: EMOTIONAL PERFORMANCE ----
function bhRenderEmotionGrid(trades) {
  const el = document.getElementById('bhEmotionGrid');
  if (!el) return;

  const groups = bhGroupStats(trades, t => t.emotion_before, bhTitleCase)
    .sort((a, b) => b.n - a.n);

  if (!groups.length) {
    el.innerHTML = '<div class="bh-empty">Log trades with an emotional state (before entering) to see this breakdown.</div>';
    return;
  }

  el.innerHTML = groups.map(g => {
    const sentiment = g.totalPnL > 0 ? 'positive' : (g.totalPnL < 0 ? 'negative' : '');
    const pnlClass = g.totalPnL > 0 ? 'pnl-positive' : (g.totalPnL < 0 ? 'pnl-negative' : '');
    const sampleClass = g.n < BH_MIN_MENTION ? 'limited' : '';
    const sampleNote = g.n < BH_MIN_MENTION ? `n=${g.n} · limited sample` : `n=${g.n}`;
    return `
      <div class="bh-emotion-card ${sentiment}">
        <span class="bh-emotion-name">${aaEsc(g.display)}</span>
        <div class="bh-emotion-stat"><span>Win Rate</span><strong>${g.winRate.toFixed(0)}%</strong></div>
        <div class="bh-emotion-stat ${pnlClass}"><span>P&amp;L</span><strong>${formatMoney(g.totalPnL)}</strong></div>
        <span class="bh-sample-tag ${sampleClass}">${sampleNote}</span>
      </div>
    `;
  }).join('');
}

// ---- RENDER: TIME PERFORMANCE (hour-of-day + session) ----
function bhRenderTimePerformance(trades) {
  // Hour-of-day, keyed 0-23 from each trade's close/log timestamp.
  const hourGroups = bhGroupStats(trades, t => {
    if (!t.exit_time) return null;
    const d = new Date(t.exit_time);
    return isNaN(d.getTime()) ? null : String(d.getHours());
  }, key => {
    const h = parseInt(key, 10);
    const label = h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`;
    return label;
  });

  const qualifyingHours = hourGroups.filter(g => g.n >= BH_MIN_MENTION);
  bhFillBestWorst('bhBestHour', 'bhBestHourSub', 'bhWorstHour', 'bhWorstHourSub', qualifyingHours);

  // Session, keyed by the free-text market_session field the user tags manually.
  const sessionGroups = bhGroupStats(trades, t => t.market_session, bhTitleCase);
  const qualifyingSessions = sessionGroups.filter(g => g.n >= BH_MIN_MENTION);
  bhFillBestWorst('bhBestSession', 'bhBestSessionSub', 'bhWorstSession', 'bhWorstSessionSub', qualifyingSessions);
}

// ---- RENDER: DAY PERFORMANCE ----
function bhRenderDayPerformance(trades) {
  const dayGroups = bhGroupStats(trades, t => {
    if (!t.exit_time) return null;
    const d = new Date(t.exit_time);
    return isNaN(d.getTime()) ? null : String(d.getDay());
  }, key => BH_DAY_NAMES[parseInt(key, 10)]);

  const qualifying = dayGroups.filter(g => g.n >= BH_MIN_MENTION);
  bhFillBestWorst('bhBestDay', 'bhBestDaySub', 'bhWorstDay', 'bhWorstDaySub', qualifying);
}

// Shared helper: given a list of qualifying groups (already sample-size
// filtered), picks the best/worst by total P&L and writes them into the
// given element IDs. Needs at least 2 qualifying groups to make a
// "best vs worst" comparison meaningful; otherwise shows "Not enough data".
function bhFillBestWorst(bestId, bestSubId, worstId, worstSubId, groups) {
  const bestEl = document.getElementById(bestId);
  const bestSubEl = document.getElementById(bestSubId);
  const worstEl = document.getElementById(worstId);
  const worstSubEl = document.getElementById(worstSubId);
  if (!bestEl || !worstEl) return;

  if (groups.length < 2) {
    bestEl.textContent = '—';
    worstEl.textContent = '—';
    bestSubEl.textContent = groups.length === 0 ? 'Not enough data yet' : `Only 1 group with ${groups[0].n}+ trades so far`;
    worstSubEl.textContent = '';
    return;
  }

  const sorted = [...groups].sort((a, b) => b.totalPnL - a.totalPnL);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  bestEl.textContent = best.display;
  bestEl.className = 'an-stat-value text-success';
  bestSubEl.textContent = `${formatMoney(best.totalPnL)} · ${best.winRate.toFixed(0)}% win rate · n=${best.n}`;

  worstEl.textContent = worst.display;
  worstEl.className = 'an-stat-value text-danger';
  worstSubEl.textContent = `${formatMoney(worst.totalPnL)} · ${worst.winRate.toFixed(0)}% win rate · n=${worst.n}`;
}

// ---- RENDER: STRATEGY PERFORMANCE ----
function bhRenderStrategyTable(trades) {
  const tbody = document.getElementById('bhStrategyBody');
  if (!tbody) return;

  const groups = bhGroupStats(trades, t => t.strategy, bhTitleCase)
    .sort((a, b) => b.n - a.n);

  if (!groups.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="aa-empty">No strategy data logged yet.</td></tr>';
    return;
  }

  tbody.innerHTML = groups.map(g => {
    const pnlClass = g.totalPnL > 0 ? 'text-success' : (g.totalPnL < 0 ? 'text-danger' : '');
    const sampleFlag = g.n < BH_MIN_MENTION ? ' <span class="bh-sample-tag limited" style="margin-top:0;">limited</span>' : '';
    return `
      <tr>
        <td>${aaEsc(g.display)}${sampleFlag}</td>
        <td>${g.n}</td>
        <td>${g.winRate.toFixed(1)}%</td>
        <td>${g.avgR === null ? '—' : g.avgR.toFixed(2) + 'R'}</td>
        <td class="${pnlClass}">${formatMoney(g.totalPnL)}</td>
      </tr>
    `;
  }).join('');
}

// ---- BEHAVIORAL INSIGHTS ----
// Generates a short list of plain-language findings, each gated by
// sample size. Nothing here is a fixed template about a specific
// emotion or strategy being "good" or "bad" — every comparison is
// computed against the user's own overall numbers for the period.
function bhGenerateInsights(trades, overallMetrics) {
  const insights = []; // { text, n, confident }

  const push = (text, n) => {
    if (n < BH_MIN_MENTION) return;
    insights.push({ text, n, confident: n >= BH_MIN_CONFIDENT });
  };

  // -- Emotional state vs win rate --
  const emotionGroups = bhGroupStats(trades, t => t.emotion_before, bhTitleCase)
    .filter(g => g.n >= BH_MIN_MENTION);

  if (emotionGroups.length) {
    const byWinRate = [...emotionGroups].sort((a, b) => b.winRate - a.winRate);
    const bestEmotion = byWinRate[0];
    const worstEmotion = byWinRate[byWinRate.length - 1];

    if (bestEmotion && (emotionGroups.length === 1 || bestEmotion.winRate - overallMetrics.winRate >= 8)) {
      push(`Your win rate when trading in a "${bestEmotion.display}" state is ${bestEmotion.winRate.toFixed(0)}%.`, bestEmotion.n);
    }
    if (worstEmotion && worstEmotion.key !== bestEmotion.key && overallMetrics.winRate - worstEmotion.winRate >= 8) {
      push(`Your "${worstEmotion.display}" trades have a ${worstEmotion.winRate.toFixed(0)}% win rate.`, worstEmotion.n);
    }

    // -- Loss magnitude by emotional state, compared to loss size in every OTHER state --
    for (const g of emotionGroups) {
      const otherTrades = trades.filter(t => bhTitleCase(String(t.emotion_before || '').trim()) !== g.display);
      const otherLosses = otherTrades.filter(t => bhPnlOf(t) < 0);
      if (otherLosses.length < BH_MIN_MENTION) continue;
      const otherAvgLoss = otherLosses.reduce((s, t) => s + bhPnlOf(t), 0) / otherLosses.length; // negative
      if (g.avgLoss < 0 && otherAvgLoss < 0) {
        const ratio = Math.abs(g.avgLoss) / Math.abs(otherAvgLoss);
        if (ratio >= 1.3) {
          push(`Your average loss while trading in a "${g.display}" state is ${ratio.toFixed(1)}× larger than your typical loss.`, g.n);
        }
      }
    }
  }

  // -- Session comparison --
  const sessionGroups = bhGroupStats(trades, t => t.market_session, bhTitleCase)
    .filter(g => g.n >= BH_MIN_MENTION);
  if (sessionGroups.length >= 2) {
    const bySessionPnl = [...sessionGroups].sort((a, b) => b.totalPnL - a.totalPnL);
    const best = bySessionPnl[0];
    const worst = bySessionPnl[bySessionPnl.length - 1];
    if (best.totalPnL > 0) {
      push(`Your best performance occurs during the ${best.display} session, with a ${best.winRate.toFixed(0)}% win rate.`, best.n);
    }
    if (worst.totalPnL < 0 && worst.key !== best.key) {
      push(`Your weakest performance occurs during the ${worst.display} session, with a ${worst.winRate.toFixed(0)}% win rate.`, worst.n);
    }
  }

  // -- Day-of-week comparison --
  const dayGroups = bhGroupStats(trades, t => {
    if (!t.exit_time) return null;
    const d = new Date(t.exit_time);
    return isNaN(d.getTime()) ? null : String(d.getDay());
  }, key => BH_DAY_NAMES[parseInt(key, 10)]).filter(g => g.n >= BH_MIN_MENTION);

  if (dayGroups.length >= 2) {
    const byDayPnl = [...dayGroups].sort((a, b) => b.totalPnL - a.totalPnL);
    const best = byDayPnl[0];
    if (best.totalPnL > 0) {
      push(`You tend to perform best on ${best.display}s, with a ${best.winRate.toFixed(0)}% win rate.`, best.n);
    }
  }

  // -- Strategy comparison --
  const strategyGroups = bhGroupStats(trades, t => t.strategy, bhTitleCase)
    .filter(g => g.n >= BH_MIN_MENTION);
  if (strategyGroups.length >= 2) {
    const byStratWinRate = [...strategyGroups].sort((a, b) => b.winRate - a.winRate);
    const best = byStratWinRate[0];
    if (best.winRate - overallMetrics.winRate >= 8) {
      const rPart = best.avgR !== null ? ` and a ${best.avgR.toFixed(2)}R average` : '';
      push(`"${best.display}" is your most effective strategy so far, with a ${best.winRate.toFixed(0)}% win rate${rPart}.`, best.n);
    }
  }

  // Cap the list so it stays readable.
  return insights.slice(0, 7);
}

function bhRenderInsights(trades) {
  const list = document.getElementById('bhInsightsList');
  if (!list) return;

  const overallMetrics = anComputeMetrics(trades);
  const insights = bhGenerateInsights(trades, overallMetrics);

  if (!insights.length) {
    list.innerHTML = '<li class="bh-empty">Log more trades with emotion, strategy, and session details to unlock insights.</li>';
    return;
  }

  list.innerHTML = insights.map(i => `
    <li class="bh-insight-item ${i.confident ? '' : 'limited'}">
      <span class="bh-insight-icon">◆</span>
      <span>${aaEsc(i.text)}</span>
      <span class="bh-insight-tag">${i.confident ? `n=${i.n}` : `n=${i.n} · limited sample`}</span>
    </li>
  `).join('');
}

// ---- ORCHESTRATOR ----
function renderBehavioralAnalytics() {
  if (!document.getElementById('tab-analytics')) return;

  const periodTrades = bhGetDateFilteredTrades(journal);

  bhRenderEmotionGrid(periodTrades);
  bhRenderTimePerformance(periodTrades);
  bhRenderDayPerformance(periodTrades);
  bhRenderStrategyTable(periodTrades);
  bhRenderInsights(periodTrades);
}
window.renderBehavioralAnalytics = renderBehavioralAnalytics;

// ---- FILTER EVENT LISTENERS ----
function bhSetupFilterListeners() {
  document.querySelectorAll('.bh-range-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.bh-range-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      bhState.dateRange = btn.dataset.range;
      renderBehavioralAnalytics();
    });
  });
}
bhSetupFilterListeners();

// Chain onto the same orchestrator Phase 5/6 use, so Behavioral
// Analytics stays current on tab switch, new trades, edits, and deletes.
const _renderAnalyticsDashboardPre7 = renderAnalyticsDashboard;
function renderAnalyticsDashboardWithBehavioral() {
  _renderAnalyticsDashboardPre7();
  renderBehavioralAnalytics();
}
window.renderAnalyticsDashboard = renderAnalyticsDashboardWithBehavioral;

// ============================================
// PHASE 8: PAPER VS REAL PERFORMANCE
// Compares the same trader across the `type` column ('paper' vs 'real')
// to answer one question: does real money change how this person trades?
// Reuses anComputeMetrics() and anBuildEquitySeries() from Phase 5 rather
// than recomputing win rate / profit factor / drawdown logic a second
// time — same source of truth as the rest of Analytics.
//
// NOTE ON "COMBINED": Phase 5's existing growth-curve toggle has a
// "Combined" option that adds Paper + Real starting capital and walks a
// single blended balance forward from ALL trades' pnl mixed together —
// that's intentional for that toggle's purpose (one overview line) and
// isn't touched here. This section's own "Combined Journey" is a
// DIFFERENT view built specifically not to do that: it plots Paper and
// Real as two separate % return lines, never summed into one balance,
// per this phase's requirement.
// ============================================

const PVR_MIN_MENTION = 5;      // min trades on EACH side before any comparison insight is generated
const PVR_MIN_LOSS_MENTION = 3; // min losing trades on each side before the avg-loss-size insight is generated

let pvrState = {
  dateRange: '30d', // '7d' | '30d' | '90d' | '1y' | 'all'
};

let pvrJourneyChart = null;
let pvrPaperSeries = null;
let pvrRealSeries = null;
let pvrJourneyChartInitialized = false;

function pvrGetDateFilteredTrades(trades) {
  const { dateRange } = pvrState;
  if (dateRange === 'all') return trades;
  const daysMap = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 };
  const days = daysMap[dateRange];
  if (!days) return trades;
  const cutoff = Date.now() - days * 86400000;
  return trades.filter(t => new Date(t.exit_time).getTime() >= cutoff);
}

function pvrAvgPositionSize(trades) {
  const valid = trades.filter(t => isFinite(parseFloat(t.entry_price)) && isFinite(parseFloat(t.quantity)));
  if (!valid.length) return null;
  const sum = valid.reduce((s, t) => s + parseFloat(t.entry_price) * parseFloat(t.quantity), 0);
  return sum / valid.length;
}

// Profit Factor can be Infinity (no losing trades) or null (no trades at
// all) — neither is a usable bar width. This gives it a sane proxy width
// without ever pretending Infinity is a real number in the insights text.
function pvrPfBarProxy(pf, otherPf) {
  if (pf === null) return 0;
  if (pf === Infinity) {
    if (otherPf !== null && otherPf !== Infinity && isFinite(otherPf) && otherPf > 0) return otherPf * 1.5;
    return 5;
  }
  return pf;
}

// Normalizes two magnitudes to bar widths (0-100), each side's own max
// setting the 100% reference so every row is independently legible
// regardless of the units (%, $, R, count) it represents. A small
// non-zero value still gets a minimum visible sliver rather than
// disappearing entirely.
function pvrBarWidths(aRaw, bRaw) {
  const a = Math.abs(aRaw) || 0, b = Math.abs(bRaw) || 0;
  const max = Math.max(a, b);
  if (max <= 0) return [0, 0];
  const MIN_VISIBLE = 4;
  return [
    a <= 0 ? 0 : Math.max(MIN_VISIBLE, (a / max) * 100),
    b <= 0 ? 0 : Math.max(MIN_VISIBLE, (b / max) * 100),
  ];
}

// ---- RENDER: SIDE-BY-SIDE METRIC BARS ----
function pvrRenderBars(paperMetrics, realMetrics, paperEquity, realEquity) {
  const container = document.getElementById('pvrBars');
  if (!container) return;

  const pfPaperProxy = pvrPfBarProxy(paperMetrics.profitFactor, realMetrics.profitFactor);
  const pfRealProxy = pvrPfBarProxy(realMetrics.profitFactor, paperMetrics.profitFactor);

  const fmtPF = pf => pf === null ? '—' : (pf === Infinity ? '∞' : pf.toFixed(2));
  const fmtR = r => r === null || r === undefined ? '—' : (r >= 0 ? '+' : '') + r.toFixed(2) + 'R';
  const rClass = r => (r === null || r === undefined) ? '' : (r >= 0 ? 'text-success' : 'text-danger');

  const rows = [
    {
      label: 'Total Trades',
      paperRaw: paperMetrics.total, realRaw: realMetrics.total,
      paperDisplay: String(paperMetrics.total), realDisplay: String(realMetrics.total),
    },
    {
      label: 'Win Rate',
      paperRaw: paperMetrics.winRate, realRaw: realMetrics.winRate,
      paperDisplay: paperMetrics.winRate.toFixed(1) + '%', realDisplay: realMetrics.winRate.toFixed(1) + '%',
    },
    {
      label: 'P&L',
      paperRaw: paperMetrics.totalPnL, realRaw: realMetrics.totalPnL,
      paperDisplay: formatMoney(paperMetrics.totalPnL), realDisplay: formatMoney(realMetrics.totalPnL),
      paperClass: paperMetrics.totalPnL >= 0 ? 'text-success' : 'text-danger',
      realClass: realMetrics.totalPnL >= 0 ? 'text-success' : 'text-danger',
    },
    {
      label: 'Profit Factor',
      paperRaw: pfPaperProxy, realRaw: pfRealProxy,
      paperDisplay: fmtPF(paperMetrics.profitFactor), realDisplay: fmtPF(realMetrics.profitFactor),
    },
    {
      label: 'Average R',
      paperRaw: paperMetrics.avgR ?? 0, realRaw: realMetrics.avgR ?? 0,
      paperDisplay: fmtR(paperMetrics.avgR), realDisplay: fmtR(realMetrics.avgR),
      paperClass: rClass(paperMetrics.avgR), realClass: rClass(realMetrics.avgR),
    },
    {
      label: 'Max Drawdown',
      paperRaw: paperEquity.maxDrawdown, realRaw: realEquity.maxDrawdown,
      paperDisplay: paperEquity.maxDrawdown > 0 ? `${formatMoney(-paperEquity.maxDrawdown)} (${paperEquity.maxDrawdownPct.toFixed(1)}%)` : '$0.00',
      realDisplay: realEquity.maxDrawdown > 0 ? `${formatMoney(-realEquity.maxDrawdown)} (${realEquity.maxDrawdownPct.toFixed(1)}%)` : '$0.00',
    },
  ];

  container.innerHTML = rows.map(row => {
    const [wPaper, wReal] = pvrBarWidths(row.paperRaw, row.realRaw);
    return `
      <div class="pvr-metric-row">
        <div class="pvr-metric-label">${aaEsc(row.label)}</div>
        <div class="pvr-metric-bars">
          <div class="pvr-bar-pair">
            <div class="pvr-bar-track"><div class="pvr-bar-fill paper" style="width:${wPaper}%"></div></div>
            <span class="pvr-bar-value ${row.paperClass || ''}">${aaEsc(row.paperDisplay)}</span>
          </div>
          <div class="pvr-bar-pair">
            <div class="pvr-bar-track"><div class="pvr-bar-fill real" style="width:${wReal}%"></div></div>
            <span class="pvr-bar-value ${row.realClass || ''}">${aaEsc(row.realDisplay)}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ---- DYNAMIC INSIGHTS ----
// Every comparison here requires BOTH Paper and Real to individually
// clear PVR_MIN_MENTION trades in the selected period — a lopsided
// sample (e.g. 40 paper trades vs 2 real trades) can't support a "you
// perform differently" claim, so it's withheld rather than guessed at.
function pvrGenerateInsights(paperTrades, realTrades, paperMetrics, realMetrics) {
  const insights = [];
  const tag = `Paper n=${paperTrades.length}, Real n=${realTrades.length}`;

  // -- Overall win-rate direction --
  const wrGap = paperMetrics.winRate - realMetrics.winRate;
  if (Math.abs(wrGap) >= 10) {
    const strongerLabel = wrGap > 0 ? 'Paper' : 'Real';
    const weakerLabel = wrGap > 0 ? 'Real' : 'Paper';
    const strongerWR = wrGap > 0 ? paperMetrics.winRate : realMetrics.winRate;
    const weakerWR = wrGap > 0 ? realMetrics.winRate : paperMetrics.winRate;
    insights.push({
      text: `Your performance is stronger in ${strongerLabel} Trading than ${weakerLabel} Trading (${strongerWR.toFixed(0)}% vs ${weakerWR.toFixed(0)}% win rate).`,
      tag,
    });
  }

  // -- Profit factor gap (bonus, only when both sides have a usable finite number) --
  if (paperMetrics.profitFactor !== null && realMetrics.profitFactor !== null &&
      isFinite(paperMetrics.profitFactor) && isFinite(realMetrics.profitFactor)) {
    const pfGap = Math.abs(paperMetrics.profitFactor - realMetrics.profitFactor);
    if (pfGap >= 0.3) {
      insights.push({
        text: `Your profit factor is ${paperMetrics.profitFactor.toFixed(2)} in Paper Trading versus ${realMetrics.profitFactor.toFixed(2)} in Real Trading.`,
        tag,
      });
    }
  }

  // -- Average position size --
  const paperAvgSize = pvrAvgPositionSize(paperTrades);
  const realAvgSize = pvrAvgPositionSize(realTrades);
  if (paperAvgSize !== null && realAvgSize !== null && paperAvgSize > 0) {
    const ratio = realAvgSize / paperAvgSize;
    if (ratio >= 1.15) {
      insights.push({ text: `Your average position size is ${Math.round((ratio - 1) * 100)}% larger in Real Trading than Paper Trading.`, tag });
    } else if (ratio <= 0.87) {
      insights.push({ text: `Your average position size is ${Math.round((1 - ratio) * 100)}% smaller in Real Trading than Paper Trading.`, tag });
    }
  }

  // -- Average loss size — needs enough LOSING trades specifically, since that's a smaller subset than total trades --
  const paperLosses = paperTrades.filter(t => bhPnlOf(t) < 0);
  const realLosses = realTrades.filter(t => bhPnlOf(t) < 0);
  if (paperLosses.length >= PVR_MIN_LOSS_MENTION && realLosses.length >= PVR_MIN_LOSS_MENTION) {
    const paperAvgLoss = Math.abs(paperMetrics.avgLoss);
    const realAvgLoss = Math.abs(realMetrics.avgLoss);
    const lossTag = `Paper losses n=${paperLosses.length}, Real losses n=${realLosses.length}`;
    if (paperAvgLoss > 0) {
      const ratio = realAvgLoss / paperAvgLoss;
      if (ratio >= 1.15) {
        insights.push({ text: `Your average loss is ${Math.round((ratio - 1) * 100)}% larger in Real Trading than Paper Trading.`, tag: lossTag });
      } else if (ratio <= 0.87) {
        insights.push({ text: `Your average loss is ${Math.round((1 - ratio) * 100)}% smaller in Real Trading than Paper Trading.`, tag: lossTag });
      }
    }
  }

  return insights;
}

function pvrRenderInsightsList(paperTrades, realTrades, paperMetrics, realMetrics) {
  const list = document.getElementById('pvrInsightsList');
  if (!list) return;

  const enough = paperTrades.length >= PVR_MIN_MENTION && realTrades.length >= PVR_MIN_MENTION;
  if (!enough) {
    list.innerHTML = `<li class="bh-empty">Log at least ${PVR_MIN_MENTION} trades in both Paper and Real Trading during this period to unlock comparison insights — currently Paper: ${paperTrades.length}, Real: ${realTrades.length}.</li>`;
    return;
  }

  const insights = pvrGenerateInsights(paperTrades, realTrades, paperMetrics, realMetrics);
  if (!insights.length) {
    list.innerHTML = '<li class="bh-empty">No meaningful gap between Paper and Real performance in this period — that\'s a good sign of consistency.</li>';
    return;
  }

  list.innerHTML = insights.map(i => `
    <li class="bh-insight-item">
      <span class="bh-insight-icon">◆</span>
      <span>${aaEsc(i.text)}</span>
      <span class="bh-insight-tag">${aaEsc(i.tag)}</span>
    </li>
  `).join('');
}

// ---- RENDER: COMBINED JOURNEY (Paper and Real as separate % return lines) ----
function pvrInitJourneyChart() {
  const container = document.getElementById('pvrJourneyChart');
  if (!container || pvrJourneyChartInitialized) return;

  pvrJourneyChart = LightweightCharts.createChart(container, {
    width: container.clientWidth,
    height: 280,
    layout: { background: { color: 'transparent' }, textColor: '#8B96A9', fontFamily: 'JetBrains Mono, monospace' },
    grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
    rightPriceScale: { borderColor: 'rgba(255,255,255,0.08)' },
    timeScale: { borderColor: 'rgba(255,255,255,0.08)', timeVisible: false },
    crosshair: { mode: 0 },
  });

  pvrPaperSeries = pvrJourneyChart.addLineSeries({ color: '#8B96A9', lineWidth: 2, title: 'Paper' });
  pvrRealSeries = pvrJourneyChart.addLineSeries({ color: '#D4AF37', lineWidth: 2, title: 'Real' });
  pvrJourneyChartInitialized = true;

  window.addEventListener('resize', () => {
    if (pvrJourneyChart && container.clientWidth > 0) pvrJourneyChart.applyOptions({ width: container.clientWidth });
  });
}

// Converts an equity series (absolute dollars) into % return from that
// mode's own starting capital, so two different account sizes can share
// one y-axis without one dwarfing the other.
function pvrToReturnSeries(equityResult) {
  const start = equityResult.startingBalance;
  if (!start || start <= 0) return equityResult.series.map(p => ({ time: p.time, value: 0 }));
  return equityResult.series.map(p => ({ time: p.time, value: ((p.value - start) / start) * 100 }));
}

function pvrRenderJourneyChart(paperEquity, realEquity) {
  const container = document.getElementById('pvrJourneyChart');
  if (!container) return;

  pvrInitJourneyChart();
  if (!pvrJourneyChart) return;
  if (container.clientWidth > 0) pvrJourneyChart.applyOptions({ width: container.clientWidth });

  pvrPaperSeries.setData(pvrToReturnSeries(paperEquity));
  pvrRealSeries.setData(pvrToReturnSeries(realEquity));
  pvrJourneyChart.timeScale().fitContent();

  document.getElementById('pvrPaperStart').textContent = formatMoney(paperEquity.startingBalance);
  document.getElementById('pvrPaperCurrent').textContent = formatMoney(paperEquity.currentBalance);
  document.getElementById('pvrPaperHighest').textContent = formatMoney(paperEquity.highestBalance);
  document.getElementById('pvrRealStart').textContent = formatMoney(realEquity.startingBalance);
  document.getElementById('pvrRealCurrent').textContent = formatMoney(realEquity.currentBalance);
  document.getElementById('pvrRealHighest').textContent = formatMoney(realEquity.highestBalance);
}

// ---- ORCHESTRATOR ----
function renderPvrAnalysis() {
  if (!document.getElementById('tab-analytics')) return;

  const periodTrades = pvrGetDateFilteredTrades(journal);
  const paperTrades = anGetModeFilteredTrades(periodTrades, 'paper');
  const realTrades = anGetModeFilteredTrades(periodTrades, 'real');

  const paperMetrics = anComputeMetrics(paperTrades);
  const realMetrics = anComputeMetrics(realTrades);
  const paperEquity = anBuildEquitySeries(paperTrades, 'paper');
  const realEquity = anBuildEquitySeries(realTrades, 'real');

  pvrRenderBars(paperMetrics, realMetrics, paperEquity, realEquity);
  pvrRenderInsightsList(paperTrades, realTrades, paperMetrics, realMetrics);
  pvrRenderJourneyChart(paperEquity, realEquity);
}
window.renderPvrAnalysis = renderPvrAnalysis;

// ---- FILTER EVENT LISTENERS ----
function pvrSetupFilterListeners() {
  document.querySelectorAll('.pvr-range-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pvr-range-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      pvrState.dateRange = btn.dataset.range;
      renderPvrAnalysis();
    });
  });
}
pvrSetupFilterListeners();

// Chain onto the same orchestrator Phase 5/6/7 use, so Paper vs Real
// stays current on tab switch, new trades, edits, and deletes.
const _renderAnalyticsDashboardPre8 = renderAnalyticsDashboard;
function renderAnalyticsDashboardWithPvr() {
  _renderAnalyticsDashboardPre8();
  renderPvrAnalysis();
}
window.renderAnalyticsDashboard = renderAnalyticsDashboardWithPvr;

// ============================================
// PHASE 9: BROKER INTEGRATION
//
// Real trading accounts connect through three Supabase Edge Functions
// (broker-connect / broker-sync / broker-disconnect) — never directly
// from this file, since that's the only way broker credentials stay
// out of the browser. This module is entirely about UI state and
// calling those functions; it never sees a raw password or API key
// beyond the moment the user types it into the Connect Account form and
// it's sent straight to broker-connect over HTTPS.
//
// A broker_type being registered in BROKER_CATALOG does not mean it
// works — only 'mt5' is supported today. Everything else shows as
// "Coming soon" and is unselectable, matching the backend's own refusal
// to fake a connection (see supabase/functions/_shared/brokerProviders.ts).
// ============================================

const BROKER_CATALOG = [
  { id: 'mt5', name: 'MT5', sub: 'Exness & other MT5 brokers', supported: true },
  { id: 'mt4', name: 'MT4', sub: 'Coming soon', supported: false },
  { id: 'binance', name: 'Binance', sub: 'Coming soon', supported: false },
  { id: 'bybit', name: 'Bybit', sub: 'Coming soon', supported: false },
  { id: 'ibkr', name: 'Interactive Brokers', sub: 'Coming soon', supported: false },
];

const MT5_CREDENTIAL_FIELDS = [
  { key: 'login', label: 'Account Number', type: 'text', placeholder: 'e.g. 12345678' },
  { key: 'password', label: 'Investor Password', type: 'password', placeholder: 'Read-only investor password (recommended)' },
  { key: 'server', label: 'Broker Server', type: 'text', placeholder: 'e.g. Exness-MT5Real8' },
];

let brokerConnections = [];

// ---- Balance History modal (deposits/withdrawals, EA-native connections only) ----
let balanceHistoryState = {
  connectionId: null,
  operations: [],
  loading: false,
  error: null,
};

async function openBalanceHistoryModal(connectionId) {
  balanceHistoryState = { connectionId, operations: [], loading: true, error: null };
  renderBalanceHistoryModal();

  const { data, error } = await sb
    .from('broker_balance_operations')
    .select('operation_type, amount, occurred_at')
    .eq('broker_connection_id', connectionId)
    .order('occurred_at', { ascending: false });

  balanceHistoryState.loading = false;
  if (error) {
    balanceHistoryState.error = error.message || 'Failed to load balance history.';
  } else {
    balanceHistoryState.operations = data || [];
  }
  renderBalanceHistoryModal();
}
window.openBalanceHistoryModal = openBalanceHistoryModal;

function closeBalanceHistoryModal() {
  const overlay = document.getElementById('balanceHistoryModalOverlay');
  if (overlay) overlay.remove();
}
window.closeBalanceHistoryModal = closeBalanceHistoryModal;

function renderBalanceHistoryModal() {
  closeBalanceHistoryModal();
  if (!balanceHistoryState.connectionId) return;

  const rowsHtml = balanceHistoryState.loading
    ? `<div class="broker-empty">Loading…</div>`
    : balanceHistoryState.error
    ? `<div class="broker-connect-error">${aaEsc(balanceHistoryState.error)}</div>`
    : balanceHistoryState.operations.length === 0
    ? `<div class="broker-empty">No deposits or withdrawals recorded yet. This fills in automatically as the EA detects them — nothing to do here.</div>`
    : balanceHistoryState.operations.map(op => `
        <div class="balance-op-row">
          <span class="balance-op-type ${op.operation_type}">${op.operation_type === 'deposit' ? '↓ Deposit' : '↑ Withdrawal'}</span>
          <span class="balance-op-amount ${op.operation_type}">${op.operation_type === 'withdrawal' ? '−' : '+'}${formatMoney(op.amount)}</span>
          <span class="text-dim">${new Date(op.occurred_at).toLocaleString()}</span>
        </div>
      `).join('');

  document.body.insertAdjacentHTML('beforeend', `
    <div class="modal-overlay" id="balanceHistoryModalOverlay">
      <div class="detail-modal" style="max-width:480px;">
        <div class="modal-header">
          <h2>Balance History</h2>
          <button class="modal-close" onclick="closeBalanceHistoryModal()">×</button>
        </div>
        <div class="modal-section">
          <p class="broker-connect-note" style="margin-bottom:14px;">
            Deposits and withdrawals only — trade profit/loss is already reflected in your journal and isn't duplicated here.
          </p>
          <div class="balance-op-list">
            ${rowsHtml}
          </div>
        </div>
      </div>
    </div>
  `);
}
let brokerSyncInFlight = new Set(); // connectionIds currently mid-sync, so the button can disable itself

// ---- EA PAIRING (mt5 only) ----
// Alternative to the password-based MetaApi flow above: the trader
// runs a local, read-only MT5 Expert Advisor that pushes data directly
// to our backend (functions/ea-register, ea-sync, ea-heartbeat) —
// Wardstone never sees an MT5 login/password this way. Pairing itself
// needs no Edge Function: ea_pairing_codes has an RLS insert policy
// scoped to the owning user's own broker_connections (see migration
// 014), so this writes directly via the normal RLS-scoped `sb` client,
// the same way the rest of this file talks to broker_connections.
const EA_PAIRING_CODE_TTL_MS = 15 * 60 * 1000; // matches ea_pairing_codes.expires_at default in migration 014
const EA_PAIRING_POLL_INTERVAL_MS = 4000;

let eaPairingState = {
  connectionId: null,
  code: null,
  expiresAt: null,
  status: 'idle', // idle | generating | waiting | success | expired | error
  error: null,
};
let eaPairingPollHandle = null;
let eaPairingCountdownHandle = null;

function eaGeneratePairingCode() {
  // Short, unambiguous alphabet (no 0/O/1/I) since the trader has to
  // type this into an MT5 input field by hand.
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

function eaStopPairingPoll() {
  if (eaPairingPollHandle) { clearInterval(eaPairingPollHandle); eaPairingPollHandle = null; }
  if (eaPairingCountdownHandle) { clearInterval(eaPairingCountdownHandle); eaPairingCountdownHandle = null; }
}

// ---- Create the broker_connections row + first pairing code ----
async function startEaPairing() {
  const accountLabel = document.getElementById('connectAccountLabel')?.value.trim();
  const brokerName = document.getElementById('connectBrokerName')?.value.trim();

  if (!accountLabel) {
    connectModalState.error = 'Give this account a nickname so you can tell it apart from others.';
    renderConnectAccountModal();
    return;
  }

  connectModalState.submitting = true;
  connectModalState.error = null;
  renderConnectAccountModal();

  try {
    const { data: connection, error: connError } = await sb
      .from('broker_connections')
      .insert([{
        user_id: currentUser.id,
        broker_type: 'mt5',
        broker_name: brokerName || 'MT5',
        account_type: connectModalState.accountType,
        account_label: accountLabel,
        status: 'pending',
        sync_method: 'ea_native',
      }])
      .select()
      .single();
    if (connError) throw connError;

    await eaIssuePairingCode(connection.id);
  } catch (err) {
    connectModalState.submitting = false;
    connectModalState.error = err.message || 'Failed to start EA pairing.';
    renderConnectAccountModal();
  }
}
window.startEaPairing = startEaPairing;

// ---- Issue (or re-issue, if expired) a pairing code for an existing connection ----
async function eaIssuePairingCode(connectionId) {
  const code = eaGeneratePairingCode();
  const { error } = await sb.from('ea_pairing_codes').insert([{
    broker_connection_id: connectionId,
    code,
  }]);
  if (error) throw error;

  eaPairingState = {
    connectionId,
    code,
    expiresAt: Date.now() + EA_PAIRING_CODE_TTL_MS,
    status: 'waiting',
    error: null,
  };
  connectModalState.submitting = false;
  renderConnectAccountModal();
  eaStartPairingPoll();
}

function eaStartPairingPoll() {
  eaStopPairingPoll();

  eaPairingPollHandle = setInterval(async () => {
    if (!eaPairingState.connectionId) return;
    const { data, error } = await sb
      .from('broker_connections')
      .select('status, sync_method, ea_version, last_heartbeat_at')
      .eq('id', eaPairingState.connectionId)
      .single();
    if (error || !data) return;

    if (data.sync_method === 'ea_native' && data.status === 'connected') {
      eaPairingState.status = 'success';
      eaStopPairingPoll();
      renderConnectAccountModal();
      await loadBrokerConnections();
      setTimeout(() => closeConnectAccountModal(), 1800);
    }
  }, EA_PAIRING_POLL_INTERVAL_MS);

  eaPairingCountdownHandle = setInterval(() => {
    if (eaPairingState.status !== 'waiting') return;
    if (Date.now() >= eaPairingState.expiresAt) {
      eaPairingState.status = 'expired';
      eaStopPairingPoll();
      renderConnectAccountModal();
    } else {
      // Just re-render the countdown digits — cheap, modal is small.
      renderConnectAccountModal();
    }
  }, 1000);
}

function eaPairingSecondsLeft() {
  if (!eaPairingState.expiresAt) return 0;
  return Math.max(0, Math.ceil((eaPairingState.expiresAt - Date.now()) / 1000));
}

async function eaRegenerateCode() {
  if (!eaPairingState.connectionId) return;
  eaPairingState.status = 'generating';
  renderConnectAccountModal();
  try {
    await eaIssuePairingCode(eaPairingState.connectionId);
  } catch (err) {
    eaPairingState.status = 'error';
    eaPairingState.error = err.message || 'Failed to generate a new code.';
    renderConnectAccountModal();
  }
}
window.eaRegenerateCode = eaRegenerateCode;

function eaCopyPairingCode() {
  if (!eaPairingState.code) return;
  navigator.clipboard?.writeText(eaPairingState.code).catch(() => {});
  const btn = document.getElementById('eaCopyCodeBtn');
  if (btn) {
    const original = btn.textContent;
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = original; }, 1200);
  }
}
window.eaCopyPairingCode = eaCopyPairingCode;

// supabase-js's functions.invoke() does NOT automatically surface the
// JSON error body an Edge Function returns on a non-2xx response — by
// default you just get a generic "Edge Function returned a non-2xx
// status code" message, with the real reason buried in error.context
// (the raw Response object). This pulls the real message back out.
async function brokerExtractErrorMessage(error, fallback) {
  if (!error) return fallback;
  if (error.context && typeof error.context.json === 'function') {
    try {
      const body = await error.context.json();
      if (body && body.error) return body.error;
    } catch (_) {
      // response body wasn't JSON (or was already consumed) — fall through to the generic message
    }
  }
  return error.message || fallback;
}

let connectModalState = {
  brokerId: null,
  accountType: 'real',
  connectionMethod: 'ea', // 'ea' | 'password' — mt5 only; EA is the recommended default (read-only, no stored broker login)
  submitting: false,
  error: null,
};

// ---- LOAD + RENDER CONNECTIONS LIST ----
async function loadBrokerConnections() {
  if (!currentUser) return;
  const { data, error } = await sb
    .from('broker_connections')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[BROKER] Failed to load connections:', error);
    return;
  }
  brokerConnections = data || [];
  renderBrokerConnections();
}
window.loadBrokerConnections = loadBrokerConnections;

function brokerFormatRelativeTime(isoString) {
  if (!isoString) return 'Never';
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function renderBrokerConnections() {
  const container = document.getElementById('brokerConnectionsList');
  if (!container) return;

  if (!brokerConnections.length) {
    container.innerHTML = '<div class="broker-empty">No accounts connected yet. Click "+ Connect Account" to link a real or paper trading account.</div>';
    return;
  }

  container.innerHTML = brokerConnections.map(conn => {
    const brokerMeta = BROKER_CATALOG.find(b => b.id === conn.broker_type);
    const brokerDisplay = conn.broker_name || (brokerMeta ? brokerMeta.name : conn.broker_type);
    const syncing = brokerSyncInFlight.has(conn.id);
    const statusLabel = {
      pending: 'Connecting…',
      connected: 'Connected',
      error: 'Connection failed',
      disconnected: 'Disconnected',
    }[conn.status] || conn.status;

    const isEaNative = conn.sync_method === 'ea_native';

    return `
      <div class="broker-account-card">
        <div class="broker-account-main">
          <span class="broker-account-badge ${conn.account_type}">${conn.account_type}</span>
          <div>
            <div class="broker-account-name">
              ${aaEsc(conn.account_label)} <span class="text-dim" style="font-weight:400;">— ${aaEsc(brokerDisplay)}</span>
              ${isEaNative ? `<span class="ea-native-badge" title="Syncing via the local Wardstone EA — no stored broker login">EA</span>` : ''}
            </div>
            <div class="broker-status-row">
              <span class="broker-status-dot ${conn.status}"></span>
              <span>${statusLabel}</span>
              ${isEaNative && conn.status === 'connected'
                ? `<span>· Last heartbeat: ${brokerFormatRelativeTime(conn.last_heartbeat_at)}</span>`
                : conn.status === 'connected'
                ? `<span>· Last sync: ${brokerFormatRelativeTime(conn.last_sync_at)}</span>`
                : ''}
            </div>
          </div>
        </div>
        ${conn.status === 'error' && conn.last_sync_error ? `<div class="broker-error-note">${aaEsc(conn.last_sync_error)}</div>` : ''}
        ${isEaNative && conn.status === 'connected' && conn.equity != null ? `
          <div class="broker-telemetry-row">
            <span><span class="text-dim">Balance</span> ${formatMoney(conn.balance ?? 0)}</span>
            <span><span class="text-dim">Equity</span> ${formatMoney(conn.equity ?? 0)}</span>
            ${conn.margin_level != null ? `<span><span class="text-dim">Margin Level</span> ${conn.margin_level.toFixed(1)}%</span>` : ''}
          </div>
        ` : ''}
        <div class="broker-account-actions">
          ${conn.status === 'connected' && !isEaNative ? `
            <button class="btn-sync" ${syncing ? 'disabled' : ''} onclick="syncBrokerAccount('${conn.id}')">${syncing ? 'Syncing…' : 'Sync Now'}</button>
          ` : ''}
          ${isEaNative ? `
            <button class="btn-secondary" style="padding:6px 12px;font-size:11px;" onclick="openBalanceHistoryModal('${conn.id}')">Balance History</button>
          ` : ''}
          ${conn.status !== 'disconnected' ? `
            <button class="btn-disconnect" onclick="disconnectBrokerAccount('${conn.id}')">Disconnect</button>
          ` : `
            <button class="btn-disconnect" onclick="removeBrokerConnection('${conn.id}')">Remove</button>
          `}
        </div>
      </div>
    `;
  }).join('');
}

// Deletes a disconnected connection card entirely — distinct from
// Disconnect, which only marks a connection inactive. This is safe to
// do directly from the client (no Edge Function needed): RLS already
// scopes deletes to the owning user, credentials were already deleted
// at disconnect time, sync log rows cascade-delete automatically via
// the foreign key, and any trades already imported keep their history
// — they just lose the now-meaningless link back to a connection that
// no longer exists (broker_connection_id ON DELETE SET NULL).
async function removeBrokerConnection(connectionId) {
  const conn = brokerConnections.find(c => c.id === connectionId);
  const label = conn ? conn.account_label : 'this connection';
  if (!confirm(`Remove "${label}" from the list? Trades already imported stay in your journal — this just clears the stale card.`)) return;

  try {
    const { error } = await sb.from('broker_connections').delete().eq('id', connectionId);
    if (error) throw error;
    await loadBrokerConnections();
  } catch (err) {
    alert('Failed to remove: ' + (err.message || 'Unknown error'));
  }
}
window.removeBrokerConnection = removeBrokerConnection;

// ---- CONNECT ACCOUNT MODAL ----
function openConnectAccountModal() {
  connectModalState = { brokerId: null, accountType: 'real', connectionMethod: 'ea', submitting: false, error: null };
  eaStopPairingPoll();
  eaPairingState = { connectionId: null, code: null, expiresAt: null, status: 'idle', error: null };
  renderConnectAccountModal();
}
window.openConnectAccountModal = openConnectAccountModal;

function closeConnectAccountModal() {
  eaStopPairingPoll();
  const overlay = document.getElementById('connectModalOverlay');
  if (overlay) overlay.remove();
}
window.closeConnectAccountModal = closeConnectAccountModal;

function selectConnectionMethod(method) {
  connectModalState.connectionMethod = method;
  connectModalState.error = null;
  renderConnectAccountModal();
}
window.selectConnectionMethod = selectConnectionMethod;

function renderConnectAccountModal() {
  const selectedBroker = BROKER_CATALOG.find(b => b.id === connectModalState.brokerId);
  const credentialFields = selectedBroker && selectedBroker.id === 'mt5' ? MT5_CREDENTIAL_FIELDS : [];

  const html = `
    <div class="modal-overlay" id="connectModalOverlay">
      <div class="detail-modal" style="max-width: 480px;">
        <div class="modal-header">
          <h2>Connect Trading Account</h2>
          <button class="modal-close" onclick="closeConnectAccountModal()">&times;</button>
        </div>

        <div class="modal-section">
          <h3>Broker</h3>
          <div class="broker-picker-grid">
            ${BROKER_CATALOG.map(b => `
              <div class="broker-picker-option ${connectModalState.brokerId === b.id ? 'selected' : ''} ${!b.supported ? 'disabled' : ''}"
                   onclick="${b.supported ? `selectConnectBroker('${b.id}')` : ''}">
                <span class="broker-picker-name">${aaEsc(b.name)}</span>
                <span class="broker-picker-tag ${!b.supported ? 'coming-soon' : ''}">${aaEsc(b.sub)}</span>
              </div>
            `).join('')}
          </div>
        </div>

        ${selectedBroker ? `
          <div class="modal-section">
            <h3>Account Type</h3>
            <div class="account-type-toggle">
              <button class="${connectModalState.accountType === 'paper' ? 'selected paper' : ''}" onclick="selectConnectAccountType('paper')">Paper Account</button>
              <button class="${connectModalState.accountType === 'real' ? 'selected real' : ''}" onclick="selectConnectAccountType('real')">Real Account</button>
            </div>

            ${selectedBroker.id === 'mt5' ? `
              <h3 style="margin-top:14px;">Connection Method</h3>
              <div class="connection-method-toggle">
                <button class="${connectModalState.connectionMethod === 'ea' ? 'selected' : ''}" onclick="selectConnectionMethod('ea')">
                  EA — Read-Only <span class="method-tag recommended">Recommended</span>
                </button>
                <button class="disabled" disabled title="Temporarily unavailable — our MetaApi plan is out of capacity. Use the EA method instead, it works today and never needs your MT5 password.">
                  Password (MetaApi) <span class="method-tag unavailable">Unavailable</span>
                </button>
              </div>
            ` : ''}

            <div class="field">
              <label>Account Nickname</label>
              <input type="text" id="connectAccountLabel" placeholder="e.g. Exness Real — Main" ${eaPairingState.status !== 'idle' ? 'disabled' : ''}>
            </div>
            <div class="field">
              <label>Broker Name</label>
              <input type="text" id="connectBrokerName" placeholder="e.g. Exness" ${eaPairingState.status !== 'idle' ? 'disabled' : ''}>
            </div>

            ${selectedBroker.id === 'mt5' && connectModalState.connectionMethod === 'ea' ? renderEaPairingSection() : `
              ${credentialFields.map(f => `
                <div class="field">
                  <label>${aaEsc(f.label)}</label>
                  <input type="${f.type}" id="connectCred_${f.key}" placeholder="${aaEsc(f.placeholder || '')}">
                </div>
              `).join('')}

              <p class="broker-connect-note">Use your broker's <strong>investor password</strong> if you have one — it grants read-only access, so Wardstone can sync your data but can never place, modify, or close a trade with it.</p>

              ${connectModalState.error ? `<div class="broker-connect-error">${aaEsc(connectModalState.error)}</div>` : ''}

              <div class="modal-actions">
                <button class="btn-secondary" onclick="closeConnectAccountModal()">Cancel</button>
                <button class="btn-primary" ${connectModalState.submitting ? 'disabled' : ''} onclick="submitConnectAccount()">${connectModalState.submitting ? 'Connecting…' : 'Connect Account'}</button>
              </div>
            `}
          </div>
        ` : ''}
      </div>
    </div>
  `;

  closeConnectAccountModal();
  document.body.insertAdjacentHTML('beforeend', html);
  document.getElementById('connectModalOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'connectModalOverlay') closeConnectAccountModal();
  });
}

function renderEaPairingSection() {
  if (eaPairingState.status === 'idle') {
    return `
      <p class="broker-connect-note">
        The Wardstone Sync Agent is a small, read-only tool that runs inside your MT5 terminal.
        It never opens, modifies, or closes trades — it only reads your positions and pushes them
        to Wardstone. Your MT5 login and password are never sent to Wardstone at all with this method.
      </p>
      ${connectModalState.error ? `<div class="broker-connect-error">${aaEsc(connectModalState.error)}</div>` : ''}
      <div class="modal-actions">
        <button class="btn-secondary" onclick="closeConnectAccountModal()">Cancel</button>
        <button class="btn-primary" ${connectModalState.submitting ? 'disabled' : ''} onclick="startEaPairing()">${connectModalState.submitting ? 'Preparing…' : 'Generate Pairing Code'}</button>
      </div>
    `;
  }

  if (eaPairingState.status === 'generating') {
    return `<p class="broker-connect-note">Generating a new code…</p>`;
  }

  if (eaPairingState.status === 'waiting') {
    const secondsLeft = eaPairingSecondsLeft();
    const mins = Math.floor(secondsLeft / 60);
    const secs = String(secondsLeft % 60).padStart(2, '0');
    return `
      <div class="pairing-code-box">
        <div class="pairing-code-label">Pairing Code</div>
        <div class="pairing-code-value">${aaEsc(eaPairingState.code)}</div>
        <button class="btn-secondary" id="eaCopyCodeBtn" onclick="eaCopyPairingCode()">Copy</button>
      </div>
      <ol class="pairing-steps">
        <li>Open MT5, attach <strong>WardstoneSyncAgent</strong> to any chart.</li>
        <li>In the Inputs tab, paste this code into <strong>InpPairingCode</strong>.</li>
        <li>Click OK — this page updates automatically once it connects.</li>
      </ol>
      <div class="pairing-waiting-row">
        <span class="pairing-spinner"></span>
        <span>Waiting for the EA to connect… expires in ${mins}:${secs}</span>
      </div>
      <div class="modal-actions">
        <button class="btn-secondary" onclick="closeConnectAccountModal()">Close</button>
      </div>
    `;
  }

  if (eaPairingState.status === 'success') {
    return `
      <div class="pairing-success-row">✓ Connected — your EA is now syncing.</div>
    `;
  }

  if (eaPairingState.status === 'expired') {
    return `
      <div class="broker-connect-error">This code expired before the EA connected. Generate a new one and try again.</div>
      <div class="modal-actions">
        <button class="btn-secondary" onclick="closeConnectAccountModal()">Cancel</button>
        <button class="btn-primary" onclick="eaRegenerateCode()">Generate New Code</button>
      </div>
    `;
  }

  // 'error'
  return `
    <div class="broker-connect-error">${aaEsc(eaPairingState.error || 'Something went wrong.')}</div>
    <div class="modal-actions">
      <button class="btn-secondary" onclick="closeConnectAccountModal()">Cancel</button>
      <button class="btn-primary" onclick="eaRegenerateCode()">Try Again</button>
    </div>
  `;
}

function selectConnectBroker(brokerId) {
  connectModalState.brokerId = brokerId;
  connectModalState.error = null;
  renderConnectAccountModal();
}
window.selectConnectBroker = selectConnectBroker;

function selectConnectAccountType(type) {
  connectModalState.accountType = type;
  renderConnectAccountModal();
}
window.selectConnectAccountType = selectConnectAccountType;

async function submitConnectAccount() {
  const selectedBroker = BROKER_CATALOG.find(b => b.id === connectModalState.brokerId);
  if (!selectedBroker) return;

  const accountLabel = document.getElementById('connectAccountLabel')?.value.trim();
  const brokerName = document.getElementById('connectBrokerName')?.value.trim();
  const credentialFields = selectedBroker.id === 'mt5' ? MT5_CREDENTIAL_FIELDS : [];

  if (!accountLabel) {
    connectModalState.error = 'Give this account a nickname so you can tell it apart from others.';
    renderConnectAccountModal();
    return;
  }

  const credentials = {};
  for (const f of credentialFields) {
    const val = document.getElementById(`connectCred_${f.key}`)?.value.trim();
    if (!val) {
      connectModalState.error = `${f.label} is required.`;
      renderConnectAccountModal();
      return;
    }
    credentials[f.key] = val;
  }

  connectModalState.submitting = true;
  connectModalState.error = null;
  renderConnectAccountModal();

  try {
    const { data, error } = await sb.functions.invoke('broker-connect', {
      body: {
        brokerType: selectedBroker.id,
        brokerName: brokerName || selectedBroker.name,
        accountType: connectModalState.accountType,
        accountLabel,
        credentials,
      },
    });

    if (error) throw new Error(await brokerExtractErrorMessage(error, 'Failed to connect.'));
    if (data && data.error) throw new Error(data.error);

    closeConnectAccountModal();
    await loadBrokerConnections();
  } catch (err) {
    connectModalState.submitting = false;
    connectModalState.error = err.message || 'Failed to connect. Please check your details and try again.';
    renderConnectAccountModal();
  }
}
window.submitConnectAccount = submitConnectAccount;

// ---- SYNC NOW ----
async function syncBrokerAccount(connectionId) {
  brokerSyncInFlight.add(connectionId);
  renderBrokerConnections();

  try {
    const { data, error } = await sb.functions.invoke('broker-sync', { body: { connectionId } });
    if (error) throw new Error(await brokerExtractErrorMessage(error, 'Sync failed.'));
    if (data && data.error) throw new Error(data.error);

    // New real trades/positions may have just arrived — refresh
    // everything downstream that reads from them.
    await loadJournal();
    if (typeof ptRenderOpenPositions === 'function') await ptRenderOpenPositions();
  } catch (err) {
    alert('Sync failed: ' + (err.message || 'Unknown error'));
  } finally {
    brokerSyncInFlight.delete(connectionId);
    await loadBrokerConnections();
  }
}
window.syncBrokerAccount = syncBrokerAccount;

// ---- DISCONNECT ----
async function disconnectBrokerAccount(connectionId) {
  const conn = brokerConnections.find(c => c.id === connectionId);
  const label = conn ? conn.account_label : 'this account';
  const confirmed = confirm(`Disconnect "${label}"? Wardstone will stop syncing new data, and your stored credentials for this account will be deleted. Trades already imported stay in your journal.`);
  if (!confirmed) return;

  try {
    const { data, error } = await sb.functions.invoke('broker-disconnect', { body: { connectionId } });
    if (error) throw new Error(await brokerExtractErrorMessage(error, 'Disconnect failed.'));
    if (data && data.error) throw new Error(data.error);
    await loadBrokerConnections();
  } catch (err) {
    alert('Disconnect failed: ' + (err.message || 'Unknown error'));
  }
}
window.disconnectBrokerAccount = disconnectBrokerAccount;

// ============================================
// ADD REVIEW — attach emotion/strategy/notes to a broker-imported trade
// after it's closed. Broker syncs bring in entry/exit/size/P&L/fees,
// but a broker has no idea how you felt or why you took the trade —
// that context only exists in the trader's own head, so it's filled in
// here, after the fact, rather than guessed at or left permanently
// blank.
// ============================================

const REVIEW_EMOTION_BEFORE = ['Calm', 'Confident', 'Uncertain', 'Fearful', 'FOMO', 'Revenge', 'Overconfident'];
const REVIEW_EMOTION_DURING = ['Calm', 'Anxious', 'Impatient', 'Fearful', 'Greedy'];
const REVIEW_EMOTION_AFTER = ['Satisfied', 'Frustrated', 'Regretful', 'Angry', 'Neutral'];

function reviewOptionsHtml(options, current) {
  return `<option value="">—</option>` + options.map(o => `<option value="${o}" ${current === o ? 'selected' : ''}>${o}</option>`).join('');
}

function openReviewForm(tradeId) {
  const trade = journal.find(t => t.id === tradeId);
  if (!trade) return;

  const container = document.getElementById('reviewFormContainer');
  if (!container) return;

  container.innerHTML = `
    <div class="review-form">
      <div class="form-row-3">
        <div class="field">
          <label>Emotion Before</label>
          <select id="reviewEmotionBefore">${reviewOptionsHtml(REVIEW_EMOTION_BEFORE, trade.emotion_before)}</select>
        </div>
        <div class="field">
          <label>Emotion During</label>
          <select id="reviewEmotionDuring">${reviewOptionsHtml(REVIEW_EMOTION_DURING, trade.emotion_during)}</select>
        </div>
        <div class="field">
          <label>Emotion After</label>
          <select id="reviewEmotionAfter">${reviewOptionsHtml(REVIEW_EMOTION_AFTER, trade.emotion_after)}</select>
        </div>
      </div>
      <div class="field">
        <label>Strategy</label>
        <input type="text" id="reviewStrategy" value="${trade.strategy ? aaEsc(trade.strategy) : ''}" placeholder="e.g., Scalp, Swing, Breakout">
      </div>
      <div class="field">
        <label>Notes</label>
        <textarea id="reviewNotes" rows="2" placeholder="Why this trade, what you saw...">${trade.notes ? aaEsc(trade.notes) : ''}</textarea>
      </div>
      <div class="modal-actions">
        <button class="btn-secondary" onclick="cancelReviewForm()">Cancel</button>
        <button class="btn-primary" onclick="saveTradeReview('${tradeId}')">Save Review</button>
      </div>
    </div>
  `;
}
window.openReviewForm = openReviewForm;

function cancelReviewForm() {
  const container = document.getElementById('reviewFormContainer');
  if (container) container.innerHTML = '';
}
window.cancelReviewForm = cancelReviewForm;

async function saveTradeReview(tradeId) {
  const update = {
    emotion_before: document.getElementById('reviewEmotionBefore')?.value || null,
    emotion_during: document.getElementById('reviewEmotionDuring')?.value || null,
    emotion_after: document.getElementById('reviewEmotionAfter')?.value || null,
    strategy: document.getElementById('reviewStrategy')?.value.trim() || null,
    notes: document.getElementById('reviewNotes')?.value.trim() || null,
  };

  try {
    const { error } = await sb.from('trading_journal').update(update).eq('id', tradeId);
    if (error) throw error;

    await loadJournal();
    closeTradeDetailModal();
    await openTradeDetailModal(tradeId);
  } catch (err) {
    alert('Failed to save review: ' + err.message);
  }
}
window.saveTradeReview = saveTradeReview;
