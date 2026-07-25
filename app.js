// ============================================
// WARDSTONE TRADING - app.js
// Plain JavaScript. Read top to bottom.
// ============================================

// ---- 1. SUPABASE SETUP ----
const SUPABASE_URL = 'https://qsnazgagswahoavhfbnl.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFzbmF6Z2Fnc3dhaG9hdmhmYm5sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MzI4MzIsImV4cCI6MjA5OTAwODgzMn0.tXJrfDwBvOrU2e5QIjaKdSF9xW0ejoWYuminBcwFvLQ';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ---- 1b. AUTH: same Supabase project + auth system as Portfolio Desk, so a
// person's Portfolio Desk account works here too. Mirrors Portfolio Desk's
// own auth.js functions (signUp, signInWithPassword, signInWithOtp,
// signInWithOAuth, resetPasswordForEmail, signOut) so the two apps behave
// identically from the user's point of view. ----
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
  // onAuthStateChange handles the rest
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

// Requires the Google provider to be enabled in Supabase (Authentication ->
// Providers), same as Portfolio Desk.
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

// Drives the whole app: nothing loads until a session is confirmed.
sb.auth.onAuthStateChange(async (event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    showAuthGate();
    showResetPanel();
    return;
  }
  if (event === 'SIGNED_IN' && session) {
    currentUser = session.user;
    hideAuthGate();
    await loadJournal();
    return;
  }
  if (event === 'SIGNED_OUT') {
    currentUser = null;
    showAuthGate();
    showLoginPanel();
  }
});

// Check for an existing session on page load (so a returning user isn't
// shown the login screen unnecessarily).
(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (session) {
    currentUser = session.user;
    hideAuthGate();
    await loadJournal();
  } else {
    showAuthGate();
  }
})();

// ---- 2. APP STATE (plain variables, no framework) ----
let journal = [];            // all trades loaded from Supabase
let journalFilter = 'all';   // 'all' | 'paper' | 'real'
let selectedDirection = 'Long';

// ---- 3. CLOCK ----
function updateClock() {
  const el = document.getElementById('currentTime');
  el.textContent = new Date().toLocaleTimeString('en-US', { hour12: false });
}
setInterval(updateClock, 1000);
updateClock();

// ---- 4. TABS ----
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
  });
});

// ---- 5. DIRECTION TOGGLE (Long/Short buttons) ----
document.querySelectorAll('.btn-direction').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.btn-direction').forEach(b => b.classList.remove('active', 'buy', 'sell'));
    selectedDirection = btn.dataset.direction;
    if (selectedDirection === 'Long') {
      btn.classList.add('active', 'buy');
    } else {
      btn.classList.add('active', 'sell');
    }
    document.getElementById('tradeDirection').value = selectedDirection;
  });
});

// Default the date field to today
document.getElementById('tradeDate').value = new Date().toISOString().split('T')[0];

// ---- 6. LIVE MARKET DATA: symbol toggle, DOM ladder, candlestick chart ----
const SYMBOLS = ['BTCUSDT', 'ETHUSDT'];
let selectedSymbol = 'BTCUSDT';
let ws = null;
let reconnectAttempts = 0;
let latestBids = [];
let latestAsks = [];

// Symbol toggle buttons
document.querySelectorAll('.btn-symbol').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.symbol === selectedSymbol) return;
    document.querySelectorAll('.btn-symbol').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedSymbol = btn.dataset.symbol;
    document.getElementById('chartSymbolLabel').textContent = selectedSymbol;
    document.getElementById('tradePair').value = selectedSymbol;
    loadCandles(selectedSymbol).then(connectBinance);
  });
});

