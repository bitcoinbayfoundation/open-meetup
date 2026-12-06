-- Existing checkouts have already reduced inventory. Only new checkouts get
-- reservations; do not infer or restore stock for historical orders.
CREATE TABLE inventory_reservations (
  external_id TEXT PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  check_after TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'reserved'
    CHECK (status IN ('reserved', 'paid', 'released'))
);

CREATE INDEX inventory_reservations_due
  ON inventory_reservations(check_after) WHERE status = 'reserved';

-- Fulfillment and notification have separate retry state.
ALTER TABLE webhook_log ADD COLUMN notified_at TIMESTAMPTZ;
