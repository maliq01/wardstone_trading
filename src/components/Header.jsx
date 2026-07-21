import React, { useState, useEffect } from 'react'
import './Header.css'

export default function Header({ isConnected, stats }) {
  const [time, setTime] = useState(new Date().toLocaleTimeString())

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }))
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <header className="header">
      <div className="header-left">
        <div className="logo">
          WARDSTONE <span>TRADING</span>
        </div>
        <div className="logo-sub">PROFESSIONAL ORDER FLOW</div>
      </div>

      <div className="header-center">
        <div className={`status-pill ${isConnected ? 'connected' : 'disconnected'}`}>
          <span className="status-dot"></span>
          {isConnected ? 'LIVE' : 'OFFLINE'}
        </div>
        <div className="time mono-xs">{time}</div>
      </div>

      <div className="header-right">
        <div className="stat-box">
          <div className="stat-label">TOTAL P&L</div>
          <div className={`stat-value ${stats.totalPnL >= 0 ? 'text-success' : 'text-danger'}`}>
            ${stats.totalPnL.toFixed(2)}
          </div>
        </div>
        <div className="stat-box">
          <div className="stat-label">W/L</div>
          <div className="stat-value">{stats.wins}/{stats.losses}</div>
        </div>
        <div className="stat-box">
          <div className="stat-label">TRADES</div>
          <div className="stat-value">{stats.total}</div>
        </div>
      </div>
    </header>
  )
}
