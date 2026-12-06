import 'server-only'
import { cache } from 'react'
import { pool } from '@/lib/db'
import { SITE_TIMEZONE } from '@/lib/datetime'
import { getBoard, getPublicBountyBySlug, type BoardBounty } from './bounties'
import { getClaimById, type ClaimWithBounty } from './claims'
import {
  ACTIVE_CLAIM_STATUSES,
  HOLDS_SPOT,
  REVIEWING,
  badgeName,
  earnedBadges,
  type TrackId,
} from './config'
import { merchantName, sqlList, sqlPeriodStart } from './db-utils'
import { npubOf, pubkeyOf } from './npub'
import { hasText } from '@/lib/text'

/**
 * The read model behind the bounty explorer: the chain of blocks, the pool,
 * the claim feed, and the public bounty, claim and contributor pages.
 *
 * Every block is one bounty or one claim, drawn like a Bitcoin block.
 * Left of the divider: open bounties, held claims, claims in review.
 * Right of it: paid claims, one block each, numbered in payout order.
 *
 * Nothing here leaves the server with a payout destination or link. Names and
 * npubs show only for claimants who opted onto the ledger.
 */

export type BlockKind = 'open' | 'held' | 'review' | 'paid'

export interface Block {
  /** claim id, or "open:<slug>" for an open bounty */
  id: string
  kind: BlockKind
  slug: string
  title: string
  track: TrackId
  sats: number
  isMax: boolean
  /** what the block is labelled with: a short claim id, or the bounty's spots */
  label: string
  href: string
  /** paid: position in the chain, 1 = the first bounty ever paid */
  height: number | null
  /** the claimant's ledger name, or null for anonymous and open bounties */
  who: string | null
  contributorHref: string | null
  /** paid_at for paid claims, hold end for held ones */
  at: string | null
  /** open bounties: spots left, or null when it repeats without limit */
  spotsLeft: number | null
  /** the patron named on the bounty, if any */
  fundedBy: string | null
}

export interface FeedRow {
  id: string
  shortId: string
  href: string
  title: string
  sats: number
  kind: Exclude<BlockKind, 'open'>
}

export interface Leader {
  name: string
  href: string
  bounties: number
  sats: number
}

export interface Explorer {
  pending: Block[]
  chain: Block[]
  counts: { open: number; held: number; review: number; satsPaid: number }
  feed: FeedRow[]
  quarter: {
    label: string
    week: number
    weeks: number
    paid: number
    sats: number
    contributors: number
  }
  leaders: Leader[]
}

/** "b7e3c0…91c0": how a claim is shown, like a shortened txid. */
export function shortId(uuid: string): string {
  const hex = uuid.replace(/-/g, '')
  return `${hex.slice(0, 6)}…${hex.slice(-4)}`
}

export const claimHref = (slug: string, id: string) => `/bounties/${slug}/${id}`
/** A contributor's page is their npub. Linked only from claims they put their name on. */
export const contributorHref = (pubkey: string) => `/contributors/${npubOf(pubkey)}`

type ClaimKind = Exclude<BlockKind, 'open'>

/** How a claim in each status is drawn. Closed and expired claims aren't shown. */
function kindOf(status: string): ClaimKind | undefined {
  if (status === 'claimed') return 'held'
  if (status === 'paid') return 'paid'
  return REVIEWING.some((s) => s === status) ? 'review' : undefined
}

/** When a block's date is: payout for paid, hold end for held, none in review. */
function blockAt(kind: ClaimKind, r: { paid_at: string | null; hold_expires_at: string }) {
  if (kind === 'paid') return r.paid_at
  if (kind === 'held') return r.hold_expires_at
  return null
}

interface ClaimJoin {
  id: string
  status: string
  name: string
  pubkey: string
  show_on_ledger: boolean
  award_sats: number | null
  paid_at: string | null
  hold_expires_at: string
  slug: string
  title: string
  track: TrackId
  bounty_award: number
  award_is_max: boolean
  funded_by: string | null
  height: string | null
  /** when the claim last moved: paid, proof sent, or claimed */
  event_at: string
}

const CLAIM_JOIN = `
  SELECT c.id, c.status, c.name, c.pubkey, c.show_on_ledger, c.award_sats, c.paid_at, c.hold_expires_at,
         COALESCE(c.paid_at, c.submitted_at, c.created_at) AS event_at,
         b.slug, b.title, b.track, c.bounty_award_sats AS bounty_award, c.bounty_award_is_max AS award_is_max, b.funded_by,
         CASE WHEN c.status = 'paid' THEN ROW_NUMBER() OVER (PARTITION BY c.status = 'paid' ORDER BY c.paid_at, c.id) END AS height
    FROM bounty_claims c JOIN bounties b ON b.id = c.bounty_id`

