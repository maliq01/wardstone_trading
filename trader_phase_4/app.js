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
}
window.goToTab = goToTab;

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => goToTab(btn.dataset.tab));
});

// Paper / Real mode toggle — controls the topbar equity + today's P&L lens,
// and the default Mode on the trade form. Journal/Positions keep their own
// independent All/Paper/Real filters so full history is always reachable.
let globalMode = 'paper';
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    globalMode = btn.dataset.mode;
    document.getElementById('tradeMode').value = globalMode === 'paper' ? 'Paper Trading' : 'Real Trading';
    const badge = document.getElementById('formModeBadge');
    badge.textContent = globalMode.toUpperCase();
    badge.className = 'mode-badge' + (globalMode === 'real' ? ' real' : '');
    updatePositionSize();
    renderStats();
  });
});

// ---- 3. APP STATE ----
let journal = [];            // all trades loaded from Supabase
let journalFilter = 'all';   // Journal page filter
let posFilter = 'all';       // Positions page filter
let selectedDirection = 'Long';
let appSettings = { riskPercent: 2, stopDistance: 50, startingCapital: 10000 };

// ---- CLOCK (kept in top bar market status area is static; time no longer
// shown standalone in Phase 1 layout, connection status covers "live" info) ----

// ---- DIRECTION TOGGLE (Long/Short buttons) ----
document.querySelectorAll('.btn-direction').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.btn-direction').forEach(b => b.classList.remove('active', 'buy', 'sell'));
    selectedDirection = btn.dataset.direction;
    btn.classList.add('active', selectedDirection === 'Long' ? 'buy' : 'sell');
    document.getElementById('tradeDirection').value = selectedDirection;
  });
});

document.getElementById('tradeDate').value = new Date().toISOString().split('T')[0];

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
function computeEquity(mode) {
  const trades = journal.filter(t => t.type === mode);
  const pnl = trades.reduce((sum, t) => sum + (parseFloat(t.pnl) || 0), 0);
  return appSettings.startingCapital + pnl;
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
document.getElementById('tradeForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  // ---- Basic trade details ----
  const pair = document.getElementById('tradePair').value.toUpperCase().trim();
  const direction = document.getElementById('tradeDirection').value;
  const mode = document.getElementById('tradeMode').value;
  const entry = parseFloat(document.getElementById('tradeEntry').value);
  const stopLoss = parseFloat(document.getElementById('tradeStop').value);
  const takeProfit = parseFloat(document.getElementById('tradeTarget').value);
  const date = document.getElementById('tradeDate').value;
  const notes = document.getElementById('tradeNotes').value;

  // ---- Phase 4: Quantity + Fees ----
  const quantity = parseFloat(document.getElementById('tradeQuantity')?.value) || 1;
  const fees = parseFloat(document.getElementById('tradeFees')?.value) || 0;
  const accountSize = parseFloat(document.getElementById('tradeAccountSize')?.value);

  // ---- Phase 4: Psychology ----
  const emotionBefore = document.getElementById('tradeEmotionBefore')?.value || 'Neutral';
  const emotionDuring = document.getElementById('tradeEmotionDuring')?.value || 'Neutral';
  const emotionAfter = document.getElementById('tradeEmotionAfter')?.value || 'Neutral';
  const confidenceScore = parseInt(document.getElementById('tradeConfidence')?.value) || 5;
  const disciplineScore = parseInt(document.getElementById('tradeDiscipline')?.value) || 5;

  // ---- Phase 4: Strategy tagging ----
  const strategy = document.getElementById('tradeStrategy')?.value || '';
  const setup = document.getElementById('tradeSetup')?.value || '';
  const timeframe = document.getElementById('tradeTimeframe')?.value || '';
  const marketSession = document.getElementById('tradeMarketSession')?.value || '';
  const entryReason = document.getElementById('tradeEntryReason')?.value || '';
  const confluenceTags = Array.from(document.querySelectorAll('.confluence-tag:checked')).map(cb => cb.value);

  // ---- Validation ----
  if (!pair || isNaN(entry) || isNaN(stopLoss) || isNaN(takeProfit) || isNaN(quantity) || quantity <= 0) {
    alert('Please fill in Pair, Entry, Stop Loss, Take Profit, and Quantity (> 0).');
    return;
  }
  if (!currentUser) {
    alert('You must be signed in to log a trade.');
    return;
  }

  // ---- Calculate P&L (actual outcome logged) ----
  const isLong = direction === 'Long';
  const pnl = isLong ? (takeProfit - entry) * quantity : (entry - takeProfit) * quantity;

  // ---- Calculate RISK metrics (same as auto-executed trades) ----
  const initialRisk = Math.abs(entry - stopLoss) * quantity;
  const rMultiple = initialRisk > 0 ? pnl / initialRisk : 0;
  const riskPct = accountSize && accountSize > 0 ? (initialRisk / accountSize) * 100 : null;
  const netPnl = pnl - fees;

  // ---- Insert into trading_journal ----
  const { data: journalData, error: journalError } = await sb.from('trading_journal').insert([{
    user_id: currentUser.id,
    pair,
    entry_price: entry,
    exit_price: takeProfit,
    quantity,
    side: isLong ? 'BUY' : 'SELL',
    pnl,
    net_pnl: netPnl,
    fees,
    type: mode === 'Paper Trading' ? 'paper' : 'real',
    broker: 'Manual',
    commission: fees,
    entry_time: new Date(date).toISOString(),
    exit_time: new Date().toISOString(),
    notes,
    
    // Phase 4: risk & reward
    stop_loss: stopLoss,
    take_profit: takeProfit,
    initial_risk: initialRisk,
    risk_pct: riskPct,
    r_multiple: rMultiple,

    // Phase 4: psychology
    emotion_before: emotionBefore,
    emotion_during: emotionDuring,
    emotion_after: emotionAfter,
    confidence_score: confidenceScore,
    discipline_score: disciplineScore,

    // Phase 4: strategy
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

  // ---- Link confluence tags to the newly created trade (if any) ----
  if (confluenceTags.length > 0 && journalData && journalData[0]) {
    const tradeId = journalData[0].id;
    
    // Fetch tag IDs for the selected tags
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

  // ---- Reset form ----
  document.getElementById('tradeEntry').value = '';
  document.getElementById('tradeStop').value = '';
  document.getElementById('tradeTarget').value = '';
  document.getElementById('tradeQuantity').value = '1';
  document.getElementById('tradeFees').value = '0';
  document.getElementById('tradeNotes').value = '';
  document.getElementById('tradeStrategy').value = '';
  document.getElementById('tradeSetup').value = '';
  document.getElementById('tradeTimeframe').value = '';
  document.getElementById('tradeMarketSession').value = '';
  document.getElementById('tradeEntryReason').value = '';
  document.getElementById('tradeConfidence').value = '5';
  document.getElementById('tradeDiscipline').value = '5';
  document.querySelectorAll('.entry-rule').forEach(cb => cb.checked = false);
  document.querySelectorAll('.confluence-tag').forEach(cb => cb.checked = false);

  await loadJournal();
  alert(`Trade logged! P&L: ${formatMoney(pnl)}, Net P&L: ${formatMoney(netPnl)}, R-Multiple: ${rMultiple.toFixed(2)}`);
});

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
}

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

  // --- analytics, computed from displayed (filtered) trades ---
  const total = displayed.length;
  const wins = displayed.filter(t => (parseFloat(t.pnl) || 0) > 0);
  const losses = displayed.filter(t => (parseFloat(t.pnl) || 0) < 0);
  const totalPnL = displayed.reduce((sum, t) => sum + (parseFloat(t.pnl) || 0), 0);
  const avgWin = wins.length ? wins.reduce((s, t) => s + parseFloat(t.pnl), 0) / wins.length : 0;
  const avgLoss = losses.length ? losses.reduce((s, t) => s + parseFloat(t.pnl), 0) / losses.length : 0;
  const winRate = total > 0 ? ((wins.length / total) * 100).toFixed(1) : 0;
  const profitFactor = avgLoss !== 0 ? (avgWin / Math.abs(avgLoss)).toFixed(2) : '—';

  document.getElementById('anTotal').textContent = total;
  document.getElementById('anWinRate').textContent = winRate + '%';
  document.getElementById('anWinLoss').textContent = `${wins.length} / ${losses.length}`;
  document.getElementById('anTotalPnL').textContent = formatMoney(totalPnL);
  document.getElementById('anAvgWin').textContent = formatMoney(avgWin);
  document.getElementById('anAvgLoss').textContent = formatMoney(avgLoss);
  document.getElementById('anProfitFactor').textContent = profitFactor;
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
      appSettings = Object.assign(appSettings, JSON.parse(saved));
    } catch (e) {
      console.error('Failed to parse saved settings:', e);
    }
  }
  document.getElementById('riskPercent').value = appSettings.riskPercent;
  document.getElementById('stopDistance').value = appSettings.stopDistance;
  document.getElementById('settingsRiskPercent').value = appSettings.riskPercent;
  document.getElementById('settingsStopDistance').value = appSettings.stopDistance;
  document.getElementById('settingsStartingCapital').value = appSettings.startingCapital;
  updatePositionSize();
}

