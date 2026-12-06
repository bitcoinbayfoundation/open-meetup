-- Store: products and orders

CREATE TABLE IF NOT EXISTS products (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL UNIQUE,
  description     TEXT NOT NULL DEFAULT '',
  price           INTEGER NOT NULL,                -- cents
  image_url       TEXT,                             -- vercel blob URL (site/store/{slug}.webp)
  inventory_count INTEGER NOT NULL DEFAULT 0,
  is_published    BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_slug ON products(slug);
CREATE INDEX idx_products_published ON products(is_published);

CREATE TABLE IF NOT EXISTS orders (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id             TEXT UNIQUE,              -- merch_xxx from our checkout route
  zaprite_order_id        TEXT,                     -- zaprite's internal order id
  product_id              UUID REFERENCES products(id) ON DELETE SET NULL,
  product_name            TEXT NOT NULL,             -- denormalized for history
  amount                  INTEGER NOT NULL,          -- cents
  currency                TEXT NOT NULL DEFAULT 'USD',
  status                  TEXT NOT NULL DEFAULT 'paid'
                          CHECK (status IN ('paid', 'shipped', 'delivered')),
  payment_method          TEXT,
  customer_name           TEXT,
  customer_email          TEXT,
  customer_phone          TEXT,
  shipping_address_line1  TEXT,
  shipping_address_line2  TEXT,
  shipping_city           TEXT,
  shipping_state          TEXT,
  shipping_zip            TEXT,
  shipping_country        TEXT,
  paid_at                 TIMESTAMPTZ,
  shipped_at              TIMESTAMPTZ,
  delivered_at            TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_orders_external_id ON orders(external_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX idx_orders_product_id ON orders(product_id);
