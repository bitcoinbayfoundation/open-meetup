/**
 * Fills a LOCAL database with a believable Get Involved portal: a set of
 * example bounties, two quarters of paid claims, claims held and in review,
 * a patron-funded bounty, and a handful of contributors (some named on the
 * ledger, some anonymous). The end-to-end tests file claims on these example
 * bounties, so run it before them.
 *
 *   POSTGRES_URL=postgresql://postgres@localhost:5432/meetup pnpm tsx scripts/seed-portal-demo.ts
 *
 * It deletes every claim first, so it refuses any host that is not this machine.
 * Needs migrations applied (pnpm db:migrate). Names, merchants and keys are made up.
 */
import { Client } from 'pg'
import { createHash } from 'node:crypto'
import { getPublicKey } from 'nostr-tools/pure'
import { isTrackId } from '../lib/portal/config'
import { merchantKey, merchantNameKey } from '../lib/portal/db-utils'
import { inSequence } from '../lib/sequence'

/** A made-up person's pubkey, the same on every run. */
const demoPubkey = (name: string) =>
  getPublicKey(createHash('sha256').update(`portal-demo:${name}`).digest())

const configuredUrl = process.env.POSTGRES_URL
if (!configuredUrl) throw new Error('Set POSTGRES_URL to a local database')
const url: string = configuredUrl
const host = new URL(url).hostname
if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
  throw new Error(
    `Refusing to seed ${host}: this script deletes claims and only runs against localhost`,
  )
}

const DAY = 86_400_000
const now = Date.now()
const at = (daysAgo: number, hour = 15) => new Date(now - daysAgo * DAY + (hour - 12) * 3_600_000)

/** A fixed sequence, so every run seeds the same history. */
let state = 7
const rand = () => (state = (state * 48271) % 2147483647) / 2147483647
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]

const PEOPLE = [
  { name: 'alice satoshi', named: true },
  { name: 'satsplaining', named: true },
  { name: 'hodl hannah', named: true },
  { name: 'orange pill otto', named: true },
  { name: 'pleb pete', named: true },
  { name: 'stacker sam', named: false },
  { name: 'quiet coder', named: false },
] as const

const MERCHANTS = [
  'Corner Pizza, 123 Main St',
  'Morning Roasters, 410 1st Ave',
  'Spoke Bikes, 22 Oak St',
  'Harbor Brewing, 1133 Elm Ave',
  'Page Turner Books, 214 Market St',
  'Night Owl Cafe, 2117 Pine St',
  'Sunny Tacos, 655 Main St',
  'Lakeside Rentals, 600 2nd Ave',
  'Groove Records, 1518 Park Ave',
  'Hilltop Bakery, 1601 7th Ave',
]

const BOUNTY_COLUMNS = [
  'slug',
  'title',
  'track',
  'award_sats',
  'award_is_max',
  'description',
  'proof',
  'rules',
  'asks_merchant',
  'merchant_window',
  'asks_amount',
  'sort_order',
] as const

type ExampleBounty = Record<(typeof BOUNTY_COLUMNS)[number], string | number | boolean>

