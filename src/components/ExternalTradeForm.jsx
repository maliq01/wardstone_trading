import React, { useState } from 'react'
import './TradeForm.css'

export default function ExternalTradeForm({ onSubmit }) {
  const [formData, setFormData] = useState({
    pair: 'EURUSD',
    broker: 'Exness',
    side: 'BUY',
    quantity: '',
    entryPrice: '',
    exitPrice: '',
    commission: '',
    entryTime: '',
    exitTime: '',
  })

  const [isExpanded, setIsExpanded] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const { quantity, entryPrice, exitPrice } = formData
    
    if (!quantity || !entryPrice || !exitPrice) {
      alert('Please fill in required fields')
      return
    }

    onSubmit({
      ...formData,
      quantity: parseFloat(quantity),
      entryPrice: parseFloat(entryPrice),
      exitPrice: parseFloat(exitPrice),
      commission: parseFloat(formData.commission) || 0,
      entryTime: new Date(formData.entryTime),
      exitTime: new Date(formData.exitTime),
    })

    setFormData({
      pair: 'EURUSD',
      broker: 'Exness',
      side: 'BUY',
      quantity: '',
      entryPrice: '',
      exitPrice: '',
      commission: '',
      entryTime: '',
      exitTime: '',
    })
  }

  return (
    <form className="trade-form external" onSubmit={handleSubmit}>
      <button
        type="button"
        className="form-header-btn"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <h3>Log External Trade</h3>
        <span className="form-badge badge badge-accent">REAL BROKER</span>
        <span className="expand-icon">{isExpanded ? '−' : '+'}</span>
      </button>

      {isExpanded && (
        <div className="form-content">
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Pair</label>
              <input
                type="text"
                name="pair"
                value={formData.pair}
                onChange={handleChange}
                placeholder="EURUSD"
                className="form-input"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Broker</label>
              <input
                type="text"
                name="broker"
                value={formData.broker}
                onChange={handleChange}
                placeholder="Exness"
                className="form-input"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Direction</label>
            <div className="btn-group">
              <button
                type="button"
                className={`btn-side ${formData.side === 'BUY' ? 'active buy' : ''}`}
                onClick={() => setFormData(prev => ({ ...prev, side: 'BUY' }))}
              >
                BUY
              </button>
              <button
                type="button"
                className={`btn-side ${formData.side === 'SELL' ? 'active sell' : ''}`}
                onClick={() => setFormData(prev => ({ ...prev, side: 'SELL' }))}
              >
                SELL
              </button>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Entry Price</label>
              <input
                type="number"
                name="entryPrice"
                value={formData.entryPrice}
                onChange={handleChange}
                placeholder="0.00"
                step="0.00001"
                className="form-input"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Exit Price</label>
              <input
                type="number"
                name="exitPrice"
                value={formData.exitPrice}
                onChange={handleChange}
                placeholder="0.00"
                step="0.00001"
                className="form-input"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Quantity</label>
              <input
                type="number"
                name="quantity"
                value={formData.quantity}
                onChange={handleChange}
                placeholder="0.00"
                step="0.01"
                className="form-input"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Commission</label>
              <input
                type="number"
                name="commission"
                value={formData.commission}
                onChange={handleChange}
                placeholder="0.00"
                step="0.01"
                className="form-input"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Entry Time</label>
              <input
                type="datetime-local"
                name="entryTime"
                value={formData.entryTime}
                onChange={handleChange}
                className="form-input"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Exit Time</label>
              <input
                type="datetime-local"
                name="exitTime"
                value={formData.exitTime}
                onChange={handleChange}
                className="form-input"
              />
            </div>
          </div>

          <button type="submit" className="btn-submit">
            LOG TRADE
          </button>
        </div>
      )}
    </form>
  )
}
