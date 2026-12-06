# Get Involved

The Get Involved portal pays your community for doing the work: hosting a meetup, signing up a merchant, teaching a class. You post **bounties** with a reward in sats. People sign in with nostr, claim a bounty, send proof, and get paid over Lightning once a reviewer approves. Paid work shows on a public ledger, and `/money` publishes your finances.

It also takes volunteer sign-ups and meetup requests.

**Optional.** Off by default. With it off, every portal page and API route is a 404 and its scheduled jobs do nothing.

## What You Need

| Requirement | Needed for |
|-------------|-----------|
| `portal.enabled: true` in `site.config.ts` | Turns the portal on |
| A database (`POSTGRES_URL`), migrated | Everything. Without it the portal pages are a 404. |
| `CLAIMANT_SESSION_SECRET` | Required. Signs claimants' sign-in sessions. |
| `PAYOUT_DESTINATION_KEY` | Required. Encrypts where each claim gets paid. |
| `CRON_SECRET` | Required. Runs the daily payout and cleanup jobs ([Vercel](/docs?tab=vercel)). |
| An LDK Server node (`LDK_SERVER_*`) | Paying claims. Without it, claims can be reviewed but not paid. |
| `NOSTR_DM_NSEC` | Messaging claimants about their claims |
| `BLOB_READ_WRITE_TOKEN` | Photo and file proof. Without it, claimants paste proof links. |
| `ZAPRITE_API_KEY` | Letting supporters fund bounties ([Zaprite](/docs?tab=zaprite)) |
| [Notifications](/docs?tab=telegram) | Staff alerts for new claims, proof, requests, sign-ups and payouts |
| [Resend](/docs?tab=resend) with `RESEND_AUDIENCE_ID` | Volunteers who opt in to the newsletter |

The [doctor](/admin/doctor) has a **get involved** section that shows each of these.

## Setup

1. Turn the portal on in `site.config.ts`:
   ```typescript
   portal: {
     enabled: true,
   },
   ```
2. Keep `"get-involved"` in `nav.links` to show it in the navigation
3. Run `pnpm db:migrate`, or let the next production deploy migrate. The portal tables start empty.
4. Generate the two required secrets:
   ```bash
   openssl rand -hex 32    # CLAIMANT_SESSION_SECRET (any 32+ characters)
   openssl rand -hex 32    # PAYOUT_DESTINATION_KEY (exactly 64 hex characters)
   ```
5. Add them to Vercel, plus `CRON_SECRET` if you haven't already
6. Set up the payout node and claimant DMs (below)
7. Edit `content/portal.json` for your tracks and badges (below)
8. Push and redeploy
9. Post your first bounties at `/admin/bounties/new`

**Keep `PAYOUT_DESTINATION_KEY` safe and never change it.** Payout destinations already saved can't be read without it.

### Payout Node (LDK Server)

