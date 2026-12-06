-- Contact form submissions. Saved before Slack is notified so a Slack
-- outage can't lose a message.
CREATE TABLE IF NOT EXISTS contact_messages (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT NOT NULL,
  email             TEXT NOT NULL,
  message           TEXT NOT NULL,
  notified_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON contact_messages(created_at DESC);