function connectBinance() {
  if (ws) ws.close();

  const sym = selectedSymbol.toLowerCase();
  // Combined stream: order book depth + 1-minute candles, both for the selected symbol
  ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${sym}@depth20@100ms/${sym}@kline_1m`);

  ws.onopen = () => {
    reconnectAttempts = 0;
    setConnectionStatus(true);
  };

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (!msg.data) return;

    if (msg.stream.endsWith('@depth20@100ms')) {
      latestBids = msg.data.bids;
      latestAsks = msg.data.asks;
      renderDOM(latestBids, latestAsks);
    }

    if (msg.stream.endsWith('@kline_1m')) {
      const k = msg.data.k;
      candleSeries.update({
        time: k.t / 1000,
        open: parseFloat(k.o),
        high: parseFloat(k.h),
        low: parseFloat(k.l),
        close: parseFloat(k.c),
      });
      document.getElementById('chartPrice').textContent = '$' + parseFloat(k.c).toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
  };

  ws.onerror = () => setConnectionStatus(false);

  ws.onclose = () => {
    setConnectionStatus(false);
    reconnectAttempts++;
    const delay = Math.min(2000 * reconnectAttempts, 10000);
    setTimeout(connectBinance, delay);
  };
}

function setConnectionStatus(connected) {
  const pill = document.getElementById('statusPill');
  if (connected) {
    pill.textContent = '● LIVE';
    pill.classList.add('connected');
    pill.classList.remove('disconnected');
  } else {
    pill.textContent = '● OFFLINE';
    pill.classList.add('disconnected');
    pill.classList.remove('connected');
  }
}

// Renders the DOM ladder with visual size bars (easier to read than raw numbers)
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

// ---- 6b. CANDLESTICK CHART (lightweight-charts, same style TradingView/Bybit use) ----
let priceChart = null;
let candleSeries = null;

function createChart() {
  const container = document.getElementById('priceChart');

  priceChart = LightweightCharts.createChart(container, {
    width: container.clientWidth,
    height: 220,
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

  window.addEventListener('resize', () => {
    priceChart.applyOptions({ width: container.clientWidth });
  });
}

// Loads the last 100 one-minute candles from Binance's REST API so the chart
// isn't empty when you first load or switch symbols.
async function loadCandles(symbol) {
  const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=1m&limit=100`);
  const raw = await res.json();
  const candles = raw.map(c => ({
    time: c[0] / 1000,
    open: parseFloat(c[1]),
    high: parseFloat(c[2]),
    low: parseFloat(c[3]),
    close: parseFloat(c[4]),
  }));
  candleSeries.setData(candles);
}

createChart();
loadCandles(selectedSymbol).then(connectBinance);

// ---- 7. POSITION SIZE CALCULATOR ----
function updatePositionSize() {
  const capital = parseFloat(document.getElementById('currentCapital').textContent.replace(/[$,]/g, '')) || 10000;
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

// ---- 8. LOG TRADE FORM SUBMIT ----
document.getElementById('tradeForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const pair = document.getElementById('tradePair').value.toUpperCase().trim();
  const direction = document.getElementById('tradeDirection').value; // Long/Short
  const mode = document.getElementById('tradeMode').value;           // Paper Trading/Real Trading
  const entry = parseFloat(document.getElementById('tradeEntry').value);
  const stop = parseFloat(document.getElementById('tradeStop').value);
  const target = parseFloat(document.getElementById('tradeTarget').value);
  const date = document.getElementById('tradeDate').value;
  const notes = document.getElementById('tradeNotes').value;
  const emotionalState = document.getElementById('tradeEmotional').value;
  const entryRules = Array.from(document.querySelectorAll('.entry-rule:checked')).map(cb => cb.value);

  if (!pair || isNaN(entry) || isNaN(stop) || isNaN(target)) {
    alert('Please fill in Pair, Entry, Stop, and Target.');
    return;
  }

  if (!currentUser) {
    alert('You must be signed in to log a trade.');
    return;
  }

  // For now we log the trade as CLOSED at target (planned outcome).
  // You can change this later to log as OPEN and close separately if you want.
  const pnl = direction === 'Long' ? (target - entry) : (entry - target);

  const { error } = await sb.from('trading_journal').insert([{
    user_id: currentUser.id,
    pair,
    entry_price: entry,
    exit_price: target,
    quantity: 1,
    side: direction === 'Long' ? 'BUY' : 'SELL',
    pnl,
    type: mode === 'Paper Trading' ? 'paper' : 'real',
    broker: mode === 'Paper Trading' ? 'Paper' : 'Manual',
    commission: 0,
    entry_time: new Date(date).toISOString(),
    exit_time: new Date().toISOString(),
    notes,
    emotional_state: emotionalState,
    entry_rules: entryRules,
  }]);

  if (error) {
    alert('Error saving trade: ' + error.message);
    return;
  }

  // Reset form fields (keep date/pair/mode as-is for fast re-entry)
  document.getElementById('tradeEntry').value = '';
  document.getElementById('tradeStop').value = '';
  document.getElementById('tradeTarget').value = '';
  document.getElementById('tradeNotes').value = '';
  document.querySelectorAll('.entry-rule').forEach(cb => cb.checked = false);

  await loadJournal();
  alert('Trade logged!');
});

