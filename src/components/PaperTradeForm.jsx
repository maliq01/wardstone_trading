import React, { useState } from 'react'
import './TradeForm.css'

export default function PaperTradeForm({ pairs, onSubmit }) {
  const [formData, setFormData] = useState({
    pair: pairs[0],
    side: 'BUY',
    quantity: '',
    entryPrice: '',
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!formData.quantity || !formData.entryPrice) {
      alert('Please fill in all fields')
      return
    }

    onSubmit({
      ...formData,
      quantity: parseFloat(formData.quantity),
      entryPrice: parseFloat(formData.entryPrice),
      commission: 0,
    })

    setFormData({
      pair: pairs[0],
      side: 'BUY',
      quantity: '',
      entryPrice: '',
    })
  }

  return (
    <form className="trade-form" onSubmit={handleSubmit}>
      <div className="form-header">
        <h3>Paper Trade</h3>
        <span className="form-badge badge badge-accent">SIMULATED</span>
      </div>

      <div className="form-group">
        <label className="form-label">Pair</label>
        <select
          name="pair"
          value={formData.pair}
          onChange={handleChange}
          className="form-input"
        >
          {pairs.map(p => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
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
            step="0.01"
            className="form-input"
          />
        </div>
        <div className="form-group">
          <label className="form-label">Quantity</label>
          <input
            type="number"
            name="quantity"
            value={formData.quantity}
            onChange={handleChange}
            placeholder="0.00"
            step="0.001"
            className="form-input"
          />
        </div>
      </div>

      <button type="submit" className="btn-submit buy">
        ENTER TRADE
      </button>
    </form>
  )
}
