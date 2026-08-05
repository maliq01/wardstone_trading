// ============================================
// WARDSTONE TRADING — trading-engine.js
//
// Core paper trading engine. Depends on globals defined in app.js
// (sb, currentUser) and market-data.js (marketDataService), so this
// script must load AFTER market-data.js and BEFORE app.js.
//
// Responsibilities:
// • Execute paper trades -> create OPEN positions in Supabase
// • Monitor live prices for every open position
// • Auto-detect Stop Loss / Take Profit hits and close automatically
// • Manual close + edit SL/TP
// • Archive closed positions into trading_journal
// ============================================

const tradingEngine = {
  // symbol -> { positionIds: [...], disconnect: fn|null }
  priceSubscriptions: {},
  // symbol -> setInterval handle, for providers without a live connect()
  pollHandles: new Map(),

  // ---- EXECUTE PAPER TRADE ----
  // Also carries the journaling context (strategy, confluence, emotions,
  // etc.) captured on the Execute Trade form, so it travels with the
  // position and comes back out automatically in archiveToJournal() when
  // the trade closes — no separate manual log-entry step needed.
  async executePaperTrade({
    symbol, label, side, entryPrice, quantity, stopLoss, takeProfit, notes,
    strategy, setup, timeframe, marketSession, entryReason, confluenceTags,
    emotionBefore, emotionDuring, emotionAfter, confidenceScore, disciplineScore,
  }) {
    if (!currentUser) throw new Error('Must be signed in to execute a trade');
    if (!symbol || !side || !isFinite(entryPrice) || !isFinite(quantity) || quantity <= 0) {
      throw new Error('Missing or invalid trade details');
    }
    if (!isFinite(stopLoss) || !isFinite(takeProfit)) {
      throw new Error('Stop Loss and Take Profit are required');
    }

    const isLong = side === 'BUY';
    if (isLong) {
      if (stopLoss >= entryPrice) throw new Error('Stop Loss must be below Entry for a LONG trade');
      if (takeProfit <= entryPrice) throw new Error('Take Profit must be above Entry for a LONG trade');
    } else {
      if (stopLoss <= entryPrice) throw new Error('Stop Loss must be above Entry for a SHORT trade');
      if (takeProfit >= entryPrice) throw new Error('Take Profit must be below Entry for a SHORT trade');
    }

    const { data, error } = await sb.from('positions').insert([{
      user_id: currentUser.id,
      symbol,
      label,
      side,
      entry_price: entryPrice,
      quantity,
      stop_loss: stopLoss,
      take_profit: takeProfit,
      current_price: entryPrice,
      status: 'OPEN',
      mode: 'paper',
      notes: notes || '',

      // Journaling context — read back out in archiveToJournal() on close
      strategy: strategy || null,
      setup: setup || null,
      timeframe: timeframe || null,
      market_session: marketSession || null,
      entry_reason: entryReason || null,
      confluence_tags: confluenceTags && confluenceTags.length ? confluenceTags : null,
      emotion_before: emotionBefore || null,
      emotion_during: emotionDuring || null,
      emotion_after: emotionAfter || null,
      confidence_score: isFinite(confidenceScore) ? confidenceScore : null,
      discipline_score: isFinite(disciplineScore) ? disciplineScore : null,
    }]).select();

    if (error) throw new Error('Failed to create position: ' + error.message);

    const position = data[0];
    console.log('[TRADING ENGINE] Executed position', position.id, symbol, side);
    await this.startMonitoring(symbol, position.id);
    return position;
  },

  // ---- START MONITORING A SYMBOL FOR A POSITION ----
  async startMonitoring(symbol, positionId) {
    const instrument = marketDataService.getInstrument(symbol);
    if (!instrument) { console.error('[TRADING ENGINE] Unknown symbol', symbol); return; }
    const provider = marketDataService.getProvider(instrument);
    if (!provider) { console.error('[TRADING ENGINE] No provider for', symbol); return; }

    if (!this.priceSubscriptions[symbol]) {
      this.priceSubscriptions[symbol] = { positionIds: [], disconnect: null };

      if (provider.id === 'crypto') {
        const disconnect = provider.connect(symbol, '1m', {
          onCandle: (candle) => this.updatePositionsForSymbol(symbol, candle.close),
          onDepth: () => {},
          onOpen: () => console.log('[TRADING ENGINE] Monitoring live:', symbol),
          onClose: () => console.log('[TRADING ENGINE] Monitor connection closed:', symbol),
        });
        this.priceSubscriptions[symbol].disconnect = disconnect;
      } else {
        // No live feed yet for this asset class — poll fetchTicker() instead.
        // Once a real forex/metals provider is connected in market-data.js,
        // this branch keeps working with zero changes needed here.
        this.startPolling(symbol);
      }
    }

    const sub = this.priceSubscriptions[symbol];
    if (!sub.positionIds.includes(positionId)) sub.positionIds.push(positionId);
  },

  startPolling(symbol) {
    if (this.pollHandles.has(symbol)) return;
    const handle = setInterval(async () => {
      const instrument = marketDataService.getInstrument(symbol);
      if (!instrument) { clearInterval(handle); this.pollHandles.delete(symbol); return; }
      const provider = marketDataService.getProvider(instrument);
      try {
        const ticker = await provider.fetchTicker(symbol);
        if (ticker && isFinite(ticker.price)) this.updatePositionsForSymbol(symbol, ticker.price);
      } catch (err) {
        console.error('[TRADING ENGINE] Poll failed for', symbol, err);
      }
    }, 5000);
    this.pollHandles.set(symbol, handle);
  },

  // ---- ON EVERY PRICE TICK: update every open position for that symbol ----
  async updatePositionsForSymbol(symbol, currentPrice) {
    const sub = this.priceSubscriptions[symbol];
    if (!sub || sub.positionIds.length === 0) return;

    const { data: openPositions, error } = await sb
      .from('positions')
      .select('*')
      .eq('status', 'OPEN')
      .eq('symbol', symbol)
      .in('id', sub.positionIds);

    if (error || !openPositions) return;

    // Positions that no longer exist as OPEN (closed elsewhere) should stop
    // being tracked so we don't keep querying for them forever.
    const stillOpenIds = new Set(openPositions.map(p => p.id));
    sub.positionIds = sub.positionIds.filter(id => stillOpenIds.has(id));

    for (const position of openPositions) {
      await this.checkAndUpdatePosition(position, currentPrice);
    }

    // Fan out to the UI so open position cards refresh live.
    if (typeof window.onPositionsUpdated === 'function') window.onPositionsUpdated();
  },

  // ---- CHECK SL/TP FOR ONE POSITION, UPDATE OR AUTO-CLOSE ----
  async checkAndUpdatePosition(position, currentPrice) {
    const { id, side, entry_price, stop_loss, take_profit, quantity } = position;
    const isLong = side === 'BUY';

    const unrealizedPnl = isLong
      ? (currentPrice - entry_price) * quantity
      : (entry_price - currentPrice) * quantity;
    const unrealizedPnlPct = entry_price ? (unrealizedPnl / (entry_price * quantity)) * 100 : 0;

    let closeReason = null;
    let closePrice = null;

    if (isLong) {
      if (currentPrice <= stop_loss) { closeReason = 'CLOSED_SL'; closePrice = stop_loss; }
      else if (currentPrice >= take_profit) { closeReason = 'CLOSED_TP'; closePrice = take_profit; }
    } else {
      if (currentPrice >= stop_loss) { closeReason = 'CLOSED_SL'; closePrice = stop_loss; }
      else if (currentPrice <= take_profit) { closeReason = 'CLOSED_TP'; closePrice = take_profit; }
    }

    const update = {
      current_price: currentPrice,
      unrealized_pnl: unrealizedPnl,
      unrealized_pnl_pct: unrealizedPnlPct,
    };

    if (closeReason) {
      const realizedPnl = isLong
        ? (closePrice - entry_price) * quantity
        : (entry_price - closePrice) * quantity;
      const initialRisk = Math.abs(entry_price - stop_loss) * quantity;
      const rMultiple = initialRisk > 0 ? realizedPnl / initialRisk : 0;

      Object.assign(update, {
        status: closeReason,
        close_price: closePrice,
        close_time: new Date().toISOString(),
        realized_pnl: realizedPnl,
        realized_pnl_pct: (realizedPnl / (entry_price * quantity)) * 100,
        r_multiple: rMultiple,
      });

      console.log(`[TRADING ENGINE] Position ${id} auto-closed (${closeReason}) at ${closePrice}, P&L ${realizedPnl.toFixed(2)}`);
    }

    const { error } = await sb.from('positions').update(update).eq('id', id);
    if (error) { console.error('[TRADING ENGINE] Failed to update position', id, error); return; }

    if (closeReason) {
      await this.archiveToJournal({ ...position, ...update });
    }
  },

  // ---- ARCHIVE A CLOSED POSITION TO trading_journal ----
  async archiveToJournal(closedPosition) {
    if (!currentUser) return;
    const initialRisk = Math.abs(closedPosition.entry_price - closedPosition.stop_loss) * closedPosition.quantity;
    const { data: journalData, error } = await sb.from('trading_journal').insert([{
      user_id: currentUser.id,
      position_id: closedPosition.id,
      pair: closedPosition.label,
      entry_price: closedPosition.entry_price,
      exit_price: closedPosition.close_price,
      quantity: closedPosition.quantity,
      side: closedPosition.side,
      pnl: closedPosition.realized_pnl,
      type: closedPosition.mode,
      broker: closedPosition.mode === 'paper' ? 'Paper' : 'Manual',
      commission: 0,
      entry_time: closedPosition.entry_time,
      exit_time: closedPosition.close_time,
      notes: closedPosition.notes || '',
      // Legacy column some earlier journal entries used — kept populated
      // in case it's constrained NOT NULL, now with a real value instead
      // of the previous hardcoded 'Monitored' placeholder.
      emotional_state: closedPosition.emotion_during || 'Neutral',

      // Phase 5 dependency: without these, auto-executed trades can't
      // contribute to Average R, Avg Risk/Trade, or Risk:Reward metrics.
      stop_loss: closedPosition.stop_loss,
      take_profit: closedPosition.take_profit,
      initial_risk: initialRisk,
      r_multiple: closedPosition.r_multiple,
      net_pnl: closedPosition.realized_pnl, // fees are 0 for auto-executed trades today
      fees: 0,

      // Journaling context captured on the Execute Trade form before this
      // position went live — carried through automatically so paper trades
      // never need a separate manual log-entry step after they close.
      strategy: closedPosition.strategy || null,
      setup: closedPosition.setup || null,
      timeframe: closedPosition.timeframe || null,
      market_session: closedPosition.market_session || null,
      entry_reason: closedPosition.entry_reason || null,
      emotion_before: closedPosition.emotion_before || null,
      emotion_during: closedPosition.emotion_during || null,
      emotion_after: closedPosition.emotion_after || null,
      confidence_score: closedPosition.confidence_score ?? null,
      discipline_score: closedPosition.discipline_score ?? null,
    }]).select();

    if (error) { console.error('[TRADING ENGINE] Failed to archive to journal:', error); return; }

    // ---- Link confluence tags to the new journal entry (if any) ----
    const confluenceTags = closedPosition.confluence_tags;
    if (confluenceTags && confluenceTags.length > 0 && journalData && journalData[0]) {
      const { data: tagRecords } = await sb
        .from('confluence_tags')
        .select('id')
        .in('tag_name', confluenceTags);

      if (tagRecords && tagRecords.length > 0) {
        const confluenceLinks = tagRecords.map(tag => ({
          trade_id: journalData[0].id,
          tag_id: tag.id,
        }));
        await sb.from('trade_confluences').insert(confluenceLinks);
      }
    }
  },

  // ---- MANUAL CLOSE (user clicks "Close Position") ----
  async closePositionManually(positionId, closePrice) {
    if (!currentUser) throw new Error('Must be signed in');
    const { data: position, error: fetchError } = await sb
      .from('positions').select('*').eq('id', positionId).single();
    if (fetchError || !position) throw new Error('Position not found');
    if (position.status !== 'OPEN') throw new Error('Position is already closed');

    const { side, entry_price, quantity, stop_loss } = position;
    const isLong = side === 'BUY';
    const realizedPnl = isLong
      ? (closePrice - entry_price) * quantity
      : (entry_price - closePrice) * quantity;
    const initialRisk = Math.abs(entry_price - stop_loss) * quantity;
    const rMultiple = initialRisk > 0 ? realizedPnl / initialRisk : 0;

    const update = {
      status: 'CLOSED_MANUAL',
      close_price: closePrice,
      close_time: new Date().toISOString(),
      realized_pnl: realizedPnl,
      realized_pnl_pct: (realizedPnl / (entry_price * quantity)) * 100,
      r_multiple: rMultiple,
    };

    const { error } = await sb.from('positions').update(update).eq('id', positionId);
    if (error) throw new Error('Failed to close position: ' + error.message);

    await this.archiveToJournal({ ...position, ...update });
    console.log('[TRADING ENGINE] Position manually closed:', positionId);
    return { positionId, realizedPnl, rMultiple };
  },

  // ---- EDIT SL/TP ON AN OPEN POSITION ----
  async editStopOrTP(positionId, newStopLoss, newTakeProfit) {
    if (!currentUser) throw new Error('Must be signed in');
    const { data: position, error: fetchError } = await sb
      .from('positions').select('*').eq('id', positionId).single();
    if (fetchError || !position) throw new Error('Position not found');
    if (position.status !== 'OPEN') throw new Error('Position is already closed');

    const sl = newStopLoss !== null && isFinite(newStopLoss) ? newStopLoss : position.stop_loss;
    const tp = newTakeProfit !== null && isFinite(newTakeProfit) ? newTakeProfit : position.take_profit;
    const isLong = position.side === 'BUY';

    if (isLong && (sl >= position.entry_price || tp <= position.entry_price)) {
      throw new Error('Invalid SL/TP for LONG: SL must be below Entry, TP above Entry');
    }
    if (!isLong && (sl <= position.entry_price || tp >= position.entry_price)) {
      throw new Error('Invalid SL/TP for SHORT: SL must be above Entry, TP below Entry');
    }

    const { error } = await sb.from('positions').update({ stop_loss: sl, take_profit: tp }).eq('id', positionId);
    if (error) throw new Error('Failed to update SL/TP: ' + error.message);
    console.log('[TRADING ENGINE] Updated SL/TP for', positionId);
    return { positionId, stopLoss: sl, takeProfit: tp };
  },

  // ---- LOAD ALL OPEN POSITIONS (called on startup + after execute) ----
  async loadOpenPositions() {
    if (!currentUser) return [];
    const { data, error } = await sb
      .from('positions')
      .select('*')
      .eq('user_id', currentUser.id)
      .eq('status', 'OPEN')
      .order('created_at', { ascending: false });

    if (error) { console.error('[TRADING ENGINE] Failed to load open positions:', error); return []; }

    for (const pos of data || []) {
      await this.startMonitoring(pos.symbol, pos.id);
    }
    return data || [];
  },
};

window.tradingEngine = tradingEngine;
