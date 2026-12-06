# Get Involved portal: bounties, ledger, volunteers

Off by default. Turn it on with `portal: { enabled: true }` in `site.config.ts`; it also needs a database. With it off, every page below is a 404, every API route is a 404, and the portal crons answer that it is disabled.

## Pages

| Path                         | What                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `/get-involved`              | The board: the chain, the numbers, the pool (one square, `components/portal/pool.tsx`), latest claims, the quarter, most active      |
| `/get-involved/how-it-works` | Getting set up (Primal first, then other wallets), the steps, reading the chain, the rules, questions, volunteer and meetup requests |
| `/get-involved/fund`         | Fund an open bounty (`?bounty=<slug>` picks one) or name a new one; both check out on Zaprite (explains itself without Zaprite)      |
| `/get-involved/node-leads`   | The program tracks and which need a lead, the role, and the ask (`content/portal.json`)                                              |
| `/bounties`                  | Board, filter with `?track=`                                                                                                         |
| `/bounties/<slug>`           | Bounty detail and Claim button                                                                                                       |
| `/bounties/<slug>/claim`     | Claim form                                                                                                                           |
| `/claims`                    | The signed-in claimant's claims. Not indexed, not tracked                                                                            |
| `/claims/<id>`               | One claim, for the pubkey that filed it: add proof, set where the sats go, see the payment proof once paid                           |
| `/contributors/<npub>`       | A contributor's public page: only claims they put their name on                                                                      |
| `/ledger`                    | Paid bounties and manual entries, this quarter's board, top supporters                                                               |
| `/money`                     | Unaudited figures for each closed quarter, then the filed annual return (`content/financials.json`)                                  |
| `/volunteer`                 | Volunteer intake (`lib/portal/volunteer-form.ts`)                                                                                    |

The board and bounty pages carry the chain (`app/(explorer)/layout.tsx`); the three program pages don't (`app/(program)`). **Request a meetup** (a modal) is on How it works.

A named bounty is paid like any other funding, as a Zaprite order (`new-bounty` tag, the idea in its metadata, email required). The paid-order notification carries the idea; staff post it as a bounty with the funder as its patron.

Admin: `/admin/bounties` (claims queue, bounty list), `/admin/bounties/new` (post a bounty), `/admin/bounties/claims/<id>` (review), `/admin/bounties/ledger` (manual entries, supporter board, badges due, payouts this year), `/admin/bounties/requests` (meetup requests), `/admin/volunteers` (signups, CSV export). Agent API: `docs/agent-bounties.md`.

## What the organization sets

