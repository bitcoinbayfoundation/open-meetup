import { cache } from 'react'
import { revalidatePath } from 'next/cache'
import { pool } from '@/lib/db'
import { log } from '@/lib/logger'
import {
  HOLDS_SPOT,
  MAX_AWARD_SATS,
  REVIEWING,
  TRACK_IDS,
  isTrackId,
  type BoardStatus,
  type TrackId,
} from './config'
import { slugify, sqlList } from './db-utils'
import { hasText } from '@/lib/text'

const logger = log('portal/bounties')

export const BOUNTY_STATUSES = ['draft', 'open', 'closed'] as const
export type BountyStatus = (typeof BOUNTY_STATUSES)[number]

const isBountyStatus = (v: unknown): v is BountyStatus => BOUNTY_STATUSES.some((s) => s === v)

export interface BountyRow {
  id: string
  slug: string
  title: string
  track: TrackId
  award_sats: number
  award_is_max: boolean
  description: string
  proof: string
  rules: string
  asks_merchant: boolean
  merchant_window: 'ever' | 'quarter'
  asks_amount: boolean
  spots: number | null
  funded_by: string | null
  status: BountyStatus
  sort_order: number
  created_at: string
  updated_at: string
}

export interface BountyCounts {
  /** active (claimed, in review, needs info) plus paid: what fills a spot */
  taken: number
  claimed: number
  in_review: number
  paid: number
  /** sats paid out on this bounty so far */
  paid_sats: number
}

export interface BoardBounty extends BountyRow, BountyCounts {
  board_status: BoardStatus
}

export type BountyInput = Omit<BountyRow, 'id' | 'created_at' | 'updated_at'>

/** Marks every portal page stale so changes show without a deploy. */
export function revalidateBountyPages(slug?: string) {
  const paths = ['/get-involved', '/bounties', '/ledger']
  if (hasText(slug)) paths.push(`/bounties/${slug}`)
  for (const path of paths) {
    try {
      revalidatePath(path)
    } catch (err) {
      // Outside a request (scripts, tests) there is no cache to mark; pages also revalidate every 60 s
      logger.warn('revalidatePath skipped', { path, err })
    }
  }
}

function boardStatus(
  b: BountyRow,
  c: Pick<BountyCounts, 'taken' | 'claimed' | 'in_review'>,
): BoardStatus {
  if (b.status === 'closed') return 'Closed'
  if (b.spots !== null && c.taken >= b.spots) {
    if (c.claimed > 0) return 'Claimed'
    if (c.in_review > 0) return 'In review'
    return 'Paid'
  }
  return 'Open'
}

const COUNTS_SQL = `
  COUNT(c.id) FILTER (WHERE c.status IN (${sqlList(HOLDS_SPOT)}))::int AS taken,
  COUNT(c.id) FILTER (WHERE c.status = 'claimed')::int AS claimed,
  COUNT(c.id) FILTER (WHERE c.status IN (${sqlList(REVIEWING)}))::int AS in_review,
  COUNT(c.id) FILTER (WHERE c.status = 'paid')::int AS paid,
  COALESCE(SUM(c.award_sats) FILTER (WHERE c.status = 'paid'), 0)::bigint AS paid_sats`

/** A bounty with its claim counts, as COUNTS_SQL reads it. pg returns bigint as a string. */
type CountedRow = BountyRow & Omit<BountyCounts, 'paid_sats'> & { paid_sats: string }

function toBoard(row: CountedRow): BoardBounty {
  return {
    ...row,
    paid_sats: Number(row.paid_sats),
    board_status: boardStatus(row, row),
  }
}

/**
 * Claims that ran out of time reopen their spot on their own: a hold past its
 * 30 days with no proof, and a needs-info claim whose question went
 * unanswered by its deadline (hold_expires_at, pushed out when asked). Runs
 * before reads that show availability, so no cron is needed.
 */
export async function expireStaleClaims(): Promise<number> {
  const { rows } = await pool.query<{ id: string; was: 'claimed' | 'needs_info' }>(
    `WITH stale AS (
       SELECT id, status FROM bounty_claims
        WHERE status IN ('claimed', 'needs_info') AND hold_expires_at < now()
        FOR UPDATE SKIP LOCKED
     )
     UPDATE bounty_claims c
        SET status = 'expired', updated_at = now(), payout_destination = NULL, payout_destination_label = NULL
       FROM stale
      WHERE c.id = stale.id
      RETURNING c.id, stale.status AS was`,
  )
  if (rows.length > 0) {
    await pool.query(
      `INSERT INTO bounty_claim_events (claim_id, action, actor, note)
       SELECT id, 'expired', 'system',
              CASE WHEN was = 'claimed' THEN 'Hold ended with no proof; bounty reopened'
                   ELSE 'No answer to the reviewer by the deadline; bounty reopened' END
         FROM unnest($1::uuid[], $2::text[]) AS t(id, was)`,
      [rows.map((r) => r.id), rows.map((r) => r.was)],
    )
    logger.info('expired stale claims', { count: rows.length })
  }
  return rows.length
}