function saveSettings() {
  if (!currentUser) return;
  appSettings.riskPercent = parseFloat(document.getElementById('settingsRiskPercent').value) || 2;
  appSettings.stopDistance = parseFloat(document.getElementById('settingsStopDistance').value) || 50;
  appSettings.startingCapital = parseFloat(document.getElementById('settingsStartingCapital').value) || 10000;

  localStorage.setItem('wardstone_settings_' + currentUser.id, JSON.stringify(appSettings));

  document.getElementById('riskPercent').value = appSettings.riskPercent;
  document.getElementById('stopDistance').value = appSettings.stopDistance;
  updatePositionSize();
  renderStats();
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
async function ptExecute() {
  if (!currentUser) { ptShowStatus('You must be signed in to execute a trade.', 'error'); return; }
  if (!selectedInstrument) { ptShowStatus('Select an instrument first.', 'error'); return; }

  const entry = parseFloat(document.getElementById('execEntryPrice').value);
  const sl = parseFloat(document.getElementById('execStopLoss').value);
  const tp = parseFloat(document.getElementById('execTakeProfit').value);
  const qty = parseFloat(document.getElementById('execQuantity').value);
  const notes = document.getElementById('execNotes').value;

  if (!isFinite(entry) || !isFinite(sl) || !isFinite(tp) || !isFinite(qty)) {
    ptShowStatus('Fill in Entry, Stop Loss, Take Profit, and Quantity.', 'error');
    return;
  }
  if (qty <= 0) { ptShowStatus('Quantity must be greater than zero.', 'error'); return; }

  const btn = document.getElementById('executeBtn');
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
    });

    document.getElementById('execEntryPrice').value = '';
    document.getElementById('execStopLoss').value = '';
    document.getElementById('execTakeProfit').value = '';
    document.getElementById('execNotes').value = '';
    ptUpdateCalc();

    ptShowStatus('Trade executed — position ' + position.id.slice(0, 8) + ' is now open.', 'success');
    await ptRenderOpenPositions();
  } catch (err) {
    console.error('[EXECUTE] Failed:', err);
    ptShowStatus('Error: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}
window.ptExecute = ptExecute;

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
