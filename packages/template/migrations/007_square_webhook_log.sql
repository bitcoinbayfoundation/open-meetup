-- Deduplication log for Square webhook events.
-- Square delivers events with a stable `event_id`; we insert on receipt and
-- skip if the row already exists. Keeps the same shape as `webhook_log`
-- (003) so ops tooling can treat both the same way.
CREATE TABLE IF NOT EXISTS square_webhook_log (
  event_id     TEXT PRIMARY KEY,
  event_type   TEXT NOT NULL,
  received_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS square_webhook_log_received_at_idx
  ON square_webhook_log (received_at DESC);