/** Their tracks are the default ones in content/portal.json. */
const EXAMPLE_BOUNTIES: ExampleBounty[] = [
  {
    slug: 'onboard-a-merchant',
    title: 'Onboard a merchant',
    track: 'businesses',
    award_sats: 50_000,
    award_is_max: false,
    description:
      "Get a local business that doesn't take bitcoin to accept it at the register. Point them to us and we'll help them set up.",
    proof: 'Their listing on btcmap.org and a photo of a sale at the register.',
    rules: 'One award per business. Repeatable.',
    asks_merchant: true,
    merchant_window: 'ever',
    asks_amount: false,
    sort_order: 10,
  },
  {
    slug: 'verify-a-map-listing',
    title: 'Verify a map listing',
    track: 'businesses',
    award_sats: 5_000,
    award_is_max: false,
    description:
      "Visit a merchant on the map and confirm they still take bitcoin. If they've stopped, flag it so the map stays honest.",
    proof: 'A photo at the register, and the listing marked verified (or flagged) on btcmap.org.',
    rules: 'Once per merchant per quarter.',
    asks_merchant: true,
    merchant_window: 'quarter',
    asks_amount: false,
    sort_order: 20,
  },
  {
    slug: 'bring-three-first-timers',
    title: 'Bring three first-timers',
    track: 'meetups',
    award_sats: 15_000,
    award_is_max: false,
    description:
      'Bring three people to a meetup who have never been to one. They check in at the door and name you as the person who brought them.',
    proof: 'Door check-in. Nothing to upload.',
    rules: 'Repeatable, once per event.',
    asks_merchant: false,
    merchant_window: 'ever',
    asks_amount: false,
    sort_order: 30,
  },
  {
    slug: 'work-the-door',
    title: 'Work the door',
    track: 'meetups',
    award_sats: 10_000,
    award_is_max: false,
    description:
      'Run check-in at a meetup. Greet people, tally first-timers, and note who brought them.',
    proof: 'The organizers confirm.',
    rules: 'One person per event.',
    asks_merchant: false,
    merchant_window: 'ever',
    asks_amount: false,
    sort_order: 40,
  },
  {
    slug: 'event-crew',
    title: 'Event crew',
    track: 'meetups',
    award_sats: 20_000,
    award_is_max: false,
    description: 'Setup and teardown for the bigger events.',
    proof: 'The organizers confirm.',
    rules: 'Posted per event with the number of spots.',
    asks_merchant: false,
    merchant_window: 'ever',
    asks_amount: false,
    sort_order: 50,
  },
  {
    slug: 'host-a-meetup',
    title: 'Host a meetup',
    track: 'meetups',
    award_sats: 40_000,
    award_is_max: false,
    description: "Host a meetup somewhere we don't have one yet.",
    proof: 'The event on our calendar and 8 or more people checked in.',
    rules: 'Repeatable.',
    asks_merchant: false,
    merchant_window: 'ever',
    asks_amount: false,
    sort_order: 60,
  },
  {
    slug: 'supplies-reimbursement',
    title: 'Supplies reimbursement',
    track: 'reimbursements',
    award_sats: 250_000,
    award_is_max: true,
    description: "Posters, stickers, signage. If it helps us show up somewhere, we'll cover it.",
    proof: 'Receipt and a photo of the supplies in use.',
    rules: 'Up to 250,000 sats per request. One open request at a time.',
    asks_merchant: false,
    merchant_window: 'ever',
    asks_amount: true,
    sort_order: 70,
  },
]

const unknownTracks = EXAMPLE_BOUNTIES.filter((b) => !isTrackId(b.track))
if (unknownTracks.length > 0)
  throw new Error(
    `content/portal.json has no track for: ${unknownTracks.map((b) => `${String(b.slug)} (${String(b.track)})`).join(', ')}`,
  )

/** Posts each example bounty open, putting back anything a test or an admin changed. */
async function postExampleBounties(db: Client) {
  const columns = BOUNTY_COLUMNS.join(', ')
  const values = BOUNTY_COLUMNS.map((_, i) => `$${i + 1}`).join(', ')
  const updates = BOUNTY_COLUMNS.map((c) => `${c} = EXCLUDED.${c}`).join(', ')
  await inSequence(EXAMPLE_BOUNTIES, (b) =>
    db.query(
      `INSERT INTO bounties (${columns}, status) VALUES (${values}, 'open')
       ON CONFLICT (slug) DO UPDATE SET ${updates},
         status = 'open', spots = NULL, funded_by = NULL, updated_at = now()`,
      BOUNTY_COLUMNS.map((c) => b[c]),
    ),
  )
}

/** How often each bounty gets paid: weighted so the chain looks like real work. */
const MIX = [
  ['verify-a-map-listing', 10],
  ['onboard-a-merchant', 7],
  ['work-the-door', 8],
  ['bring-three-first-timers', 3],
  ['host-a-meetup', 3],
  ['event-crew', 4],
  ['supplies-reimbursement', 3],
] as const

