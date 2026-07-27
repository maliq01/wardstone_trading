// ============================================
// WARDSTONE TRADING — market-data.js
//
// Market data abstraction layer. Every asset class gets its own "provider"
// object with the same shape, so the rest of the app never talks to
// Binance (or anything else) directly — it only talks to marketDataService.
//
//   provider.hasDOM        -> does this provider give order book depth?
//   provider.fetchCandles(symbol, interval) -> Promise<candle[]> | null
//   provider.fetchTicker(symbol)            -> Promise<ticker>  | null
//   provider.connect(symbol, interval, handlers) -> disconnect() | null
//
// connect() returns a disconnect function for a live provider, or null if
// there's no live connection available for that instrument (forex/metals
// right now). The app checks for null and shows an honest "unavailable"
// state instead of faking data.
//
// TO ADD A NEW PROVIDER LATER (e.g. real forex/metals data — Twelve Data,
// OANDA, or a broker feed): write a new object matching this same shape
// and register it in PROVIDERS below. Nothing else in the app has to
// change — the Markets page already reads everything through
// marketDataService.
// ============================================

// ---- Instrument registry — add new instruments here as the app grows ----
const INSTRUMENTS = [
  { symbol: 'BTCUSDT', label: 'BTC/USD', class: 'crypto' },
  { symbol: 'ETHUSDT', label: 'ETH/USD', class: 'crypto' },
  { symbol: 'SOLUSDT', label: 'SOL/USD', class: 'crypto' },
  { symbol: 'XRPUSDT', label: 'XRP/USD', class: 'crypto' },

  { symbol: 'EURUSD', label: 'EUR/USD', class: 'forex' },
  { symbol: 'GBPUSD', label: 'GBP/USD', class: 'forex' },
  { symbol: 'USDJPY', label: 'USD/JPY', class: 'forex' },
  { symbol: 'AUDUSD', label: 'AUD/USD', class: 'forex' },

  { symbol: 'XAUUSD', label: 'XAU/USD (Gold)', class: 'metals' },
  { symbol: 'XAGUSD', label: 'XAG/USD (Silver)', class: 'metals' },
];

// ---- CRYPTO PROVIDER — Binance, fully live (candles + DOM + ticker) ----
const cryptoProvider = {
  id: 'crypto',
  hasDOM: true,

  async fetchCandles(symbol, interval) {
    const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=100`);
    if (!res.ok) throw new Error('Binance klines request failed (' + res.status + ')');
    const raw = await res.json();
    return raw.map(c => ({
      time: c[0] / 1000,
      open: parseFloat(c[1]),
      high: parseFloat(c[2]),
      low: parseFloat(c[3]),
      close: parseFloat(c[4]),
    }));
  },

  async fetchTicker(symbol) {
    const res = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`);
    if (!res.ok) throw new Error('Binance ticker request failed (' + res.status + ')');
    const d = await res.json();
    return {
      price: parseFloat(d.lastPrice),
      changePct: parseFloat(d.priceChangePercent),
      high: parseFloat(d.highPrice),
      low: parseFloat(d.lowPrice),
      volume: parseFloat(d.volume),
      bid: parseFloat(d.bidPrice),
      ask: parseFloat(d.askPrice),
    };
  },

  // handlers: { onOpen(), onClose(), onCandle(candle), onDepth(bids, asks) }
  connect(symbol, interval, handlers) {
    let ws = null;
    let reconnectAttempts = 0;
    let stopped = false;

    function open() {
      const sym = symbol.toLowerCase();
      ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${sym}@depth20@100ms/${sym}@kline_${interval}`);

      ws.onopen = () => {
        reconnectAttempts = 0;
        if (handlers.onOpen) handlers.onOpen();
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (!msg.data) return;

        if (msg.stream.endsWith('@depth20@100ms') && handlers.onDepth) {
          handlers.onDepth(msg.data.bids, msg.data.asks);
        }
        if (msg.stream.includes('@kline_') && handlers.onCandle) {
          const k = msg.data.k;
          handlers.onCandle({
            time: k.t / 1000,
            open: parseFloat(k.o),
            high: parseFloat(k.h),
            low: parseFloat(k.l),
            close: parseFloat(k.c),
          });
        }
      };

      ws.onerror = () => { if (handlers.onClose) handlers.onClose(); };

      ws.onclose = () => {
        if (handlers.onClose) handlers.onClose();
        if (stopped) return;
        reconnectAttempts++;
        setTimeout(open, Math.min(2000 * reconnectAttempts, 10000));
      };
    }

    open();

    return function disconnect() {
      stopped = true;
      if (ws) ws.close();
    };
  },
};

// ---- FOREX PROVIDER — not connected yet ----
// A real feed can be dropped in here later (e.g. Twelve Data — already used
// for MarketPulse Pro — or a broker's own market data API). Keeping the
// same method shapes as cryptoProvider means nothing else in the app has
// to change once this goes live.
const forexProvider = {
  id: 'forex',
  hasDOM: false,
  async fetchCandles() { return null; },
  async fetchTicker() { return null; },
  connect() { return null; }, // no live connection available yet
};

// ---- METALS PROVIDER — not connected yet ----
const metalsProvider = {
  id: 'metals',
  hasDOM: false,
  async fetchCandles() { return null; },
  async fetchTicker() { return null; },
  connect() { return null; },
};

const PROVIDERS = {
  crypto: cryptoProvider,
  forex: forexProvider,
  metals: metalsProvider,
};

const marketDataService = {
  getInstruments() { return INSTRUMENTS; },
  getInstrument(symbol) { return INSTRUMENTS.find(i => i.symbol === symbol); },
  getProvider(instrument) { return PROVIDERS[instrument.class]; },
  // An instrument counts as "available" if its provider can actually
  // connect live. Stub providers always return null from connect(), so
  // this stays accurate automatically as real providers get added.
  isAvailable(instrument) {
    const provider = PROVIDERS[instrument.class];
    return !!provider && provider.id === 'crypto';
  },
};

window.marketDataService = marketDataService;
window.INSTRUMENTS = INSTRUMENTS;