- **Bounties** start empty. Post them at `/admin/bounties/new` (or through the agent API). `scripts/seed-portal-demo.ts` posts a set of example bounties and demo claims into a local database.
- **`content/portal.json`**: the tracks (a track with a `blurb` is a program track shown on Node Leads, with its Node Lead's name in `lead` or `null` while it needs one; a track without a blurb, like `reimbursements`, only sorts bounties), `reviewers` (who checks claims on a track with no lead), `nodeLeadBudgetSats` (`null` hides the budget), `badges` (with `earnedBy: { paidClaims, bounties? }` when the site can compute them, otherwise granted by hand), `meetupTopics`, `fundAmountsUsd`, `maxAwardSats` (the ceiling on any single award), and extra `faqs` for How it works. A malformed file fails the build.
- **`content/financials.json`**: the `/money` figures. Ships empty, and the page says nothing is published yet. See **Money page updates**.
- The organization's name, contact email, nonprofit status and area come from `site.config.ts`.

## Who a claimant is

A nostr pubkey. There is no claimant table and no email. The claimant signs a NIP-98 event (kind 27235) with a browser extension (NIP-07) or a remote signer (NIP-46: QR or `bunker://` link); people without a key are sent to nsec.app. The site checks the event, uses each event once (`nostr_auth_events`), and sets a signed 30-day cookie (`lib/portal/nostr-session.ts`). Every claimant read and write names the owner; every claimant write also checks the request's Origin.

Updates reach claimants as NIP-17 DMs from the organization's notification key, to their DM relays (kind 10050). A claimant with no DM relay list gets each DM twice on a fallback list: as NIP-17 and as a NIP-04 kind 4, because some apps (Primal) read only NIP-04. A DM that fails is on the claim's timeline as `dm_failed`; the reviewer can resend it.

## How a claim moves

1. A signed-in person claims a bounty. With proof it goes to **in review**. Without proof it is **claimed**: held for 30 days; they send proof from their claim page. A note alone keeps a held claim on hold. The claim keeps the bounty's award as posted when it was filed: editing the bounty later doesn't change what an open claim is checked or paid against.
2. Holds that pass 30 days with no proof become **expired** and the spot reopens. So does a **needs info** claim whose question goes unanswered by its deadline. This runs on every board or queue read.
3. A reviewer (an admin) opens the claim. Each action DMs the claimant and is logged on the claim's timeline:
   - **Request info**: status **needs info**. The claimant has at least 30 days to answer. Anything they send (proof, a note, or a new payout destination) puts the claim back **in review** and notifies staff.
   - **Close**: status **closed**, with the reason.
   - **Approve and pay**: see **Payouts**. Paid claims show on `/ledger` and the chain.
4. Rules the site enforces: one active claim per person per bounty (a second claim lands on the first, and nothing sent with it is saved); receipt bounties need the receipt total; merchant bounties block a merchant that is already claimed, owed or paid (once ever, or once per quarter when the bounty's `merchant_window` is `quarter`); bounties with `spots` set stop taking claims when full; "up to" awards are capped. Approved and paying claims hold their spot. Every status set lives once in `lib/portal/config.ts`.

Staff notifications (new claims, proof, meetup requests, volunteer signups, payout alerts) go through `lib/notify.ts`: Slack or Telegram, as `notifications` in `site.config.ts` says.

## Payouts

Every claim says where its sats go: the claimant pastes a Lightning address (LNURL-pay), an NWC connection that can only receive, or a BOLT12 offer on the claim form, and can change it from the claim page. The site checks it when it's pasted and stores it sealed (AES-256-GCM, the claim id bound in). BIP-353 addresses aren't supported yet: those claimants paste their BOLT12 offer.

**Approve and pay** is one click with the admin's authenticator code (`lib/require-step-up.ts`: each code pays once; five wrong codes lock step-up for 15 minutes). `lib/portal/payout.ts` then:

1. asks the destination for an invoice for exactly the award (or pays the offer), checking amount, network, expiry and, for Lightning addresses, the description hash;
2. writes a payout attempt and sets the claim to **paying**, in one transaction, before anything is sent;
3. asks LDK Server to pay, once. Nothing retries a send;
4. reads the node's record: **paid** (with the preimage as proof, shown to the claimant) or back to **approved** if the node says it failed. A claim can't be closed while paying.

If the destination can't be paid, the claim is **approved** (owed) and the claimant is DMed to fix it; the reason is on their claim page and in a resent DM. When they change the destination, staff are notified; pay again. A payment the node has no record of stays **paying**, and staff are alerted once after 10 minutes. An admin can then **release** it (with a code and a note) once they've checked the node. A released payment may still turn up: before that claimant is paid again for the same bounty, on any claim, every released payment of theirs must be absent from the node, and released payments are watched for 3 days so one that lands is alerted even on a closed claim.

A saved destination that can't be opened (a changed `PAYOUT_DESTINATION_KEY`) is refused before the admin's code is used.

Payments in flight settle when the claim or review page loads, and on the daily `/api/cron/payouts`, which also audits the node: every outbound payment created in the last three days must belong to an attempt in flight or paid. A payment older than that is only checked while its own claim is settled, so if the cron stops for more than three days, run it by hand once it's back and compare the node's payment list with `payout_attempts`. A payment of an attempt marked failed is the top alert (a claim may have been paid twice).

**Caps.** LDK Server macaroons have no amount limit. The app caps every award at `maxAwardSats` (`content/portal.json`) and pays only invoices for exactly the award; the payout node should hold a small float. Its macaroon (`payments:send`, `payments:read`, `utilities:read`, and optionally a `time-before`) can still spend the node's whole balance, on-chain included, so treat it like the node's keys. When it has a `time-before`, the audit reports the days left and alerts a week before it expires.

**Admin accounts.** Because the code is what authorizes money, a session alone can't get a second factor: once two-factor is on, its endpoints refuse a signed-in session, and no admin can create users, set passwords, impersonate, or change a user's email or two-factor from the panel (`lib/auth.ts`). New staff sign up and verify by email; a lost authenticator is reset by the owner in the database.

## Setup

1. Set `portal: { enabled: true }` in `site.config.ts` and run the migrations (`pnpm db:migrate`; `migrations/010_get_involved.sql` makes the tables and seeds nothing).
2. Env vars:
   - `CLAIMANT_SESSION_SECRET` (required, 32+ characters): signs claimant sessions.
   - `PAYOUT_DESTINATION_KEY` (required, 64 hex, `openssl rand -hex 32`): seals payout destinations. Losing it makes stored destinations unreadable.
   - `NOSTR_DM_NSEC` (nsec1… or hex): the notification key DMs come from. Use a key of its own, not the organization's main key. Unset, DMs fail and say so on the timeline.
   - `LDK_SERVER_URL` (`https://host:port`) and `LDK_SERVER_MACAROON` (hex, the restricted macaroon above). Unset, paying answers "not set up" and the payouts cron skips.
   - Behind a proxy that requires a client certificate (a public certificate on the proxy, forwarding only to clients holding a certificate from its client CA): set `LDK_SERVER_URL` to the proxy, `LDK_SERVER_CLIENT_CERT` and `LDK_SERVER_CLIENT_KEY` (PEM), and leave `LDK_SERVER_CA` unset.
   - Connecting to a node directly (local regtest): set `LDK_SERVER_CA` to the node's `tls.crt` (PEM); it becomes the only certificate trusted.
   - `LIGHTNING_NETWORK`: `bitcoin` (default) or `regtest`. Regtest also lets the server reach local hosts.
   - `NOSTR_DM_RELAYS` (optional, comma list): replaces the DM relay lists, e.g. a local relay in tests.
   - `BLOB_READ_WRITE_TOKEN` (optional): proof file uploads. Unset, uploads are refused (claimants paste proof links) and the proof-sweep cron skips.
   - `ZAPRITE_API_KEY` (optional): fund a bounty. Unset, the fund page says it isn't set up.
   - `CRON_SECRET`: Vercel cron auth for `/api/cron/payouts` and `/api/cron/proof-sweep`.
   - Staff notifications use the `lib/notify.ts` settings (`SLACK_BOT_TOKEN` or `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`).
3. Post bounties at `/admin/bounties/new`. Program settings live in `content/portal.json`; `/money` figures in `content/financials.json`.

## Tests

End to end, against a running app, a local Postgres seeded with `scripts/seed-portal-demo.ts`, and a regtest stack with a payer and a payee LDK Server and a local nostr relay: `tests/claimant-session`, `claimant-claims`, `destinations`, `ldk`, `second-factor`, `payouts`. The regtest stack's `env.sh` exports `LDK_SERVER_URL`, `LDK_SERVER_CERT_PATH`, `LDK_SERVER_MACAROON_PATH` and `PAYEE_SH` (a script that drives the payee node). Each file's header has the command and env vars.

## Money page updates

`/money` reads `content/financials.json`, bundled at build time, so it changes on the deploy after the file does.

1. After each quarter's books close, add one entry to `quarters`: `year`, `quarter`, `revenue`, `expenses`, `netAssetsEnd` (net assets at quarter end) and `closedOn` (`YYYY-MM-DD`), in whole dollars, cash basis. One entry per quarter, not year to date.
2. The page sums a year's quarters into a year-to-date block marked unaudited. Quarters must run Q1, Q2, ... with no gaps, and years must follow each other (and the filed year) with no gap, or the build fails.
3. When you file a year's annual return, set `filed` to its figures: `year`, `form` (e.g. `990-EZ`), `revenue`, `expenses`, `netAssetsEnd`, `filingUrl` (an https link once public, or `null`), and `categories` (`{ label, percent }` spend breakdown, may be empty). The page then hides that year's quarters.
4. `yearNotes` holds one sentence per year (keyed by year) to explain anything unusual.

## Limits

- Badges are issued by hand on nostr (NIP-58). `/admin/bounties/ledger` lists who has earned one; mark it issued after you post it.
- Top supporters are added by hand, only for donors who asked to be listed.
- Fund a bounty creates a Zaprite checkout tagged `bounty-fund` and the bounty slug. Match it to the bounty by hand and set **Funded by** on the bounty.
- Proof files are public Vercel Blob URLs with random names (unguessable, not secret).
