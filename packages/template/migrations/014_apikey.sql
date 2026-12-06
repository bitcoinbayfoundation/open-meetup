-- The api-key plugin's table. Production got it from better-auth's CLI, so no
-- migration made it, and a database built from migrations/ lacked it. With
-- better-auth 1.7 that breaks all of auth, not just API keys: it checks the
-- whole schema at startup.
--
-- Columns match production's table and @better-auth/api-key 1.7's schema.
-- Where the table already exists (production) this does nothing at all.

DO $$
BEGIN
  IF to_regclass('public.apikey') IS NULL THEN
    CREATE TABLE apikey (
      id                    TEXT PRIMARY KEY,
      "configId"            TEXT NOT NULL,
      name                  TEXT,
      start                 TEXT,
      "referenceId"         TEXT NOT NULL,
      prefix                TEXT,
      key                   TEXT NOT NULL,
      "refillInterval"      INTEGER,
      "refillAmount"        INTEGER,
      "lastRefillAt"        TIMESTAMPTZ,
      enabled               BOOLEAN,
      "rateLimitEnabled"    BOOLEAN,
      "rateLimitTimeWindow" INTEGER,
      "rateLimitMax"        INTEGER,
      "requestCount"        INTEGER,
      remaining             INTEGER,
      "lastRequest"         TIMESTAMPTZ,
      "expiresAt"           TIMESTAMPTZ,
      "createdAt"           TIMESTAMPTZ NOT NULL,
      "updatedAt"           TIMESTAMPTZ NOT NULL,
      permissions           TEXT,
      metadata              TEXT
    );
    CREATE INDEX idx_apikey_config_id ON apikey ("configId");
    CREATE INDEX idx_apikey_reference_id ON apikey ("referenceId");
    CREATE INDEX idx_apikey_key ON apikey (key);
  END IF;
END $$;
