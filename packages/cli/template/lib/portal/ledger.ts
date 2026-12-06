import { pool } from '@/lib/db'
import { badgeName, earnedBadges, type BadgeId, type TrackId } from './config'
import { npubOf } from './npub'
import { SITE_TIMEZONE } from '@/lib/datetime'
import { merchantName, sqlPeriodStart } from './db-utils'

export interface LedgerRow {
  id: string
  date: string
  contributor: string
  what: string
  track: TrackId | null
  sats: number | null
  kind: 'time' | 'treasure'
  source: 'claim' | 'entry'
}

export interface QuarterLeader {
  track: TrackId
  contributor: string
  bounties: number
  sats: number
}

export interface Supporter {
  id: string
  display_name: string
  monthly_usd: number
}

export interface LedgerTotals {
  paid_bounties: number
  sats_paid: number
  contributors: number
}

/** A ledger row with the merchant's name, not its address, after the bounty's title. */
function toLedgerRow({ merchant, ...r }: LedgerRow & { merchant: string | null }): LedgerRow {
  const name = merchantName(merchant)
  return { ...r, what: name !== null ? `${r.what}: ${name}` : r.what }
}

/**
 * Public ledger: paid claims plus manual entries, newest first. Claimants
 * who unchecked "Show me on the public ledger" appear as "Anonymous" so the
 * spending stays visible without their name.
 */
export async function getLedger(limit = 200): Promise<LedgerRow[]> {
  const { rows } = await pool.query<LedgerRow & { merchant: string | null }>(
    `SELECT * FROM (
         SELECT c.id::text AS id, (c.paid_at AT TIME ZONE '${SITE_TIMEZONE}')::date::text AS date,
                CASE WHEN c.show_on_ledger THEN c.name ELSE 'Anonymous' END AS contributor,
                b.title AS what, c.merchant, b.track, c.award_sats AS sats,
                'time' AS kind, 'claim' AS source, c.paid_at AS sort_at
           FROM bounty_claims c JOIN bounties b ON b.id = c.bounty_id
          WHERE c.status = 'paid'
         UNION ALL
         SELECT e.id::text, e.entry_date::text, e.contributor, e.description, NULL, e.track, e.sats,
                e.kind, 'entry', e.entry_date::timestamptz + (e.created_at - date_trunc('day', e.created_at))
           FROM ledger_entries e
       ) l
       ORDER BY sort_at DESC
       LIMIT $1`,
    [limit],
  )
  return rows.map(toLedgerRow)
}

export async function getLedgerTotals(): Promise<LedgerTotals> {
  const { rows } = await pool.query<Omit<LedgerTotals, 'sats_paid'> & { sats_paid: string }>(
    `SELECT COUNT(*)::int AS paid_bounties,
              COALESCE(SUM(award_sats), 0)::bigint AS sats_paid,
              COUNT(DISTINCT pubkey)::int AS contributors
         FROM bounty_claims WHERE status = 'paid'`,
  )
  // bigint: a running total of sats outgrows INTEGER; pg returns it as a string
  return { ...rows[0], sats_paid: Number(rows[0].sats_paid) }
}

/** pg returns the bigint sum as a string. */
function toQuarterLeader(r: Omit<QuarterLeader, 'sats'> & { sats: string }): QuarterLeader {
  return { ...r, sats: Number(r.sats) }
}

/** Top three contributors per track this quarter. Named claims only. */
export async function getQuarterLeaders(): Promise<QuarterLeader[]> {
  const { rows } = await pool.query<Omit<QuarterLeader, 'sats'> & { sats: string }>(
    `SELECT track, contributor, bounties, sats FROM (
         SELECT b.track, (array_agg(c.name ORDER BY c.paid_at DESC))[1] AS contributor,
                COUNT(*)::int AS bounties, COALESCE(SUM(c.award_sats), 0)::bigint AS sats,
                ROW_NUMBER() OVER (PARTITION BY b.track ORDER BY COUNT(*) DESC, SUM(c.award_sats) DESC) AS rank
           FROM bounty_claims c JOIN bounties b ON b.id = c.bounty_id
          WHERE c.status = 'paid' AND c.show_on_ledger AND c.paid_at >= ${sqlPeriodStart('quarter')}
          GROUP BY b.track, c.pubkey
       ) ranked
       WHERE rank <= 3
       ORDER BY track, rank`,
  )
  return rows.map(toQuarterLeader)
}

export async function getTopSupporters(limit = 5): Promise<Supporter[]> {
  const { rows } = await pool.query<Supporter>(
    `SELECT id, display_name, monthly_usd FROM supporter_board
        ORDER BY monthly_usd DESC, created_at ASC LIMIT $1`,
    [limit],
  )
  return rows
}