/* ── Public reads ── */

export async function getBoard(): Promise<BoardBounty[]> {
  await expireStaleClaims()
  const { rows } = await pool.query<CountedRow>(
    `SELECT b.*, ${COUNTS_SQL}
       FROM bounties b
       LEFT JOIN bounty_claims c ON c.bounty_id = b.id
      WHERE b.status <> 'draft'
      GROUP BY b.id
      ORDER BY b.sort_order ASC, b.created_at ASC`,
  )
  return rows.map(toBoard)
}

/** Cached per request: generateMetadata and the page share one query. */
export const getPublicBountyBySlug = cache(async (slug: string): Promise<BoardBounty | null> => {
  const board = await getBoard()
  return board.find((b) => b.slug === slug) ?? null
})

/* ── Admin reads ── */

export async function getAllBounties(): Promise<BoardBounty[]> {
  await expireStaleClaims()
  const { rows } = await pool.query<CountedRow>(
    `SELECT b.*, ${COUNTS_SQL}
       FROM bounties b
       LEFT JOIN bounty_claims c ON c.bounty_id = b.id
      GROUP BY b.id
      ORDER BY b.status = 'draft' DESC, b.sort_order ASC, b.created_at ASC`,
  )
  return rows.map(toBoard)
}

export async function getBountyById(id: string): Promise<BountyRow | null> {
  const { rows } = await pool.query<BountyRow>(`SELECT * FROM bounties WHERE id = $1`, [id])
  return rows[0] ?? null
}

export async function getBountyBySlug(slug: string): Promise<BountyRow | null> {
  const { rows } = await pool.query<BountyRow>(`SELECT * FROM bounties WHERE slug = $1`, [slug])
  return rows[0] ?? null
}

/* ── Writes (admin and agent) ── */

const EDITABLE: (keyof BountyInput)[] = [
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
  'spots',
  'funded_by',
  'status',
  'sort_order',
]

/** A bounty body as sent: any of the editable fields, not yet checked. */
export type BountyBody = { [K in keyof BountyInput]?: unknown }

/** Where the field readers below put what they find. */
interface BountyReader {
  body: BountyBody
  partial: boolean
  errors: string[]
  has: (k: keyof BountyInput) => boolean
  set: <K extends keyof BountyInput>(k: K, v: BountyInput[K]) => void
}

function readText(
  r: BountyReader,
  k: 'title' | 'description' | 'proof' | 'rules',
  max: number,
  required = false,
) {
  if (!r.has(k)) {
    if (required && !r.partial) r.errors.push(`${k} is required`)
    return
  }
  const v = r.body[k]
  if (typeof v !== 'string') return r.errors.push(`${k} must be a string`)
  const t = v.trim()
  if (required && t === '') return r.errors.push(`${k} is required`)
  if (t.length > max) return r.errors.push(`${k} must be ${max} characters or fewer`)
  r.set(k, t)
}

function readBool(r: BountyReader, k: 'award_is_max' | 'asks_merchant' | 'asks_amount') {
  if (!r.has(k)) return
  const v = r.body[k]
  if (typeof v === 'boolean') r.set(k, v)
  else if (v === 'true' || v === 'false') r.set(k, v === 'true')
  else r.errors.push(`${k} must be true or false`)
}

// Postgres INTEGER tops out here; anything larger is a typo and would be a 500
function readInt(
  r: BountyReader,
  k: 'award_sats' | 'spots' | 'sort_order',
  opts: { min: number; max?: number; nullable?: boolean; required?: boolean },
) {
  const max = opts.max ?? 2_147_483_647
  if (!r.has(k)) {
    if (opts.required === true && !r.partial) r.errors.push(`${k} is required`)
    return
  }
  const v = r.body[k]
  if ((v === null || v === '') && opts.nullable === true) {
    r.set(k, null)
    return
  }
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isInteger(n) || n < opts.min || n > max) {
    return r.errors.push(
      `${k} must be a whole number from ${opts.min} to ${max.toLocaleString('en-US')}`,
    )
  }
  r.set(k, n)
}

