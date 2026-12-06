-- Newsletter (and future campaign) click tracking
-- Every /r/[campaign]?to=<url> hit inserts one row here.

CREATE TABLE IF NOT EXISTS link_clicks (
  id            BIGSERIAL PRIMARY KEY,
  campaign      TEXT NOT NULL,             -- e.g. "nl:472b0ed0-69df-..." or "nl:midyear-update"
  destination   TEXT NOT NULL,             -- the resolved `to` URL
  ip_hash       TEXT,                      -- sha256(ip + daily_salt), NOT the raw IP
  user_agent    TEXT,
  referer       TEXT,
  clicked_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_link_clicks_campaign     ON link_clicks(campaign);
CREATE INDEX IF NOT EXISTS idx_link_clicks_clicked_at   ON link_clicks(clicked_at DESC);
CREATE INDEX IF NOT EXISTS idx_link_clicks_campaign_ts  ON link_clicks(campaign, clicked_at DESC);