/** A claim joined with its bounty: only those in a shown status (CLAIM_JOIN callers filter for them). */
function toBlock(r: ClaimJoin): Block {
  // Every query here selects shown statuses only; review is the safe drawing for anything else
  const kind = kindOf(r.status) ?? 'review'
  const named = r.show_on_ledger
  return {
    id: r.id,
    kind,
    slug: r.slug,
    title: r.title,
    track: r.track,
    sats: r.award_sats ?? r.bounty_award,
    isMax: kind !== 'paid' && r.award_is_max,
    label: shortId(r.id),
    href: claimHref(r.slug, r.id),
    height: hasText(r.height) ? Number(r.height) : null,
    who: named ? r.name : null,
    contributorHref: named ? contributorHref(r.pubkey) : null,
    at: blockAt(kind, r),
    spotsLeft: null,
    fundedBy: r.funded_by,
  }
}

function openBlock(b: BoardBounty): Block {
  const { spots } = b
  const left = spots === null ? null : spots - b.taken
  return {
    id: `open:${b.slug}`,
    kind: 'open',
    slug: b.slug,
    title: b.title,
    track: b.track,
    sats: b.award_sats,
    isMax: b.award_is_max,
    label: spots === null ? 'open' : `${spots - b.taken} of ${spots} spots`,
    href: `/bounties/${b.slug}`,
    height: null,
    who: null,
    contributorHref: null,
    at: null,
    spotsLeft: left,
    fundedBy: b.funded_by,
  }
}

/** Week of the current quarter in the site's timezone, 1-based, and how many weeks it has. */
function quarterWeek(now = new Date()): { label: string; week: number; weeks: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: SITE_TIMEZONE,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  )
  const y = Number(p.year),
    m = Number(p.month),
    d = Number(p.day)
  const qStartMonth = Math.floor((m - 1) / 3) * 3
  const start = Date.UTC(y, qStartMonth, 1),
    end = Date.UTC(y, qStartMonth + 3, 1),
    today = Date.UTC(y, m - 1, d)
  return {
    label: `Q${qStartMonth / 3 + 1} ${y}`,
    week: Math.floor((today - start) / (7 * 86_400_000)) + 1,
    weeks: Math.round((end - start) / (7 * 86_400_000)),
  }
}

function toFeedRow(r: ClaimJoin): FeedRow {
  const x = toBlock(r)
  return {
    id: x.id,
    shortId: x.label,
    href: x.href,
    title: x.title,
    sats: x.sats,
    kind: kindOf(r.status) ?? 'review',
  }
}

/** Everything the explorer pages show above and around a bounty. Cached per request: the layout and the landing page share it. */
export const getExplorer = cache(async (): Promise<Explorer> => {
  const chainLength = 24
  const board = await getBoard() // also expires lapsed holds
  const [paid, active, totals, quarter, leaders] = await Promise.all([
    pool.query<ClaimJoin>(
      `SELECT * FROM (${CLAIM_JOIN}) x WHERE status = 'paid' ORDER BY height DESC LIMIT $1`,
      [chainLength],
    ),
    pool.query<ClaimJoin>(
      `SELECT * FROM (${CLAIM_JOIN}) x WHERE status IN (${sqlList(ACTIVE_CLAIM_STATUSES)})
        ORDER BY status = 'claimed', COALESCE(hold_expires_at, now()) ASC`,
    ),
    pool.query<{ sats: string }>(
      `SELECT COALESCE(SUM(award_sats), 0)::bigint AS sats FROM bounty_claims WHERE status = 'paid'`,
    ),
    pool.query<{ paid: number; sats: string; contributors: number }>(
      `SELECT COUNT(*)::int AS paid, COALESCE(SUM(award_sats), 0)::bigint AS sats, COUNT(DISTINCT pubkey)::int AS contributors
         FROM bounty_claims WHERE status = 'paid' AND paid_at >= ${sqlPeriodStart('quarter')}`,
    ),
    pool.query<{ pubkey: string; name: string; bounties: number; sats: string }>(
      `SELECT pubkey, (array_agg(name ORDER BY paid_at DESC))[1] AS name,
              COUNT(*)::int AS bounties, SUM(award_sats)::bigint AS sats
         FROM bounty_claims
        WHERE status = 'paid' AND show_on_ledger AND paid_at >= ${sqlPeriodStart('quarter')}
        GROUP BY pubkey ORDER BY bounties DESC, sats DESC LIMIT 5`,
    ),
  ])

  const activeBlocks = active.rows.map(toBlock)
  const open = board
    .filter((b) => b.board_status === 'Open')
    .toSorted((a, b) => b.award_sats - a.award_sats)
  const chain = paid.rows.map(toBlock)
  const feed = [...active.rows, ...paid.rows.slice(0, 7)]
    .toSorted((a, b) => Date.parse(b.event_at) - Date.parse(a.event_at))
    .slice(0, 7)
    .map(toFeedRow)

  return {
    // nearest the divider first: closest to paying, then held, then open by size
    pending: [
      ...activeBlocks.filter((b) => b.kind === 'review'),
      ...activeBlocks.filter((b) => b.kind === 'held'),
      ...open.map(openBlock),
    ],
    chain,
    counts: {
      open: open.length,
      held: activeBlocks.filter((b) => b.kind === 'held').length,
      review: activeBlocks.filter((b) => b.kind === 'review').length,
      satsPaid: Number(totals.rows[0].sats),
    },
    feed,
    quarter: {
      ...quarterWeek(),
      paid: quarter.rows[0].paid,
      sats: Number(quarter.rows[0].sats),
      contributors: quarter.rows[0].contributors,
    },
    leaders: leaders.rows.map((l) => ({
      name: l.name,
      href: contributorHref(l.pubkey),
      bounties: l.bounties,
      sats: Number(l.sats),
    })),
  }
})

