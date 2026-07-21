import React, { useState } from 'react'
import './TradeJournal.css'

export default function TradeJournal({ trades }) {
  const [expandedId, setExpandedId] = useState(null)

  if (trades.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">📝</div>
        <h3>No Trades Yet</h3>
        <p>Your closed trades will appear here</p>
      </div>
    )
  }

  const stats = {
    total: trades.length,
    wins: trades.filter(t => t.pnl > 0).length,
    losses: trades.filter(t => t.pnl < 0).length,
    totalPnL: trades.reduce((sum, t) => sum + (t.pnl || 0), 0),
    avgWin: trades.filter(t => t.pnl > 0).length > 0
      ? trades.filter(t => t.pnl > 0).reduce((sum, t) => sum + t.pnl, 0) / trades.filter(t => t.pnl > 0).length
      : 0,
    avgLoss: trades.filter(t => t.pnl < 0).length > 0
      ? trades.filter(t => t.pnl < 0).reduce((sum, t) => sum + t.pnl, 0) / trades.filter(t => t.pnl < 0).length
      : 0,
    winRate: ((trades.filter(t => t.pnl > 0).length / trades.length) * 100).toFixed(1),
  }

  return (
    <div className="trade-journal">
      <div className="journal-stats">
        <div className="stat-block">
          <span className="stat-label">Total Trades</span>
          <span className="stat-number mono">{stats.total}</span>
        </div>
        <div className="stat-block">
          <span className="stat-label">Win Rate</span>
          <span className="stat-number mono">{stats.winRate}%</span>
        </div>
        <div className="stat-block">
          <span className="stat-label">W/L</span>
          <span className="stat-number mono">{stats.wins}/{stats.losses}</span>
        </div>
        <div className="stat-block">
          <span className="stat-label">Total P&L</span>
          <span className={`stat-number mono ${stats.totalPnL >= 0 ? 'text-success' : 'text-danger'}`}>
            ${stats.totalPnL.toFixed(2)}
          </span>
        </div>
        <div className="stat-block">
          <span className="stat-label">Avg Win</span>
          <span className="stat-number mono text-success">${stats.avgWin.toFixed(2)}</span>
        </div>
        <div className="stat-block">
          <span className="stat-label">Avg Loss</span>
          <span className="stat-number mono text-danger">${stats.avgLoss.toFixed(2)}</span>
        </div>
      </div>

      <div className="journal-trades">
        {trades.map((trade) => {
          const isProfit = trade.pnl >= 0
          const isExpanded = expandedId === trade.id
          const duration = trade.exit_time
            ? Math.floor((new Date(trade.exit_time) - new Date(trade.entry_time)) / 60000)
            : 0

          return (
            <div key={trade.id} className={`trade-row ${isProfit ? 'profit' : 'loss'}`}>
              <button
                type="button"
                className="trade-header"
                onClick={() => setExpandedId(isExpanded ? null : trade.id)}
              >
                <div className="trade-left">
                  <div className="trade-pair mono">{trade.pair}</div>
                  <div className="trade-meta">
                    <span className={`trade-side ${trade.side === 'BUY' ? 'buy' : 'sell'}`}>
                      {trade.side}
                    </span>
                    <span className="trade-type mono-xs">
                      {trade.type === 'paper' ? '📊 PAPER' : '📈 REAL'}
                    </span>
                  </div>
                </div>

                <div className="trade-right">
                  <div className="trade-pnl">
                    <div className={`pnl-value mono ${isProfit ? 'text-success' : 'text-danger'}`}>
                      {isProfit ? '+' : ''}${trade.pnl.toFixed(2)}
                    </div>
                    <div className="pnl-meta mono-xs text-dim">
                      {trade.quantity} @ ${trade.entry_price.toFixed(2)}
                    </div>
                  </div>
                  <div className="expand-icon">
                    {isExpanded ? '−' : '+'}
                  </div>
                </div>
              </button>

              {isExpanded && (
                <div className="trade-details">
                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="detail-label">Entry</span>
                      <span className="detail-value mono">${trade.entry_price.toFixed(4)}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Exit</span>
                      <span className="detail-value mono">${trade.exit_price.toFixed(4)}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Quantity</span>
                      <span className="detail-value mono">{trade.quantity}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Commission</span>
                      <span className="detail-value mono">${(trade.commission || 0).toFixed(2)}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Entry Time</span>
                      <span className="detail-value mono-sm">
                        {new Date(trade.entry_time).toLocaleString()}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Exit Time</span>
                      <span className="detail-value mono-sm">
                        {new Date(trade.exit_time).toLocaleString()}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Duration</span>
                      <span className="detail-value mono-sm">{duration}m</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Broker</span>
                      <span className="detail-value mono-sm">{trade.broker}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
