import React from 'react'
import './OrderBook.css'

export default function OrderBook({ data, pair }) {
  if (!data) {
    return (
      <div className="order-book">
        <div className="book-header">
          <h3 className="book-title">{pair}</h3>
          <span className="book-status">Connecting...</span>
        </div>
        <div className="book-loading">
          <div className="spinner"></div>
          <p>Fetching order book...</p>
        </div>
      </div>
    )
  }

  const { bids, asks } = data
  const maxSize = Math.max(
    ...bids.map(b => parseFloat(b[1])),
    ...asks.map(a => parseFloat(a[1]))
  )

  const currentPrice = bids.length > 0 ? parseFloat(bids[0][0]) : 0

  return (
    <div className="order-book">
      <div className="book-header">
        <h3 className="book-title">{pair}</h3>
        <span className="book-price mono">${currentPrice.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
      </div>

      <div className="book-container">
        {/* ASKS - Sell side (top, inverted) */}
        <div className="book-side asks">
          <div className="book-side-label text-danger">ASKS</div>
          {asks.slice().reverse().map(([price, size], idx) => (
            <div key={`ask-${idx}`} className="book-row">
              <div
                className="book-bar"
                style={{
                  width: `${(parseFloat(size) / maxSize) * 100}%`,
                  background: 'rgba(239, 68, 68, 0.08)',
                }}
              ></div>
              <div className="book-row-content">
                <span className="book-size text-danger mono-sm">${parseFloat(size).toFixed(4)}</span>
                <span className="book-price text-danger mono">{parseFloat(price).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Spread indicator */}
        <div className="book-spread">
          <div className="spread-label mono-xs">
            Spread: ${(parseFloat(asks[0][0]) - parseFloat(bids[0][0])).toFixed(2)}
          </div>
        </div>

        {/* BIDS - Buy side (bottom) */}
        <div className="book-side bids">
          <div className="book-side-label text-success">BIDS</div>
          {bids.map(([price, size], idx) => (
            <div key={`bid-${idx}`} className="book-row">
              <div
                className="book-bar"
                style={{
                  width: `${(parseFloat(size) / maxSize) * 100}%`,
                  background: 'rgba(34, 197, 94, 0.08)',
                }}
              ></div>
              <div className="book-row-content">
                <span className="book-price text-success mono">{parseFloat(price).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
                <span className="book-size text-success mono-sm">${parseFloat(size).toFixed(4)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
