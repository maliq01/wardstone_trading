import React, { useState, useEffect } from 'react'
import { createClient } from '@supabase/supabase-js'
import Header from './components/Header'
import OrderBook from './components/OrderBook'
import PaperTradeForm from './components/PaperTradeForm'
import ExternalTradeForm from './components/ExternalTradeForm'
import PositionTracker from './components/PositionTracker'
import TradeJournal from './components/TradeJournal'
import './App.css'

const SUPABASE_URL = 'https://qsnazgagswahoavhfbnl.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFzbmF6Z2Fnc3dhaG9hdmhmYm5sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MzI4MzIsImV4cCI6MjA5OTAwODgzMn0.tXJrfDwBvOrU2e5QIjaKdSF9xW0ejoWYuminBcwFvLQ'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

function App() {
  const [tab, setTab] = useState(0) // 0=Overview, 1=Positions, 2=Journal
  const [isConnected, setIsConnected] = useState(false)
  const [orderBooks, setOrderBooks] = useState({ BTCUSDT: null, ETHUSDT: null })
  const [positions, setPositions] = useState([]) // open trades
  const [journal, setJournal] = useState([]) // closed trades
  const [stats, setStats] = useState({ total: 0, wins: 0, losses: 0, totalPnL: 0 })

  // Binance WebSocket connection
  useEffect(() => {
    const ws = new WebSocket('wss://stream.binance.com:9443/ws')
    
    ws.onopen = () => {
      setIsConnected(true)
      // Subscribe to depth streams for BTC and ETH
      ws.send(JSON.stringify({
        method: 'SUBSCRIBE',
        params: ['btcusdt@depth@100ms', 'ethusdt@depth@100ms'],
        id: 1,
      }))
    }

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      
      if (data.stream === 'btcusdt@depth@100ms') {
        setOrderBooks(prev => ({
          ...prev,
          BTCUSDT: {
            bids: data.data.bids.slice(0, 20),
            asks: data.data.asks.slice(0, 20),
            timestamp: data.data.E,
          }
        }))
      }
      
      if (data.stream === 'ethusdt@depth@100ms') {
        setOrderBooks(prev => ({
          ...prev,
          ETHUSDT: {
            bids: data.data.bids.slice(0, 20),
            asks: data.data.asks.slice(0, 20),
            timestamp: data.data.E,
          }
        }))
      }
    }

    ws.onerror = () => setIsConnected(false)
    ws.onclose = () => setIsConnected(false)

    return () => ws.close()
  }, [])

  // Load journal from Supabase on mount
  useEffect(() => {
    loadJournal()
  }, [])

  const loadJournal = async () => {
    const { data, error } = await supabase
      .from('trading_journal')
      .select('*')
      .order('created_at', { ascending: false })
    
    if (!error && data) {
      setJournal(data)
      calculateStats(data)
    }
  }

  const calculateStats = (trades) => {
    if (!trades.length) {
      setStats({ total: 0, wins: 0, losses: 0, totalPnL: 0 })
      return
    }

    const wins = trades.filter(t => t.pnl > 0).length
    const losses = trades.filter(t => t.pnl < 0).length
    const totalPnL = trades.reduce((sum, t) => sum + (t.pnl || 0), 0)

    setStats({
      total: trades.length,
      wins,
      losses,
      totalPnL,
    })
  }

  const handlePaperTrade = async (trade) => {
    // Add to positions (open trade)
    const openPosition = {
      id: Date.now(),
      ...trade,
      type: 'paper',
      entryTime: new Date(),
      status: 'open',
    }
    setPositions(prev => [...prev, openPosition])
  }

  const handleCloseTrade = async (positionId, exitPrice) => {
    const position = positions.find(p => p.id === positionId)
    if (!position) return

    const pnl = (exitPrice - position.entryPrice) * position.quantity * (position.side === 'BUY' ? 1 : -1)
    const closedTrade = {
      ...position,
      exitPrice,
      exitTime: new Date(),
      pnl,
      status: 'closed',
    }

    // Remove from positions
    setPositions(prev => prev.filter(p => p.id !== positionId))

    // Add to journal
    const { data, error } = await supabase
      .from('trading_journal')
      .insert([{
        pair: closedTrade.pair,
        entry_price: closedTrade.entryPrice,
        exit_price: closedTrade.exitPrice,
        quantity: closedTrade.quantity,
        side: closedTrade.side,
        pnl: closedTrade.pnl,
        type: closedTrade.type,
        broker: closedTrade.broker || 'paper',
        commission: closedTrade.commission || 0,
        entry_time: closedTrade.entryTime,
        exit_time: closedTrade.exitTime,
      }])

    if (!error) {
      loadJournal()
    }
  }

  const handleExternalTrade = async (trade) => {
    // Directly add to journal (closed trade)
    const pnl = (trade.exitPrice - trade.entryPrice) * trade.quantity * (trade.side === 'BUY' ? 1 : -1) - (trade.commission || 0)

    const { data, error } = await supabase
      .from('trading_journal')
      .insert([{
        pair: trade.pair,
        entry_price: trade.entryPrice,
        exit_price: trade.exitPrice,
        quantity: trade.quantity,
        side: trade.side,
        pnl,
        type: 'real',
        broker: trade.broker,
        commission: trade.commission || 0,
        entry_time: trade.entryTime,
        exit_time: trade.exitTime,
      }])

    if (!error) {
      loadJournal()
    }
  }

  return (
    <div className="app">
      <Header isConnected={isConnected} stats={stats} />
      
      <div className="tabs">
        <button
          className={`tab-btn ${tab === 0 ? 'active' : ''}`}
          onClick={() => setTab(0)}
        >
          OVERVIEW
        </button>
        <button
          className={`tab-btn ${tab === 1 ? 'active' : ''}`}
          onClick={() => setTab(1)}
        >
          POSITIONS ({positions.length})
        </button>
        <button
          className={`tab-btn ${tab === 2 ? 'active' : ''}`}
          onClick={() => setTab(2)}
        >
          JOURNAL ({journal.length})
        </button>
      </div>

      <div className="content">
        {tab === 0 && (
          <div className="overview">
            <div className="left-panel">
              <OrderBook data={orderBooks.BTCUSDT} pair="BTCUSDT" />
              <OrderBook data={orderBooks.ETHUSDT} pair="ETHUSDT" />
            </div>
            <div className="right-panel">
              <PaperTradeForm pairs={['BTCUSDT', 'ETHUSDT']} onSubmit={handlePaperTrade} />
              <ExternalTradeForm onSubmit={handleExternalTrade} />
            </div>
          </div>
        )}

        {tab === 1 && (
          <PositionTracker
            positions={positions}
            orderBooks={orderBooks}
            onCloseTrade={handleCloseTrade}
          />
        )}

        {tab === 2 && (
          <TradeJournal trades={journal} />
        )}
      </div>
    </div>
  )
}

export default App