/* ── one bounty ── */

export interface PublicClaim {
  id: string
  shortId: string
  kind: Exclude<BlockKind, 'open'>
  sats: number
  height: number | null
  who: string | null
  contributorHref: string | null
  merchant: string | null
  claimedAt: string
  submittedAt: string | null
  paidAt: string | null
  holdUntil: string
  proofCount: number
  bounty: {
    slug: string
    title: string
    track: TrackId
    fundedBy: string | null
    isMax: boolean
    bountyAward: number
  }
}

async function heightOf(id: string): Promise<number | null> {
  const { rows } = await pool.query<{ height: string }>(
    `SELECT height FROM (${CLAIM_JOIN}) x WHERE id = $1 AND status = 'paid'`,
    [id],
  )
  const row = rows.at(0)
  return row ? Number(row.height) : null
}

function toPublic(
  c: ClaimWithBounty,
  height: number | null,
  fundedBy: string | null,
): PublicClaim | null {
  const kind = kindOf(c.status)
  if (kind === undefined) return null // closed and expired claims are not shown
  const named = c.show_on_ledger
  return {
    id: c.id,
    shortId: shortId(c.id),
    kind,
    sats: c.award_sats ?? c.bounty_award_sats,
    height,
    who: named ? c.name : null,
    contributorHref: named ? contributorHref(c.pubkey) : null,
    merchant: named ? merchantName(c.merchant) : null,
    claimedAt: c.created_at,
    submittedAt: c.submitted_at,
    paidAt: c.paid_at,
    holdUntil: c.hold_expires_at,
    proofCount: c.proof_files.length + c.proof_links.length,
    bounty: {
      slug: c.bounty_slug,
      title: c.bounty_title,
      track: c.bounty_track,
      fundedBy,
      isMax: c.bounty_award_is_max,
      bountyAward: c.bounty_award_sats,
    },
  }
}

/** A claim as anyone may see it, or null if it is not public. */
export async function getPublicClaim(slug: string, id: string): Promise<PublicClaim | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const c = await getClaimById(id)
  if (!c || c.bounty_slug !== slug) return null
  const bounty = await getPublicBountyBySlug(slug)
  return toPublic(c, await heightOf(id), bounty?.funded_by ?? null)
}

/** Claims on one bounty, newest first, as the public sees them. */
export async function getBountyClaims(slug: string): Promise<Block[]> {
  const { rows } = await pool.query<ClaimJoin>(
    `SELECT * FROM (${CLAIM_JOIN}) x WHERE slug = $1 AND status IN (${sqlList(HOLDS_SPOT)})
      ORDER BY COALESCE(paid_at, hold_expires_at) DESC LIMIT 50`,
    [slug],
  )
  return rows.map(toBlock)
}

/* ── one contributor ── */

export interface Contributor {
  name: string
  id: string
  sats: number
  paid: number
  active: number
  firstPaidAt: string | null
  badges: string[]
  /** cumulative sats after each payout, oldest first */
  history: { at: string; sats: number }[]
  claims: Block[]
}

/**
 * A contributor's page, by npub: only claims they put their name on. Someone
 * who never opted onto the ledger has no page, and claims they kept anonymous
 * never appear on it.
 */
export async function getContributor(npub: string): Promise<Contributor | null> {
  const pubkey = pubkeyOf(npub)
  if (!hasText(pubkey)) return null
  const { rows } = await pool.query<ClaimJoin>(
    `SELECT * FROM (${CLAIM_JOIN}) x WHERE pubkey = $1 AND show_on_ledger
        AND status IN (${sqlList(HOLDS_SPOT)})
      ORDER BY COALESCE(paid_at, hold_expires_at) DESC`,
    [pubkey],
  )
  if (rows.length === 0) return null
  const claims = rows.map(toBlock)
  const paid = claims.filter((c) => c.kind === 'paid').toReversed()
  let running = 0
  // A paid block's date is its payout, which a paid claim always has
  const history = paid.map((c) => ({ at: c.at ?? '', sats: (running += c.sats) }))
  const badges = earnedBadges(paid.map((c) => c.slug)).map(badgeName)

  return {
    name: rows[0].name,
    id: npub,
    sats: running,
    paid: paid.length,
    active: claims.length - paid.length,
    firstPaidAt: paid[0]?.at ?? null,
    badges,
    history,
    claims,
  }
}
