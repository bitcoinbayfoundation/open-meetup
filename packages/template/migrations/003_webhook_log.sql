-- Deduplication log for Zaprite webhook events
CREATE TABLE IF NOT EXISTS webhook_log (
  zaprite_order_id TEXT PRIMARY KEY,
  processed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
