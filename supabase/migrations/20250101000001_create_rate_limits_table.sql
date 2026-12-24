-- Rate Limits Table for Distributed Rate Limiting
-- This table enables rate limiting to work across multiple server instances

CREATE TABLE IF NOT EXISTS rate_limits (
  id BIGSERIAL PRIMARY KEY,
  identifier TEXT NOT NULL, -- IP address or wallet address
  max_requests INTEGER NOT NULL,
  window_ms INTEGER NOT NULL,
  tokens DECIMAL(10, 2) NOT NULL DEFAULT 0,
  last_refill TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Composite unique constraint for efficient lookups
  UNIQUE(identifier, max_requests, window_ms)
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_rate_limits_identifier ON rate_limits(identifier, max_requests, window_ms);
CREATE INDEX IF NOT EXISTS idx_rate_limits_updated_at ON rate_limits(updated_at);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_rate_limits_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER rate_limits_updated_at
  BEFORE UPDATE ON rate_limits
  FOR EACH ROW
  EXECUTE FUNCTION update_rate_limits_updated_at();

-- Cleanup old rate limit entries (older than 1 hour)
-- This can be run periodically via a cron job or scheduled task
CREATE OR REPLACE FUNCTION cleanup_old_rate_limits()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM rate_limits
  WHERE updated_at < NOW() - INTERVAL '1 hour';
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

COMMENT ON TABLE rate_limits IS 'Stores rate limiting state for distributed rate limiting across server instances';
COMMENT ON COLUMN rate_limits.identifier IS 'IP address or wallet address (e.g., "192.168.1.1" or "wallet:0x123...")';
COMMENT ON COLUMN rate_limits.tokens IS 'Current number of available tokens in the bucket';
COMMENT ON COLUMN rate_limits.last_refill IS 'Timestamp when tokens were last refilled';


