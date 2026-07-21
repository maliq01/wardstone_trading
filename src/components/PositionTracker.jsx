import React, { useState, useEffect } from 'react'
import './PositionTracker.css'

export default function PositionTracker({ positions, orderBooks, onCloseTrade }) {
  const [expandedId, setExpandedId] = useState(null)

  const getCurrentPrice = (pair) => {
    const book = orderBooks[pair]
    if (!book || !book.bids.length) return null
    return parseFloat(book.bids[0][0])
  }

  const calculatePnL = (position, currentPrice) => {
    if (!currentPrice) return 0
    const direction = position.side === 'BUY' ? 1 : -1
    return (currentPrice - position.entryPrice) * position.quantity * direction
  }

  if (positions.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">∅</div>
        <h3>No Open Positions</h3>
        <p>Your open trades will appear here</p>
      </div>
    )
  }

  return (
    <div className="position-tracker">
      {positions.map((position) => {
        const currentPrice = getCurrentPrice(position.pair)
        const pnl = calculatePnL(position, currentPrice)
        const pnlPercent = ((pnl / (position.entryPrice * position.quantity)) * 100).toFixed(2)
        const isProfit = pnl >= 0
        const isExpanded = expandedId === position.id

        return (
          <div key={position.id} className={`position-card ${isProfit ? 'profit' : 'loss'}`}>
            <button
              type="button"
              className="position-header"
              onClick={() => setExpandedId(isExpanded ? null : position.id)}
            >
              <div className="position-info">
                <div className="position-pair mono">{position.pair}</div>
                <div className="position-meta">
                  <span className="position-side">{position.side}</span>
                  <span className="position-qty mono-sm">{position.quantity} @ ${position.entryPrice.toFixed(2)}</span>
                </div>
              </div>

              <div className="position-pnl">
                <div className={`pnl-value mono ${isProfit ? 'text-success' : 'text-danger'}`}>
                  ${pnl.toFixed(2)}
                </div>
                <div className={`pnl-percent mono-sm ${isProfit ? 'text-success' : 'text-danger'}`}>
                  {isProfit ? '+' : ''}{pnlPercent}%
                </div>
              </div>

              <div className="expand-indicator mono">
                {isExpanded ? '−' : '+'}
              </div>
            </button>

            {isExpanded && (
              <div className="position-details">
                <div className="detail-row">
                  <span className="detail-label">Entry Price</span>
                  <span className="detail-value mono">${position.entryPrice.toFixed(2)}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Current Price</span>
                  <span className={`detail-value mono ${!currentPrice ? 'text-muted' : ''}`}>
                    {currentPrice ? `$${currentPrice.toFixed(2)}` : 'Loading...'}
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Quantity</span>
                  <span className="detail-value mono">{position.quantity}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Entry Time</span>
                  <span className="detail-value mono-sm">
                    {position.entryTime.toLocaleTimeString()}
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Duration</span>
                  <span className="detail-value mono-sm">
                    {Math.floor((Date.now() - position.entryTime) / 60000)}m
                  </span>
                </div>

                <div className="detail-actions">
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => {
                      if (currentPrice) {
                        onCloseTrade(position.id, currentPrice)
                        setExpandedId(null)
                      }
                    }}
                  >
                    CLOSE AT MARKET
                  </button>
                  <input
                    type="number"
                    className="close-price-input"
                    placeholder="Or enter price"
                    step="0.01"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        const price = parseFloat(e.target.value)
                        if (!isNaN(price)) {
                          onCloseTrade(position.id, price)
                          setExpandedId(null)
                        }
                      }
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