/* ── Admin: manual ledger entries and the supporter board ── */

export interface LedgerEntryInput {
  entry_date: string
  contributor: string
  description: string
  track: TrackId | null
  sats: number | null
  kind: 'time' | 'treasure'
}

export type LedgerEntry = LedgerEntryInput & { id: string; created_at: string }

export async function listLedgerEntries(): Promise<LedgerEntry[]> {
  const { rows } = await pool.query<LedgerEntry>(
    `SELECT id, entry_date::text, contributor, description, track, sats, kind, created_at
       FROM ledger_entries ORDER BY entry_date DESC, created_at DESC LIMIT 500`,
  )
  return rows
}

export async function createLedgerEntry(
  input: LedgerEntryInput,
  userId: string,
): Promise<{ id: string }> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO ledger_entries (entry_date, contributor, description, track, sats, kind, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [
      input.entry_date,
      input.contributor,
      input.description,
      input.track,
      input.sats,
      input.kind,
      userId,
    ],
  )
  return rows[0]
}

export async function deleteLedgerEntry(id: string): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM ledger_entries WHERE id = $1`, [id])
  return (rowCount ?? 0) > 0
}

export async function listSupporters(): Promise<Supporter[]> {
  const { rows } = await pool.query<Supporter>(
    `SELECT id, display_name, monthly_usd FROM supporter_board ORDER BY monthly_usd DESC, created_at ASC`,
  )
  return rows
}

export async function createSupporter(
  display_name: string,
  monthly_usd: number,
): Promise<{ id: string }> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO supporter_board (display_name, monthly_usd) VALUES ($1, $2) RETURNING id`,
    [display_name, monthly_usd],
  )
  return rows[0]
}

export async function deleteSupporter(id: string): Promise<boolean> {
  const { rowCount } = await pool.query(`DELETE FROM supporter_board WHERE id = $1`, [id])
  return (rowCount ?? 0) > 0
}

/* ── Admin: badges due and year-to-date payouts ── */

export interface BadgeDue {
  npub: string
  name: string
  badge: BadgeId
  badge_name: string
}

/**
 * Badges earned from paid claims that nobody has marked issued yet.
 * Issue each on nostr (NIP-58) from the organization's key, then mark it issued.
 */
export async function getBadgesDue(): Promise<BadgeDue[]> {
  const { rows } = await pool.query<{
    pubkey: string
    name: string
    slugs: string[]
    issued: string[] | null
  }>(
    `WITH paid AS (
       SELECT c.pubkey,
              (array_agg(c.name ORDER BY c.paid_at DESC))[1] AS name,
              array_agg(b.slug) AS slugs
         FROM bounty_claims c JOIN bounties b ON b.id = c.bounty_id
        WHERE c.status = 'paid'
        GROUP BY c.pubkey
     )
     SELECT p.*, (SELECT array_agg(a.badge) FROM badge_awards a WHERE a.pubkey = p.pubkey) AS issued
       FROM paid p`,
  )

  return rows.flatMap((r) => {
    const issued = new Set(r.issued ?? [])
    return earnedBadges(r.slugs)
      .filter((badge) => !issued.has(badge))
      .map((badge) => ({
        npub: npubOf(r.pubkey),
        name: r.name,
        badge,
        badge_name: badgeName(badge),
      }))
  })
}

export async function markBadgeIssued(pubkey: string, badge: string, userId: string) {
  await pool.query(
    `INSERT INTO badge_awards (pubkey, badge, issued_by) VALUES ($1, $2, $3)
     ON CONFLICT (pubkey, badge) DO NOTHING`,
    [pubkey, badge, userId],
  )
}

export interface PayoutTotal {
  npub: string
  name: string
  bounties: number
  sats: number
}

/**
 * Sats paid per person this calendar year, in the site's timezone like the
 * books. Bounties are volunteer awards, but large totals may need a 1099:
 * check with your accountant.
 */
export async function getPayoutTotalsThisYear(): Promise<PayoutTotal[]> {
  const { rows } = await pool.query<{
    pubkey: string
    name: string
    bounties: number
    sats: string
  }>(
    `SELECT pubkey, (array_agg(name ORDER BY paid_at DESC))[1] AS name,
            COUNT(*)::int AS bounties, COALESCE(SUM(award_sats), 0)::bigint AS sats
       FROM bounty_claims
      WHERE status = 'paid' AND paid_at >= ${sqlPeriodStart('year')}
      GROUP BY pubkey
      ORDER BY sats DESC`,
  )
  return rows.map((r) => ({
    npub: npubOf(r.pubkey),
    name: r.name,
    bounties: r.bounties,
    sats: Number(r.sats),
  }))
}