Claims are paid from an [LDK Server](https://github.com/lightningdevkit/ldk-server) node.

1. Create a macaroon with only these permissions: `payments:send`, `payments:read`, `utilities:read`. You can add a `time-before` expiry; the daily audit warns a week before it runs out.
2. Add to Vercel:

| Key | Value |
|-----|-------|
| `LDK_SERVER_URL` | `https://host:port` |
| `LDK_SERVER_MACAROON` | The macaroon, in hex |

Then pick how the site reaches the node:

- **Behind a proxy that requires a client certificate**: point `LDK_SERVER_URL` at the proxy, and set `LDK_SERVER_CLIENT_CERT` and `LDK_SERVER_CLIENT_KEY` (PEM). Set both or neither. Leave `LDK_SERVER_CA` unset.
- **Directly to the node** (for example a local test node): set `LDK_SERVER_CA` to the node's `tls.crt` (PEM). It becomes the only certificate trusted.

PEM values can be pasted with real line breaks, or as one line with `\n` between lines.

`LIGHTNING_NETWORK` is `bitcoin` by default. Set `regtest` only for a local test setup; it also lets the server reach local addresses.

**Keep a small float on the payout node.** The macaroon has no amount limit and can spend the node's whole balance, on-chain included, so treat it like the node's keys. The site caps every award at `maxAwardSats` and only pays invoices for exactly the award.

### Claimant DMs

The site tells claimants about their claims by nostr direct message.

1. Make a new nostr key just for these messages. Don't use your organization's main key.
2. Add its private key to Vercel as `NOSTR_DM_NSEC` (`nsec1...` or hex)

Messages go to each claimant's own DM relays. Without `NOSTR_DM_NSEC`, messages fail and each claim's timeline says so. `NOSTR_DM_RELAYS` (a comma-separated list) replaces the relay lists, for testing against a local relay.

## Program Settings: `content/portal.json`

Your program lives in this file. It ships with working defaults. A broken file fails the build with a message saying what's wrong.

| Field | What it sets | Default |
|-------|-------------|---------|
| `tracks` | The categories bounties sort into: `id` (lowercase letters, digits, dashes), `label`, optional `blurb`, and `lead` | Meetups, Businesses, Education, Reimbursements |
| `reviewers` | Who checks claims on a track with no lead | `"the organizers"` |
| `nodeLeadBudgetSats` | Sats a track lead may spend each quarter. `null` hides the budget. | `null` |
| `badges` | Badges people earn: `id`, `name`, `body`, and optional `earnedBy` | First Block, Regular, Node Lead, Patron |
| `meetupTopics` | Choices on the "request a meetup" form ("Something else" is always added) | Five beginner topics |
| `fundAmountsUsd` | Amounts offered on the fund-a-bounty page | `[50, 100, 250, 500]` |
| `maxAwardSats` | The most any single award can be. Checked before anything is paid. | `1000000` |
| `faqs` | Extra questions for the How it works page: `{ question, answer }` | `[]` |

**Tracks.** A track with a `blurb` is a program track, shown on `/get-involved/node-leads` with its lead. Set `lead` to the lead's name, or `null` while the track needs one. A track without a blurb (like `reimbursements`) only sorts bounties.

**Badges.** With `earnedBy: { "paidClaims": 5 }` the site works out who has earned the badge; add `"bounties": ["slug-1", "slug-2"]` to count only those bounties. Badges without `earnedBy` (Node Lead and Patron by default) are granted by hand.

## Public Pages

| Path | What |
|------|------|
| `/get-involved` | The board: numbers, the pool, latest claims, the quarter, most active contributors |
| `/get-involved/how-it-works` | Getting set up with a nostr app, the steps, the rules, FAQs, volunteer and meetup requests |
| `/get-involved/fund` | Fund an open bounty or suggest a new one, through Zaprite |
| `/get-involved/node-leads` | Program tracks, which need a lead, and the role |
| `/bounties` | All bounties, filter with `?track=` |
| `/bounties/<slug>` | One bounty and its Claim button |
| `/claims` | A signed-in claimant's own claims |
| `/contributors/<npub>` | A contributor's public page: only the claims they put their name on |
| `/ledger` | Paid bounties, manual entries, this quarter's board, top supporters |
| `/money` | Your finances from `content/financials.json` |
| `/volunteer` | Volunteer sign-up form |

## Admin Pages

| Path | What |
|------|------|
| `/admin/bounties` | Claims queue and bounty list |
| `/admin/bounties/new` | Post a bounty |
| `/admin/bounties/claims/<id>` | Review a claim |
| `/admin/bounties/ledger` | Manual ledger entries, top supporters, badges due, payouts this year |
| `/admin/bounties/requests` | Meetup requests |
| `/admin/volunteers` | Volunteer sign-ups, with CSV export |

## Running Bounties

### Posting

Bounties start empty. Post them at `/admin/bounties/new`. Each has a title, track, award in sats (or "up to" an amount), description, what counts as proof, and rules. You can also:

- Ask for a merchant, and lock a merchant once claimed (forever, or once per quarter)
- Ask for an amount, for reimbursements (the claim must include the receipt total)
- Limit the number of spots
- Name who funded it

To take a bounty down, close it. A bounty with claims can't be deleted.

### How a Claim Moves

1. **Claimed or in review.** Someone signs in and claims a bounty. With proof, it goes to **in review**. Without proof, it's **claimed** and held for 30 days while they gather proof. A claim keeps the award as it was when filed, even if you edit the bounty later.
2. **Expired.** A held claim with no proof after 30 days expires, and the spot reopens. So does a **needs info** claim whose deadline passes without an answer.
3. **Review.** A reviewer opens the claim at `/admin/bounties/claims/<id>`. Each action messages the claimant and is logged on the claim:
   - **Request info**: the claim goes to **needs info**. The claimant has at least 30 days to answer. Anything they send puts it back in review.
   - **Close**: with a reason
   - **Approve and pay**: see below

One person can hold one active claim per bounty. Bounties with spots stop taking claims when full.

### Paying a Claim

Every claim says where its sats go: a Lightning address, a receive-only NWC connection, or a BOLT12 offer. The claimant sets it on the claim form and can change it later.

1. Open the claim and click **Approve and pay**
2. Enter the code from your authenticator app. Each code pays once; five wrong codes lock paying for 15 minutes.
3. The site asks the destination for an invoice for exactly the award, checks it, and pays it once from the payout node. Nothing retries a payment on its own.
4. The claim becomes **paid**, with the payment proof shown to the claimant. If the node reports a failure, it goes back to **approved** (owed).

If the destination can't be paid, the claim stays **approved** and the claimant is asked to fix it. When they change it, you're notified; pay again.

**A payment the node has no record of** stays **paying**, and you're alerted once after 10 minutes. Check the node. If it's truly gone, **release** the payment (with your authenticator code and a note). The site watches released payments for three days and alerts you if one lands after all.

The daily `/api/cron/payouts` job settles payments in flight and audits the node: every payment it made in the last three days must belong to a claim. If the job stops for more than three days, run it by hand once it's back and compare the node's payments with your paid claims. The top alert, a payment for an attempt marked failed, means a claim may have been paid twice.

### Staff Accounts

Admins must have two-factor on, and the authenticator code is what authorizes money. So the admin panel can't create users, set passwords, sign in as someone else, or change anyone's email or two-factor. New staff sign up and verify by email. If someone loses their authenticator, the site owner resets it in the database.

## Claimants

A claimant is a nostr key; there's no email or password. People sign in with a browser extension (NIP-07) or a remote signer such as Amber, nsec.app or Primal. People without a key are sent to nsec.app. A sign-in lasts 30 days.

## Funding Bounties

`/get-involved/fund` lets supporters pay into a bounty, or suggest a new one, through Zaprite. Both arrive as paid-order alerts. Then:

- **Funding an existing bounty**: match the order to the bounty by hand and set **Funded by** on it
- **A new bounty idea**: the alert carries the idea. Post it as a bounty with the funder as its patron.

## Money Page Updates

`/money` reads `content/financials.json` when the site builds, so it changes on the next deploy. The [Content Guide](/docs?tab=content-guide) shows the file's shape.

1. After each quarter's books close, add one entry to `quarters`: `year`, `quarter`, `revenue`, `expenses`, `netAssetsEnd` (net assets at quarter end) and `closedOn` (`YYYY-MM-DD`). Whole dollars, cash basis, that quarter only.
2. The page adds up each year's quarters into a year-to-date figure marked unaudited. Quarters must run Q1, Q2, ... with no gaps, or the build fails.
3. When you file a year's annual return, set `filed` to its figures: `year`, `form` (e.g. `990-EZ`), `revenue`, `expenses`, `netAssetsEnd`, `filingUrl` (an `https://` link once public, or `null`) and `categories` (`{ label, percent }`, may be empty). That year's quarters then hide.
4. Use `yearNotes` for one sentence per year about anything unusual.

## Limits

- Badges are issued by hand on nostr (NIP-58). `/admin/bounties/ledger` lists who has earned one; mark it issued after you post it.
- Top supporters are added by hand, only for donors who asked to be listed.
- Proof files are public Vercel Blob links with random names: hard to guess, but not secret. The daily `/api/cron/proof-sweep` job deletes uploaded files no claim uses.

## Agent API

AI agents and scripts can read the board and claims queue and create or edit bounties. They can't move money. Create a key at `/admin/agent-keys`. The full reference is `docs/agent-bounties.md` in your project.

## Demo Data

To try the portal on your own machine, fill a **local** database with example bounties, claims and contributors:

```bash
POSTGRES_URL=postgresql://postgres@localhost:5432/meetup pnpm tsx scripts/seed-portal-demo.ts
```

It deletes existing claims first, so it refuses any database that isn't on your machine. Run `pnpm db:migrate` against that database first.