// ---- 9. LOAD JOURNAL FROM SUPABASE ----
async function loadJournal() {
  const { data, error } = await sb
    .from('trading_journal')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to load journal:', error);
    return;
  }

  journal = data || [];
  renderStats();
  renderJournalTable();
}

// ---- 10. STATS (header + right panel) ----
function renderStats() {
  const total = journal.length;
  const wins = journal.filter(t => t.pnl > 0).length;
  const losses = journal.filter(t => t.pnl < 0).length;
  const totalPnL = journal.reduce((sum, t) => sum + (parseFloat(t.pnl) || 0), 0);
  const winRate = total > 0 ? ((wins / total) * 100).toFixed(1) : 0;

  document.getElementById('totalPnL').textContent = formatMoney(totalPnL);
  document.getElementById('totalPnL').style.color = totalPnL >= 0 ? 'var(--green)' : 'var(--red)';
  document.getElementById('winLoss').textContent = `${wins}/${losses}`;
  document.getElementById('tradeCount').textContent = total;
  document.getElementById('journalCount').textContent = total;

  document.getElementById('statTotal').textContent = total;
  document.getElementById('statWinLoss').textContent = `${wins} / ${losses}`;
  document.getElementById('statWinRate').textContent = winRate + '%';

  document.getElementById('capPnL').textContent = formatMoney(totalPnL);
  document.getElementById('capPnL').style.color = totalPnL >= 0 ? 'var(--green)' : 'var(--red)';

  const startingCapital = 10000;
  document.getElementById('currentCapital').textContent = formatMoney(startingCapital + totalPnL);
}

function formatMoney(n) {
  const sign = n < 0 ? '-' : '';
  return sign + '$' + Math.abs(n).toFixed(2);
}

// ---- 11. JOURNAL TABLE ----
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    journalFilter = btn.dataset.filter;
    renderJournalTable();
  });
});

function renderJournalTable() {
  const rows = journalFilter === 'all' ? journal : journal.filter(t => t.type === journalFilter);
  const body = document.getElementById('journalBody');

  if (rows.length === 0) {
    body.innerHTML = '<tr><td colspan="7" style="padding: 40px; text-align: center; color: var(--text-dim);">No trades yet</td></tr>';
    return;
  }

  body.innerHTML = rows.map(t => {
    const pnl = parseFloat(t.pnl) || 0;
    const pnlClass = pnl >= 0 ? 'pnl-pos' : 'pnl-neg';
    const date = new Date(t.entry_time).toLocaleDateString();
    return `
      <tr>
        <td>${date}</td>
        <td>${t.pair}</td>
        <td>${t.side === 'BUY' ? 'Long' : 'Short'}</td>
        <td>${parseFloat(t.entry_price).toFixed(4)}</td>
        <td>${parseFloat(t.exit_price).toFixed(4)}</td>
        <td class="${pnlClass}">${formatMoney(pnl)}</td>
        <td><span class="pill ${t.type}">${t.type}</span></td>
      </tr>
    `;
  }).join('');
}

// ---- 12. Journal loading is now triggered by the auth flow above (see
// section 1b) once a session is confirmed — not on page load directly. ----
