-- ============================================
-- WARDSTONE TRADING - PHASE 4 SCHEMA
-- Professional Trading Journal: strategy tagging, psychology, consistent risk/P&L calculations
-- Run this in your Supabase SQL editor AFTER PHASE3_SCHEMA.sql
-- ============================================

-- ---- 1. TRADING_JOURNAL ENHANCEMENTS ----
-- Add missing columns needed for consistent manual + auto-executed trade calculations

ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS stop_loss FLOAT;
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS take_profit FLOAT;
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS quantity FLOAT DEFAULT 1;
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS initial_risk FLOAT;  -- abs(entry - SL) * qty
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS risk_pct FLOAT;      -- (initial_risk / account_size) * 100
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS r_multiple FLOAT;    -- pnl / initial_risk
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS net_pnl FLOAT;       -- pnl - fees
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS fees FLOAT DEFAULT 0;

-- Psychology columns: three stages of the trade lifecycle
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS emotion_before TEXT;  -- calm/confident/uncertain/fearful/FOMO/revenge/overconfident
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS emotion_during TEXT;  -- calm/anxious/impatient/fearful/greedy
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS emotion_after TEXT;   -- satisfied/frustrated/regretful/angry/neutral

-- Scoring: subjective self-assessment after the trade
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS confidence_score INT;  -- 1-10
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS discipline_score INT;  -- 1-10

-- Strategy tagging (many-to-many via trade_confluences junction table)
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS strategy TEXT;         -- e.g., "Scalp", "Swing", "Breakout"
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS setup TEXT;            -- e.g., "Higher High Pullback"
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS timeframe TEXT;        -- e.g., "1h", "15m", "4h"
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS market_session TEXT;   -- e.g., "London", "New York", "Asian"
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS entry_reason TEXT;     -- e.g., "Support break with volume"

-- Screenshots (placeholder for phase 5)
ALTER TABLE trading_journal ADD COLUMN IF NOT EXISTS screenshot_url TEXT;

-- ---- 2. CONFLUENCE_TAGS TABLE ----
-- Master list of possible confluence tags. Users can't create arbitrary tags here;
-- they select from this list. Phase 5 can make this user-editable per account.
CREATE TABLE IF NOT EXISTS confluence_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tag_name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Insert default tags
INSERT INTO confluence_tags (tag_name, description) VALUES
  ('Liquidity Sweep', 'Price swept through support/resistance before reversing'),
  ('FVG', 'Fair Value Gap filled'),
  ('Order Flow', 'Confirmed by order flow analysis'),
  ('Delta Confirmation', 'Confirmed by delta divergence'),
  ('Support/Resistance', 'Clear S/R level'),
  ('Breakout', 'Price broke above resistance'),
  ('Trend Continuation', 'Trade aligned with trend'),
  ('Reversal', 'Trade anticipates reversal'),
  ('Volume Confirmation', 'High volume at entry'),
  ('Other', 'Other reason not listed above')
ON CONFLICT DO NOTHING;

-- ---- 3. TRADE_CONFLUENCES JUNCTION TABLE ----
-- Links trades to their confluence tags (many-to-many)
CREATE TABLE IF NOT EXISTS trade_confluences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_id UUID NOT NULL REFERENCES trading_journal(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES confluence_tags(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(trade_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_trade_confluences_trade ON trade_confluences(trade_id);
CREATE INDEX IF NOT EXISTS idx_trade_confluences_tag ON trade_confluences(tag_id);

-- ---- 4. INDEXES FOR PHASE 4 FILTERING ----
CREATE INDEX IF NOT EXISTS idx_journal_strategy ON trading_journal(strategy);
CREATE INDEX IF NOT EXISTS idx_journal_emotion_before ON trading_journal(emotion_before);
CREATE INDEX IF NOT EXISTS idx_journal_timeframe ON trading_journal(timeframe);

-- ---- 5. UPDATED RLS ON TRADE_CONFLUENCES ----
ALTER TABLE trade_confluences ENABLE ROW LEVEL SECURITY;

CREATE POLICY trade_confluences_user_access ON trade_confluences
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM trading_journal
      WHERE trading_journal.id = trade_confluences.trade_id
      AND trading_journal.user_id = auth.uid()
    )
  );

-- ============================================
-- SUMMARY
-- ============================================
-- BEFORE PHASE 4: manual LOG TRADE form only stored pair, entry, exit, pnl, emotional_state
-- AFTER PHASE 4: manual form now calculates + stores:
--   • stop_loss, take_profit (were typed but not stored)
--   • quantity (user can now enter, not hard-coded to 1)
--   • initial_risk = abs(entry - stop_loss) * quantity
--   • r_multiple = pnl / initial_risk (same formula as auto-executed trades)
--   • risk_pct = (initial_risk / account_size) * 100 (needs account_size from user)
--   • net_pnl = pnl - fees
--   • fees (user can enter commission/slippage)
--   • Strategy tags, psychology scores, multi-select confluences
--
-- Result: manual and auto-executed trades are now equally trustworthy for analytics.
-- ============================================
