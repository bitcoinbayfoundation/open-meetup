-- Product sizes: optional list of available sizes (e.g. S, M, L, XL) per
-- product, and the size a customer selected on their order. An empty sizes
-- array means the product has no size variants (e.g. a sticker).

ALTER TABLE products ADD COLUMN IF NOT EXISTS sizes TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE orders ADD COLUMN IF NOT EXISTS size TEXT;