/** track, status and merchant_window: one of a fixed list. */
function readChoices(r: BountyReader) {
  const { body } = r
  if (r.has('track')) {
    if (isTrackId(body.track)) r.set('track', body.track)
    else r.errors.push(`track must be one of: ${TRACK_IDS.join(', ')}`)
  } else if (!r.partial) r.errors.push('track is required')

  if (r.has('status')) {
    if (isBountyStatus(body.status)) r.set('status', body.status)
    else r.errors.push('status must be draft, open, or closed')
  }
  if (r.has('merchant_window')) {
    if (body.merchant_window === 'ever' || body.merchant_window === 'quarter')
      r.set('merchant_window', body.merchant_window)
    else r.errors.push('merchant_window must be ever or quarter')
  }
}

/** funded_by and slug: free text, cleaned up. */
function readNames(r: BountyReader) {
  const { body } = r
  if (r.has('funded_by')) {
    const v = body.funded_by
    if (v === null || v === '') r.set('funded_by', null)
    else if (typeof v === 'string' && v.trim().length <= 80) r.set('funded_by', v.trim())
    else r.errors.push('funded_by must be a name of 80 characters or fewer')
  }
  if (r.has('slug')) {
    const s = typeof body.slug === 'string' ? slugify(body.slug) : ''
    if (s === '') r.errors.push('slug must contain letters or numbers')
    else r.set('slug', s)
  }
}

/**
 * Validates a bounty body. `partial` (PATCH) skips required checks.
 * Returns only the fields that were sent.
 */
export function parseBountyInput(
  body: BountyBody,
  partial: boolean,
): { fields: Partial<BountyInput>; errors: string[] } {
  const fields: Partial<BountyInput> = {}
  const errors: string[] = []
  const r: BountyReader = {
    body,
    partial,
    errors,
    has: (k) => Object.prototype.hasOwnProperty.call(body, k),
    set: (k, v) => {
      fields[k] = v
    },
  }

  readText(r, 'title', 120, true)
  readText(r, 'description', 2000)
  readText(r, 'proof', 1000)
  readText(r, 'rules', 1000)
  readInt(r, 'award_sats', { min: 1, max: MAX_AWARD_SATS, required: true })
  readInt(r, 'spots', { min: 1, nullable: true })
  readInt(r, 'sort_order', { min: 0 })
  readBool(r, 'award_is_max')
  readBool(r, 'asks_merchant')
  readBool(r, 'asks_amount')
  readChoices(r)
  readNames(r)

  return { fields, errors }
}

/** `base`, or `base-2`, `base-3`… : the first no other bounty uses. */
async function uniqueSlug(base: string, excludeId?: string, n = 1): Promise<string> {
  const slug = n === 1 ? base : `${base}-${n}`
  const exclude = hasText(excludeId)
  const { rows } = await pool.query(
    exclude
      ? `SELECT 1 FROM bounties WHERE slug = $1 AND id <> $2`
      : `SELECT 1 FROM bounties WHERE slug = $1`,
    exclude ? [slug, excludeId] : [slug],
  )
  if (rows.length === 0) return slug
  return uniqueSlug(base, excludeId, n + 1)
}

export async function createBounty(fields: Partial<BountyInput>): Promise<BountyRow> {
  const slug = await uniqueSlug(fields.slug ?? slugify(fields.title ?? 'bounty'))
  const data: Partial<BountyInput> = { ...fields, slug }
  const keys = EDITABLE.filter((k) => data[k] !== undefined)
  const { rows } = await pool.query<BountyRow>(
    `INSERT INTO bounties (${keys.join(', ')})
     VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})
     RETURNING *`,
    keys.map((k) => data[k]),
  )
  revalidateBountyPages(rows[0].slug)
  return rows[0]
}

export async function updateBounty(
  id: string,
  fields: Partial<BountyInput>,
): Promise<BountyRow | null> {
  const before = await getBountyById(id)
  if (!before) return null
  const data = { ...fields }
  if (hasText(data.slug) && data.slug !== before.slug) data.slug = await uniqueSlug(data.slug, id)
  const keys = EDITABLE.filter((k) => data[k] !== undefined)
  if (keys.length === 0) return before
  const { rows } = await pool.query<BountyRow>(
    `UPDATE bounties
        SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [id, ...keys.map((k) => data[k])],
  )
  revalidateBountyPages(before.slug)
  if (rows[0].slug !== before.slug) revalidateBountyPages(rows[0].slug)
  return rows[0]
}

/** Deletes a bounty with no claims. One with claims must be closed instead. */
export async function deleteBounty(id: string): Promise<'deleted' | 'not_found' | 'has_claims'> {
  const bounty = await getBountyById(id)
  if (!bounty) return 'not_found'
  const { rows } = await pool.query(`SELECT 1 FROM bounty_claims WHERE bounty_id = $1 LIMIT 1`, [
    id,
  ])
  if (rows.length > 0) return 'has_claims'
  await pool.query(`DELETE FROM bounties WHERE id = $1`, [id])
  revalidateBountyPages(bounty.slug)
  return 'deleted'
}
