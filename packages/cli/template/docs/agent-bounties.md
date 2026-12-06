# Agent API: Get Involved bounties

Bounties on `/bounties`, `/bounties/<slug>`, and the claim forms come from the `bounties` table. People manage them at `/admin/bounties` (claims queue, bounties, ledger, meetup requests). Agents read the board and the claims queue, and can create or edit bounties, with an API key minted at `/admin/agent-keys` and the same `Authorization: Bearer <key>` header as the other `/api/agent/*` routes. Each write marks the portal pages stale (`revalidatePath`), so changes show on the next page load without a deploy.

Money never moves through the agent API. Paying a claim (which takes an admin's authenticator code), releasing a payment, resending an update, and deleting a bounty happen in `/admin` only. The claims list returns named fields only (below): never the claimant's pubkey, their payout destination, the reviewer, or the merchant matching keys. Agents triage; reaching a claimant happens in `/admin`.

## Setup

The portal must be on (`portal.enabled` in `site.config.ts`) and the database migrated (`pnpm db:migrate`). With the portal off, every route here is a 404. A fresh site has no bounties: post them here or at `/admin/bounties/new`.

## Rate limit

Admin-minted keys default to 10 requests. After 10, the key is blocked until 24 hours pass with no accepted request. Rejected 400s still count. Plan the calls: one GET of `/api/agent/bounties` returns every bounty with counts, so do not loop over `/:id`.

## Endpoints

| Method | Path                       | Body                                  | Returns                                    |
| ------ | -------------------------- | ------------------------------------- | ------------------------------------------ |
| GET    | `/api/agent/bounties`      |                                       | all bounties, drafts included, with counts |
| POST   | `/api/agent/bounties`      | JSON, see fields                      | 201 + bounty                               |
| GET    | `/api/agent/bounties/:id`  |                                       | bounty with counts                         |
| PATCH  | `/api/agent/bounties/:id`  | any subset of fields                  | bounty                                     |
| GET    | `/api/agent/bounty-claims` | query: `status`, `bounty_id`, `limit` | claims, oldest waiting first               |

Counts on each bounty: `taken` (claimed, in review, needs info, approved, paying, paid: fills a spot), `claimed`, `in_review` (in review, needs info, approved, paying: proof is in, not paid yet), `paid`. `board_status` is what the public board shows: Open, Claimed, In review, Paid, or Closed.

Fields: `title` (required on POST, max 120), `track` (required on POST: one of the track ids in `content/portal.json`), `award_sats` (required on POST, whole number from 1 to `maxAwardSats` in `content/portal.json`), `award_is_max` (true: the award is a ceiling, "up to"), `slug` (derived from the title when omitted; a taken slug gets `-2`, `-3`), `description` (max 2000), `proof` (max 1000), `rules` (max 1000), `asks_merchant` (claim form asks for a merchant), `merchant_window` (`ever` or `quarter`: how long a merchant is locked after a claim), `asks_amount` (claim form asks for an amount, for reimbursements), `spots` (whole number, or null for unlimited), `funded_by` (name, max 80, or null), `status` (`draft`, `open`, or `closed`), `sort_order` (integer, lower shows first).

Claims: `status` is a comma list of `claimed`, `in_review`, `needs_info`, `approved` (award set, not paid yet), `paying` (a payment in flight), `paid`, `closed`, `expired`. `limit` defaults to 300, max 500. Each row has `id`, `bounty_id`, `bounty_slug`, `bounty_title`, `bounty_track`, `bounty_award_sats`, `bounty_award_is_max` (the award as posted when the claim was filed), `name`, `merchant`, `amount_requested`, `proof_links`, `proof_files`, `notes`, `show_on_ledger`, `status`, `hold_expires_at`, `submitted_at`, `review_note`, `reviewed_at`, `award_sats`, `paid_at`, `created_at`, `updated_at`.

To take a bounty off the board, PATCH `status: "closed"`. A bounty with claims cannot be deleted, so close it.

```
curl https://example.com/api/agent/bounty-claims?status=in_review,needs_info \
  -H "Authorization: Bearer $KEY"

curl -X POST https://example.com/api/agent/bounties \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"title":"Run a table at a farmers market","track":"businesses","award_sats":30000,"description":"...","proof":"A photo of the table.","status":"draft"}'
```

Tracks, badges, the award cap and the other program settings live in `content/portal.json`.
