-- Get Involved portal: bounties, claims, ledger, meetup requests, volunteers.
-- Bounties start empty: staff post them at /admin/bounties.

CREATE TABLE IF NOT EXISTS bounties (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT NOT NULL UNIQUE,
  title           TEXT NOT NULL,
  -- one of the track ids in content/portal.json, checked by the app
  track           TEXT NOT NULL,
  award_sats      INTEGER NOT NULL CHECK (award_sats > 0),
  -- true: award_sats is a ceiling ("up to"), the reviewer sets the payout
  award_is_max    BOOLEAN NOT NULL DEFAULT false,
  description     TEXT NOT NULL DEFAULT '',
  proof           TEXT NOT NULL DEFAULT '',
  rules           TEXT NOT NULL DEFAULT '',
  -- claim form shows the Merchant field
  asks_merchant   BOOLEAN NOT NULL DEFAULT false,
  -- one award per merchant ever, or once per merchant per quarter
  merchant_window TEXT NOT NULL DEFAULT 'ever' CHECK (merchant_window IN ('ever', 'quarter')),
  -- claim form shows the receipt total field (reimbursements)
  asks_amount     BOOLEAN NOT NULL DEFAULT false,
  -- NULL: unlimited claims. N: at most N active or paid claims (event crew spots, one-off tasks)
  spots           INTEGER CHECK (spots IS NULL OR spots > 0),
  -- Patron name shown next to the bounty (Fund a bounty)
  funded_by       TEXT,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bounties_status ON bounties(status, sort_order);

CREATE TABLE IF NOT EXISTS bounty_claims (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bounty_id        UUID NOT NULL REFERENCES bounties(id) ON DELETE RESTRICT,
  -- the claimant: a nostr pubkey (64 hex), proven at sign-in. There is no claimant table.
  pubkey           TEXT NOT NULL CHECK (pubkey ~ '^[0-9a-f]{64}$'),
  -- how they show on the ledger
  name             TEXT NOT NULL,
  merchant        TEXT,
  -- normalized merchant text for duplicate checks
  merchant_key     TEXT,
  -- normalized merchant name alone (no address), so reviewers see near-duplicates
  merchant_name_key TEXT,
  amount_requested TEXT,
  proof_links      TEXT[] NOT NULL DEFAULT '{}',
  -- [{ "url": "...", "name": "...", "type": "image/webp" }]
  proof_files      JSONB NOT NULL DEFAULT '[]',
  notes            TEXT,
  show_on_ledger   BOOLEAN NOT NULL DEFAULT true,
  -- approved: award set, nothing in flight. paying: a payment is in flight (payout_attempts).
  status           TEXT NOT NULL DEFAULT 'claimed' CHECK (status IN ('claimed', 'in_review', 'needs_info', 'approved', 'paying', 'paid', 'closed', 'expired')),
  hold_expires_at  TIMESTAMPTZ NOT NULL,
  submitted_at     TIMESTAMPTZ,
  -- last reviewer message: the "needs info" ask or the "closed" reason
  review_note      TEXT,
  reviewed_by      TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  reviewed_at      TIMESTAMPTZ,
  award_sats       INTEGER CHECK (award_sats IS NULL OR award_sats > 0),
  -- where the claimant's sats go (lib/portal/destination.ts): sealed with
  -- AES-GCM, the claim id bound in. Gone once the claim is paid, closed or expired.
  payout_destination       TEXT,
  -- safe to show: the address, or a short form of the offer or NWC wallet
  payout_destination_label TEXT,
  -- bumped on every change, so a payout approved for one destination can't pay another
  payout_destination_rev   INTEGER NOT NULL DEFAULT 0,
  paid_at          TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- an approved, paying or paid claim always says how much; a paid one says when.
  -- Paid also means a succeeded payout_attempts row (lib/portal/payout.ts writes both together).
  CHECK (status NOT IN ('approved', 'paying', 'paid') OR award_sats IS NOT NULL),
  CHECK (status <> 'paid' OR paid_at IS NOT NULL),
  CHECK (status NOT IN ('paid', 'closed', 'expired') OR payout_destination IS NULL),
  CHECK ((payout_destination IS NULL) = (payout_destination_label IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_bounty_claims_merchant_name ON bounty_claims(merchant_name_key) WHERE merchant_name_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_bounty_claims_bounty_status ON bounty_claims(bounty_id, status);
CREATE INDEX IF NOT EXISTS idx_bounty_claims_status_created ON bounty_claims(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bounty_claims_pubkey ON bounty_claims(pubkey);
CREATE INDEX IF NOT EXISTS idx_bounty_claims_paid ON bounty_claims(paid_at DESC) WHERE status = 'paid';

-- Audit trail: every status change, DM, and payout on a claim
CREATE TABLE IF NOT EXISTS bounty_claim_events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id   UUID NOT NULL REFERENCES bounty_claims(id) ON DELETE CASCADE,
  action     TEXT NOT NULL,
  actor_id   TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  -- "claimant", "system", or the reviewer's name
  actor      TEXT NOT NULL,
  note       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bounty_claim_events_claim ON bounty_claim_events(claim_id, created_at);

-- Every payment the site starts for a claim (lib/portal/payout.ts). The row is
-- written, and the claim set to paying, before anything is sent, so every
-- payment in flight can be looked up on the node. Rows are never deleted.
CREATE TABLE IF NOT EXISTS payout_attempts (
  -- random; also the BOLT12 payer note, so the node's record can be found
  id                  UUID PRIMARY KEY,
  claim_id            UUID NOT NULL REFERENCES bounty_claims(id) ON DELETE RESTRICT,
  actor_id            TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  actor               TEXT NOT NULL,
  award_sats          INTEGER NOT NULL CHECK (award_sats > 0),
  destination_rev     INTEGER NOT NULL,
  destination_label   TEXT NOT NULL,
  -- what was paid: { rail: "bolt11", invoice, hash } or { rail: "bolt12", offer }. Never an NWC secret.
  target              JSONB NOT NULL,
  -- one invoice pays one attempt, ever
  bolt11_hash         TEXT UNIQUE,
  provider_payment_id TEXT UNIQUE,
  state               TEXT NOT NULL CHECK (state IN ('sending', 'pending', 'succeeded', 'failed')),
  -- node: the node said it failed. refused: the node refused before sending.
  -- released: an admin released it after the node had no record of it.
  failed_by           TEXT CHECK (failed_by IN ('node', 'refused', 'released')),
  -- the last thing the node or the send said, for the reviewer
  error               TEXT,
  preimage            TEXT,
  fee_msat            BIGINT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_at          TIMESTAMPTZ,
  finished_at         TIMESTAMPTZ,
  CHECK ((state = 'failed') = (failed_by IS NOT NULL)),
  CHECK (state IN ('succeeded', 'failed') = (finished_at IS NOT NULL))
);
-- per claim, at most one attempt in flight or succeeded: never one paid while another is live
CREATE UNIQUE INDEX IF NOT EXISTS idx_payout_attempts_one ON payout_attempts(claim_id) WHERE state IN ('sending', 'pending', 'succeeded');
CREATE INDEX IF NOT EXISTS idx_payout_attempts_claim ON payout_attempts(claim_id, created_at);

-- Claimant sign-in events (NIP-98) already used: each signs in once.
-- Rows only need to outlive the event's acceptance window.
CREATE TABLE IF NOT EXISTS nostr_auth_events (
  id         TEXT PRIMARY KEY CHECK (id ~ '^[0-9a-f]{64}$'),
  expires_at TIMESTAMPTZ NOT NULL
);

-- Admin step-up for payouts (lib/require-step-up.ts): each accepted
-- authenticator code, as a keyed fingerprint, so it pays once; and each
-- wrong code, so five in 15 minutes lock step-up.
CREATE TABLE IF NOT EXISTS step_up_attempts (
  admin_id   TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  code_mac   TEXT,
  ok         BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ok = (code_mac IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_step_up_attempts_used ON step_up_attempts(admin_id, code_mac) WHERE ok;
CREATE INDEX IF NOT EXISTS idx_step_up_attempts_admin ON step_up_attempts(admin_id, created_at);

-- Ledger rows that are not paid claims: Node Lead budget spends, funded bounties, other contributions
CREATE TABLE IF NOT EXISTS ledger_entries (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  contributor TEXT NOT NULL,
  description TEXT NOT NULL,
  track       TEXT,
  sats        INTEGER CHECK (sats IS NULL OR sats >= 0),
  kind        TEXT NOT NULL DEFAULT 'time' CHECK (kind IN ('time', 'treasure')),
  created_by  TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ledger_entries_date ON ledger_entries(entry_date DESC);

-- Top supporters board. Opt-in only: add a row only when the donor asked to be listed
CREATE TABLE IF NOT EXISTS supporter_board (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name TEXT NOT NULL,
  monthly_usd  INTEGER NOT NULL CHECK (monthly_usd > 0),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Nostr badges issued by hand (NIP-58)
CREATE TABLE IF NOT EXISTS badge_awards (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- the contributor's nostr pubkey (64 hex), the same key their claims carry
  pubkey     TEXT NOT NULL CHECK (pubkey ~ '^[0-9a-f]{64}$'),
  badge      TEXT NOT NULL,
  issued_by  TEXT REFERENCES "user"(id) ON DELETE SET NULL,
  issued_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_badge_awards_pubkey_badge ON badge_awards(pubkey, badge);

CREATE TABLE IF NOT EXISTS meetup_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic             TEXT NOT NULL,
  topic_other       TEXT,
  location          TEXT,
  email             TEXT,
  status            TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'scheduled', 'dismissed')),
  notified_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_meetup_requests_created ON meetup_requests(created_at DESC);

-- Volunteer intake (lib/portal/volunteer-form.ts)
CREATE TABLE IF NOT EXISTS volunteer_signups (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT NOT NULL,
  email             TEXT NOT NULL,
  phone             TEXT,
  main_area         TEXT NOT NULL,
  other_areas       TEXT[] NOT NULL DEFAULT '{}',
  node_lead         TEXT,
  -- every answer, keyed by question id
  answers           JSONB NOT NULL DEFAULT '{}',
  newsletter        BOOLEAN NOT NULL DEFAULT true,
  status            TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'active', 'archived')),
  staff_notes       TEXT,
  notified_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_volunteer_signups_created ON volunteer_signups(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_volunteer_signups_area ON volunteer_signups(main_area);
