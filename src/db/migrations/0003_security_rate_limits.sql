-- Cromoforte - Migration 0003: Persistencia de Rate Limiting para Serverless/Producao

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY NOT NULL,
  timestamps_json TEXT NOT NULL,
  last_hit_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_expires ON rate_limits(expires_at_ms);