async function main() {
  const db = new Client({
    connectionString: url,
    ssl: url.includes('sslmode=') ? { rejectUnauthorized: false } : undefined,
  })
  await db.connect()
  try {
    await postExampleBounties(db)
    const { rows: bounties } = await db.query<{
      id: string
      slug: string
      award_sats: number
      award_is_max: boolean
      asks_merchant: boolean
    }>(`SELECT id, slug, award_sats, award_is_max, asks_merchant FROM bounties`)
    const bySlug = new Map(bounties.map((b) => [b.slug, b]))

    await db.query('BEGIN')
    await db.query(`DELETE FROM payout_attempts; DELETE FROM bounty_claims`)
    await db.query(
      `UPDATE bounties SET funded_by = 'Morning Roasters' WHERE slug = 'onboard-a-merchant'`,
    )

    const weighted = MIX.flatMap(([slug, n]) => Array<string>(n).fill(slug))
    let merchantIndex = 0
    let payout = 0

    async function claim(slug: string, status: 'paid' | 'in_review' | 'claimed', daysAgo: number) {
      const b = bySlug.get(slug)
      if (b === undefined) throw new Error(`Unknown bounty slug: ${slug}`)
      const who = pick(PEOPLE)
      const merchant = b.asks_merchant ? MERCHANTS[merchantIndex++ % MERCHANTS.length] : null
      const award = b.award_is_max ? 20_000 + Math.round(rand() * 12) * 5_000 : b.award_sats
      const claimed = at(daysAgo + 6 + Math.round(rand() * 6))
      const submitted = status === 'claimed' ? null : at(daysAgo + 2)
      const paidAt = status === 'paid' ? at(daysAgo, 10 + Math.round(rand() * 8)) : null
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO bounty_claims
           (bounty_id, pubkey, name, merchant, merchant_key, merchant_name_key, amount_requested,
            proof_links, show_on_ledger, status, hold_expires_at, submitted_at, award_sats,
            paid_at, created_at, updated_at, reviewed_at, bounty_award_sats, bounty_award_is_max)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $15, $14, $16, $17)
         RETURNING id`,
        [
          b.id,
          demoPubkey(who.name),
          who.name,
          merchant,
          merchant ? merchantKey(merchant) : null,
          merchant ? merchantNameKey(merchant) : null,
          b.award_is_max ? (award / 1000).toFixed(2) : null,
          submitted ? [`https://btcmap.org/merchant/${slug}-${daysAgo}`] : [],
          who.named,
          status,
          new Date(claimed.getTime() + 30 * DAY),
          submitted,
          status === 'paid' ? award : null,
          paidAt,
          claimed,
          b.award_sats,
          b.award_is_max,
        ],
      )
      await db.query(
        `INSERT INTO bounty_claim_events (claim_id, action, actor, created_at) VALUES ($1, 'claimed', 'claimant', $2)`,
        [rows[0].id, claimed],
      )
      // A paid claim always has the payment that paid it
      if (status === 'paid') {
        const hash = createHash('sha256').update(`portal-demo-payment:${++payout}`).digest('hex')
        await db.query(
          `INSERT INTO payout_attempts (id, claim_id, actor, award_sats, destination_rev, destination_label, target, bolt11_hash, provider_payment_id, state, created_at, finished_at)
           VALUES (gen_random_uuid(), $1, 'demo', $2, 0, 'demo@wallet.example', $3, $4, $4, 'succeeded', $5, $5)`,
          [rows[0].id, award, { rail: 'bolt11', invoice: 'lnbc-demo', hash }, hash, paidAt],
        )
      }
    }

    // two quarters of payouts, a little busier lately
    await inSequence(
      Array.from({ length: 46 }, (_, i) => i),
      (i) => claim(pick(weighted), 'paid', Math.round(170 * Math.pow(i / 46, 1.3)) + 1),
    )
    // work in flight
    await inSequence(['supplies-reimbursement', 'verify-a-map-listing', 'work-the-door'], (slug) =>
      claim(slug, 'in_review', 1),
    )
    await inSequence(
      ['onboard-a-merchant', 'event-crew', 'bring-three-first-timers', 'verify-a-map-listing'],
      (slug) => claim(slug, 'claimed', 2),
    )

    await db.query('COMMIT')
    const { rows: summary } = await db.query(
      `SELECT status, COUNT(*)::int AS n, COALESCE(SUM(award_sats), 0)::int AS sats FROM bounty_claims GROUP BY status ORDER BY status`,
    )
    console.table(summary)
  } catch (err) {
    await db.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    await db.end()
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
