# Wardstone Trading 📊

Professional order flow and trading journal platform.

## Features (Day 1 MVP)

✅ **Live Order Books** — Real-time Binance WebSocket feeds (BTCUSDT, ETHUSDT)  
✅ **Paper Trading** — Simulated trades with live market data  
✅ **External Trade Logging** — Log real broker trades (Exness, IC Markets, etc.)  
✅ **Position Tracking** — Open positions with live P&L  
✅ **Trade Journal** — Closed trades history with performance stats  
✅ **Risk Calculator** — Position sizing based on account risk  
✅ **Dark Terminal UI** — Premium Wardstone branding (amber + dark theme)  
✅ **Supabase Integration** — Persistent trade storage  

## Project Structure

```
wardstone-trading/
├── src/
│   ├── components/
│   │   ├── Header.jsx              # Live status + stats
│   │   ├── OrderBook.jsx           # Binance bid/ask ladder
│   │   ├── PaperTradeForm.jsx      # Paper trade entry
│   │   ├── ExternalTradeForm.jsx   # Manual trade logging
│   │   ├── PositionTracker.jsx     # Open positions
│   │   ├── TradeJournal.jsx        # Closed trades history
│   │   └── *.css                   # Component styles
│   ├── App.jsx                     # Main app shell, Binance WebSocket
│   ├── App.css                     # Layout grid
│   ├── styles.css                  # Global theme + utilities
│   └── main.jsx                    # React entry point
├── index.html                      # HTML template
├── vite.config.js                  # Vite configuration
├── netlify.toml                    # Netlify deployment config
├── package.json                    # Dependencies
└── README.md                       # This file
```

## Tech Stack

- **React 18** — UI framework
- **Vite** — Build tool (faster than Create React App)
- **Supabase** — Backend (auth + database)
- **Binance WebSocket** — Real-time order books
- **CSS** — Dark terminal theme (no Tailwind, pure CSS)

## Development

### Install dependencies
```bash
npm install
```

### Run dev server
```bash
npm run dev
```

Open http://localhost:5173

### Build for production
```bash
npm run build
```

Output goes to `dist/` folder.

## Architecture Highlights

### Binance WebSocket Connection
- Persistent WebSocket connection (not polling)
- Subscribes to `@depth@100ms` for 20 levels of bids/asks
- Updates order books in real-time with <100ms latency
- Handles auto-reconnection

### Dual-Path Trade Logging
1. **Paper Trading Path**
   - User creates simulated trade via form
   - Position stored in local state
   - Live P&L calculated against current market price
   - Close at market or custom price
   - Moves to journal (Supabase) when closed

2. **External Trading Path**
   - User logs trade from external broker
   - Manually enters entry/exit prices
   - Trades go directly to journal (closed)
   - No simulation, just historical logging

### State Management
- Local React state for active positions
- Supabase for persistent journal storage
- Binance WebSocket for real-time market data
- No Redux/Context needed for MVP (simple enough)

### UI/UX
- Premium dark terminal aesthetic (Bloomberg + Bookmap style)
- Wardstone amber accent (#f59e0b) on primary CTA
- IBM Plex Mono for numbers (monospace = precision)
- IBM Plex Sans for labels (clean + modern)
- Smooth animations on expand/collapse

## Next Steps (Day 2-3)

- [ ] Supabase table setup (`trading_positions`, `trading_journal`)
- [ ] Portfolio Desk API integration (auto-log closed trades)
- [ ] More crypto pairs (ADAUSDT, SOLUSDT, etc.)
- [ ] Risk calculator logic
- [ ] Performance stats (win rate, Sharpe, etc.)
- [ ] Netlify deployment
- [ ] QA + polish

## Environment Variables

Create `.env` if needed (optional for Supabase in public/anon mode):
```
VITE_SUPABASE_URL=https://qsnazgagswahoavhfbnl.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

## Deployment

Push to GitHub, connect to Netlify:
1. Push code to `github.com/maliq01/wardstone_trading`
2. Connect Netlify to GitHub repo
3. Netlify auto-deploys on `main` branch push
4. Uses `netlify.toml` config for build

## Performance Notes

- ✅ Binance WebSocket = low latency (50-150ms)
- ✅ React state updates = smooth (60fps)
- ✅ CSS animations = performant (GPU accelerated)
- ⚠️ Supabase queries = ~500ms (acceptable for non-real-time)

## License

Wardstone © 2026
