-- Newsletters table for stored email campaigns

CREATE TABLE IF NOT EXISTS newsletters (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title              TEXT NOT NULL,
  slug               TEXT NOT NULL UNIQUE,
  body               TEXT NOT NULL DEFAULT '',
  events             JSONB NOT NULL DEFAULT '[]',
  promo_text         TEXT,
  promo_button_label TEXT,
  promo_button_url   TEXT,
  author_id          TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  status             TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent')),
  sent_at            TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_newsletters_slug ON newsletters(slug);
CREATE INDEX IF NOT EXISTS idx_newsletters_status ON newsletters(status);
CREATE INDEX IF NOT EXISTS idx_newsletters_created_at ON newsletters(created_at DESC);
