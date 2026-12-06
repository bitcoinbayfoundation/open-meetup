import type { PoolClient } from 'pg'
import { pool } from '@/lib/db'
import { log } from '@/lib/logger'
import {
  ACTIVE_CLAIM_STATUSES,
  DESTINATION_EDITABLE,
  HOLD_DAYS,
  HOLDS_SPOT,
  PROOF_EDITABLE,
  type ClaimStatus,
  type TrackId,
} from './config'
import { expireStaleClaims, revalidateBountyPages, type BountyRow } from './bounties'
import { merchantKey, merchantNameKey, sqlList, sqlPeriodStart } from './db-utils'
import { hasText } from '@/lib/text'

const logger = log('portal/claims')

/** Limits across every proof submission on one claim */
const MAX_TOTAL_LINKS = 30
const MAX_TOTAL_FILES = 24
const MAX_NOTES = 8000

export interface ProofFile {
  url: string
  name: string
  type: string
}

export interface ClaimRow {
  id: string
  bounty_id: string
  /** the claimant's nostr pubkey, 64 hex */
  pubkey: string
  name: string
  merchant: string | null
  merchant_key: string | null
  merchant_name_key: string | null
  amount_requested: string | null
  proof_links: string[]
  proof_files: ProofFile[]
  notes: string | null
  show_on_ledger: boolean
  status: ClaimStatus
  hold_expires_at: string
  submitted_at: string | null
  review_note: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  award_sats: number | null
  /** the bounty's award as posted when this claim was filed: what it's checked and paid against */
  bounty_award_sats: number
  bounty_award_is_max: boolean
  /** sealed; open it only through lib/portal/destination.ts */
  payout_destination: string | null
  payout_destination_label: string | null
  payout_destination_rev: number
  paid_at: string | null
  created_at: string
  updated_at: string
}

/** A claim joined with the bounty fields every view needs. */
export interface ClaimWithBounty extends ClaimRow {
  bounty_slug: string
  bounty_title: string
  bounty_track: TrackId
}

export interface ClaimEvent {
  id: string
  claim_id: string
  action: string
  actor: string
  note: string | null
  created_at: string
}

const SELECT_WITH_BOUNTY = `
  SELECT c.*, b.slug AS bounty_slug, b.title AS bounty_title, b.track AS bounty_track
    FROM bounty_claims c
    JOIN bounties b ON b.id = c.bounty_id`

export async function logClaimEvent(
  claimId: string,
  action: string,
  actor: { id?: string | null; label: string },
  note?: string | null,
): Promise<void> {
  await pool.query(
    `INSERT INTO bounty_claim_events (claim_id, action, actor_id, actor, note) VALUES ($1, $2, $3, $4, $5)`,
    [claimId, action, actor.id ?? null, actor.label, note ?? null],
  )
}

/* ── Create (public claim form) ── */

export interface NewClaimInput {
  /** made by the caller, because the sealed destination binds it */
  id: string
  slug: string
  pubkey: string
  /** sealed payout destination and its label */
  destination: { sealed: string; label: string }
  name: string
  merchant: string | null
  amount_requested: string | null
  proof_links: string[]
  proof_files: ProofFile[]
  notes: string | null
  show_on_ledger: boolean
}

export type CreateClaimResult =
  | { ok: true; claim: ClaimWithBounty; duplicate: boolean }
  | { ok: false; status: 400 | 404 | 409; error: string }

/**
 * Creates a claim. With proof it goes straight to review; without proof it
 * holds the bounty for 30 days. Rules enforced here:
 * - the bounty is open
 * - one active claim per pubkey per bounty (FAQ: "One claim per bounty at a time").
 *   A second claim returns the open one with `duplicate: true`, so the
 *   claimant lands on the claim they already have. Checked before anything
 *   else, so a full bounty still sends them to it.
 * - the bounty has a free spot (spots = NULL means unlimited)
 * - merchant bounties: the merchant is not already claimed or paid
 *   (ever, or this quarter for "once per merchant per quarter")
 * - receipt bounties: the receipt total
 * The claim keeps the bounty's award as posted now (bounty_award_*).
 * The bounty row is locked so two people can't take the last spot at once.
 */
export async function createClaim(input: NewClaimInput): Promise<CreateClaimResult> {
  await expireStaleClaims()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const filed = await fileClaim(client, input)
    if (!filed.commit) {
      await client.query('ROLLBACK')
      return filed.result
    }
    await client.query('COMMIT')
    const { claim } = filed
    logger.info('claim created', {
      claimId: claim.id,
      bounty: claim.bounty_slug,
      status: claim.status,
    })
    revalidateBountyPages(claim.bounty_slug)
    return { ok: true, claim, duplicate: false }
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

type Refusal = Extract<CreateClaimResult, { ok: false }>

/** What createClaim's transaction decided: commit the new claim, or roll back and answer this. */
type Filed = { commit: true; claim: ClaimWithBounty } | { commit: false; result: CreateClaimResult }

const refuse = (status: Refusal['status'], error: string): Filed => ({
  commit: false,
  result: { ok: false, status, error },
})

/** createClaim's checks and writes, inside its transaction, in the order the rules are listed. */
async function fileClaim(client: PoolClient, input: NewClaimInput): Promise<Filed> {
  const { rows: bountyRows } = await client.query<BountyRow>(
    `SELECT * FROM bounties WHERE slug = $1 FOR UPDATE`,
    [input.slug],
  )
  const bounty = bountyRows.at(0)
  if (bounty === undefined || bounty.status === 'draft') return refuse(404, 'Bounty not found.')
  if (bounty.status !== 'open') return refuse(409, 'This bounty is closed.')

  const mine = await findOpenClaim(bounty.slug, input.pubkey, client)
  if (mine) {
    return { commit: false, result: { ok: true, claim: withBounty(mine, bounty), duplicate: true } }
  }

  if (await spotsTaken(client, bounty)) {
    return refuse(409, 'Every spot on this bounty is taken. Check the board for others.')
  }

  const merchant = await checkMerchant(client, bounty, input.merchant)
  if (!merchant.ok) return { commit: false, result: merchant }

  if (bounty.asks_amount && !hasText(input.amount_requested)) {
    return refuse(400, 'Enter the receipt total for this bounty.')
  }

  const claim = await insertClaim(client, bounty, input, merchant)
  return { commit: true, claim: withBounty(claim, bounty) }
}

/** True when the bounty has no free spot (spots = NULL means unlimited). */
async function spotsTaken(client: PoolClient, bounty: BountyRow): Promise<boolean> {
  if (bounty.spots === null) return false
  const { rows } = await client.query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM bounty_claims
      WHERE bounty_id = $1 AND status = ANY($2)`,
    [bounty.id, HOLDS_SPOT],
  )
  return rows[0].n >= bounty.spots
}

type MerchantKeys = { ok: true; key: string | null; nameKey: string | null }

/** Merchant bounties: the merchant's keys, or why it can't be claimed (missing, or already claimed or paid). */
async function checkMerchant(
  client: PoolClient,
  bounty: BountyRow,
  merchant: string | null,
): Promise<MerchantKeys | Refusal> {
  if (!bounty.asks_merchant) return { ok: true, key: null, nameKey: null }
  if (!hasText(merchant)) {
    return { ok: false, status: 400, error: 'Merchant is required for this bounty.' }
  }
  const key = merchantKey(merchant)
  const nameKey = merchantNameKey(merchant)
  if (key === '') return { ok: false, status: 400, error: "Enter the merchant's name and address." }
  const paidSince =
    bounty.merchant_window === 'quarter' ? sqlPeriodStart('quarter') : "'-infinity'::timestamptz"
  const { rows: dupes } = await client.query(
    `SELECT 1 FROM bounty_claims
      WHERE bounty_id = $1 AND merchant_key = $2
        AND (status IN (${sqlList(ACTIVE_CLAIM_STATUSES)})
             OR (status = 'paid' AND paid_at >= ${paidSince}))`,
    [bounty.id, key],
  )
  if (dupes.length > 0) {
    return {
      ok: false,
      status: 409,
      error:
        bounty.merchant_window === 'quarter'
          ? 'Someone already claimed this merchant this quarter.'
          : 'Someone already claimed this merchant for this bounty.',
    }
  }
  return { ok: true, key, nameKey: nameKey === '' ? null : nameKey }
}

/** Writes the claim and its first event. With proof it goes straight to review. */
async function insertClaim(
  client: PoolClient,
  bounty: BountyRow,
  input: NewClaimInput,
  { key, nameKey }: MerchantKeys,
): Promise<ClaimRow> {
  const hasProof = input.proof_links.length > 0 || input.proof_files.length > 0
  const { rows } = await client.query<ClaimRow>(
    `INSERT INTO bounty_claims
       (bounty_id, pubkey, name, merchant, merchant_key, merchant_name_key, amount_requested,
        proof_links, proof_files, notes, show_on_ledger, status, hold_expires_at, submitted_at,
        id, payout_destination, payout_destination_label, bounty_award_sats, bounty_award_is_max)
     VALUES ($1, $2, $3, $4, $5, $13, $6, $7, $8, $9, $10, $11,
             now() + make_interval(days => $12), ${hasProof ? 'now()' : 'NULL'}, $14, $15, $16, $17, $18)
     RETURNING *`,
    [
      bounty.id,
      input.pubkey,
      input.name,
      input.merchant,
      key,
      input.amount_requested,
      input.proof_links,
      JSON.stringify(input.proof_files),
      input.notes,
      input.show_on_ledger,
      hasProof ? 'in_review' : 'claimed',
      HOLD_DAYS,
      nameKey,
      input.id,
      input.destination.sealed,
      input.destination.label,
      bounty.award_sats,
      bounty.award_is_max,
    ],
  )
  const claim = rows[0]
  await client.query(
    `INSERT INTO bounty_claim_events (claim_id, action, actor, note) VALUES ($1, $2, 'claimant', NULL)`,
    [claim.id, hasProof ? 'submitted' : 'claimed'],
  )
  return claim
}

const withBounty = (claim: ClaimRow, bounty: BountyRow): ClaimWithBounty => ({
  ...claim,
  bounty_slug: bounty.slug,
  bounty_title: bounty.title,
  bounty_track: bounty.track,
})

/**
 * The pubkey's active claim on a bounty, if any. The claim route asks first,
 * so a second claim lands on the first before anything is checked; createClaim
 * asks again inside its transaction (pass its client).
 */
export async function findOpenClaim(
  slug: string,
  pubkey: string,
  db: Pick<typeof pool, 'query'> = pool,
): Promise<ClaimRow | null> {
  // A lapsed hold isn't open, even before a page load sweeps it
  await expireStaleClaims()
  const { rows } = await db.query<ClaimRow>(
    `SELECT c.* FROM bounty_claims c JOIN bounties b ON b.id = c.bounty_id
      WHERE b.slug = $1 AND c.pubkey = $2 AND c.status = ANY($3) LIMIT 1`,
    [slug, pubkey, ACTIVE_CLAIM_STATUSES],
  )
  return rows[0] ?? null
}

/* ── The claimant's own claims (/claims). Every read and write names the owner. ── */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** One claim, only if `pubkey` filed it. */
export async function getOwnClaim(id: string, pubkey: string): Promise<ClaimWithBounty | null> {
  if (!UUID_RE.test(id)) return null
  await expireStaleClaims()
  const { rows } = await pool.query<ClaimWithBounty>(
    `${SELECT_WITH_BOUNTY} WHERE c.id = $1 AND c.pubkey = $2`,
    [id, pubkey],
  )
  return rows[0] ?? null
}

export async function listOwnClaims(pubkey: string): Promise<ClaimWithBounty[]> {
  await expireStaleClaims()
  const { rows } = await pool.query<ClaimWithBounty>(
    `${SELECT_WITH_BOUNTY} WHERE c.pubkey = $1 ORDER BY c.created_at DESC LIMIT 100`,
    [pubkey],
  )
  return rows
}

/** SET clauses that move a claim into review when `when` (SQL, read against the row as it was) holds. */
const TO_REVIEW = (when: string) =>
  `status = CASE WHEN ${when} THEN 'in_review' ELSE status END,
            submitted_at = CASE WHEN ${when} THEN COALESCE(submitted_at, now()) ELSE submitted_at END`

export type AddProofResult =
  | { ok: true; claim: ClaimWithBounty }
  | { ok: false; status: 400 | 404 | 409; error: string }

/**
 * Adds proof from the claimant page. A file or link moves the claim into
 * review; so does anything sent on a needs-info claim, as the answer. A note
 * alone on a held claim stays on hold: there is nothing to review yet.
 */
export async function addProof(
  id: string,
  pubkey: string,
  proof: { proof_links: string[]; proof_files: ProofFile[]; notes: string | null },
): Promise<AddProofResult> {
  const claim = await getOwnClaim(id, pubkey)
  if (!claim) return { ok: false, status: 404, error: 'Claim not found.' }
  if (!PROOF_EDITABLE.includes(claim.status)) {
    return { ok: false, status: 409, error: 'This claim is no longer open.' }
  }
  const note = proof.notes === '' ? null : proof.notes
  if (proof.proof_links.length === 0 && proof.proof_files.length === 0 && note === null) {
    return { ok: false, status: 400, error: 'Add a file, a link, or a note.' }
  }
  if (
    claim.proof_links.length + proof.proof_links.length > MAX_TOTAL_LINKS ||
    claim.proof_files.length + proof.proof_files.length > MAX_TOTAL_FILES
  ) {
    return {
      ok: false,
      status: 400,
      error: 'This claim has all the proof it can hold. Add a note instead.',
    }
  }
  const notes =
    note === null
      ? claim.notes
      : [claim.notes, `[${new Date().toISOString().slice(0, 10)}] ${note}`]
          .filter(Boolean)
          .join('\n\n')
          .slice(-MAX_NOTES)
  const hasProof = proof.proof_links.length > 0 || proof.proof_files.length > 0
  const { rowCount } = await pool.query(
    `UPDATE bounty_claims
        SET proof_links = proof_links || $2::text[],
            proof_files = proof_files || $3::jsonb,
            notes = $4,
            ${TO_REVIEW("$6 OR status = 'needs_info'")},
            updated_at = now()
      WHERE id = $1 AND status = ANY($5)`,
    [
      claim.id,
      proof.proof_links,
      JSON.stringify(proof.proof_files),
      notes,
      PROOF_EDITABLE,
      hasProof,
    ],
  )
  // A reviewer paid or closed it between our read and this write
  if ((rowCount ?? 0) === 0)
    return { ok: false, status: 409, error: 'This claim is no longer open.' }
  await logClaimEvent(claim.id, 'proof_added', { label: 'claimant' }, proof.notes)
  revalidateBountyPages(claim.bounty_slug)
  // Claims are never deleted; the read before the write stands in if this one finds nothing
  const updated = await getOwnClaim(id, pubkey)
  return { ok: true, claim: updated ?? claim }
}

/**
 * The claimant replaces their payout destination. `rev` is the revision they
 * saw, so two tabs can't silently overwrite each other, and every change
 * bumps it, so a payout approved for one destination can't pay another.
 * On a needs-info claim it is their answer, so the claim goes back into review.
 * Returns the new revision and status, or null if the claim moved on or `rev` is stale.
 */
export async function setDestination(
  id: string,
  pubkey: string,
  rev: number,
  destination: { sealed: string; label: string },
): Promise<{ rev: number; status: ClaimStatus } | null> {
  const { rows } = await pool.query<{ payout_destination_rev: number; status: ClaimStatus }>(
    `UPDATE bounty_claims
        SET payout_destination = $4, payout_destination_label = $5,
            payout_destination_rev = payout_destination_rev + 1,
            ${TO_REVIEW("status = 'needs_info'")},
            updated_at = now()
      WHERE id = $1 AND pubkey = $2 AND payout_destination_rev = $3 AND status = ANY($6)
      RETURNING payout_destination_rev, status`,
    [id, pubkey, rev, destination.sealed, destination.label, DESTINATION_EDITABLE],
  )
  const moved = rows.at(0)
  if (moved === undefined) return null
  await logClaimEvent(id, 'destination_changed', { label: 'claimant' }, destination.label)
  return { rev: moved.payout_destination_rev, status: moved.status }
}

/* ── Admin reads ── */

export async function listClaims(
  opts: { statuses?: ClaimStatus[]; bountyId?: string; limit?: number } = {},
) {
  await expireStaleClaims()
  const where: string[] = []
  const params: unknown[] = []
  if (opts.statuses !== undefined && opts.statuses.length > 0) {
    params.push(opts.statuses)
    where.push(`c.status = ANY($${params.length})`)
  }
  if (hasText(opts.bountyId)) {
    params.push(opts.bountyId)
    where.push(`c.bounty_id = $${params.length}`)
  }
  params.push(opts.limit ?? 300)
  const { rows } = await pool.query<ClaimWithBounty>(
    `${SELECT_WITH_BOUNTY}
     ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY
       CASE c.status WHEN 'paying' THEN 0 WHEN 'approved' THEN 1 WHEN 'in_review' THEN 2 WHEN 'needs_info' THEN 3 WHEN 'claimed' THEN 4 ELSE 5 END,
       COALESCE(c.submitted_at, c.created_at) ASC
     LIMIT $${params.length}`,
    params,
  )
  return rows
}

export async function getClaimById(id: string): Promise<ClaimWithBounty | null> {
  const { rows } = await pool.query<ClaimWithBounty>(`${SELECT_WITH_BOUNTY} WHERE c.id = $1`, [id])
  return rows[0] ?? null
}

export async function getClaimEvents(claimId: string): Promise<ClaimEvent[]> {
  const { rows } = await pool.query<ClaimEvent>(
    `SELECT id, claim_id, action, actor, note, created_at
       FROM bounty_claim_events WHERE claim_id = $1 ORDER BY created_at ASC`,
    [claimId],
  )
  return rows
}

/**
 * Other claims on the same merchant, on any bounty, for the reviewer. Matches
 * the merchant's name alone too, so "Mom's Pizza, 123 Main St" and "Moms
 * Pizza 123 Main Street" (or another branch) both show up.
 */
export async function getMerchantMatches(claim: ClaimRow): Promise<ClaimWithBounty[]> {
  if (!hasText(claim.merchant_key)) return []
  const { rows } = await pool.query<ClaimWithBounty>(
    `${SELECT_WITH_BOUNTY}
      WHERE c.id <> $2 AND (c.merchant_key = $1 OR c.merchant_name_key = $3)
      ORDER BY c.created_at DESC LIMIT 20`,
    [claim.merchant_key, claim.id, claim.merchant_name_key],
  )
  return rows
}

/** The claimant's history, for the reviewer: every claim from the same pubkey. */
export async function getClaimantHistory(pubkey: string): Promise<ClaimWithBounty[]> {
  const { rows } = await pool.query<ClaimWithBounty>(
    `${SELECT_WITH_BOUNTY} WHERE c.pubkey = $1 ORDER BY c.created_at DESC LIMIT 50`,
    [pubkey],
  )
  return rows
}

export async function getClaimCounts(): Promise<Record<ClaimStatus, number>> {
  const { rows } = await pool.query<{ status: ClaimStatus; n: number }>(
    `SELECT status, COUNT(*)::int AS n FROM bounty_claims GROUP BY status`,
  )
  const counts: Record<ClaimStatus, number> = {
    claimed: 0,
    in_review: 0,
    needs_info: 0,
    approved: 0,
    paying: 0,
    paid: 0,
    closed: 0,
    expired: 0,
  }
  for (const r of rows) counts[r.status] = r.n
  return counts
}

/* ── Reviewer writes (lib/portal/review.ts orchestrates them) ── */

/** States only lib/portal/payout.ts moves a claim into, alongside its payout attempt. */
type MoneyStatus = 'approved' | 'paying' | 'paid'

/**
 * Moves a claim to `status`, but only if it is still in one of `from`.
 * Returns false when another request changed it first, so two reviewers
 * (or a double click) can't both act on it.
 */
export async function setClaimStatus(
  id: string,
  status: Exclude<ClaimStatus, MoneyStatus>,
  from: ClaimStatus[],
  fields: {
    review_note?: string | null
    reviewed_by?: string | null
    award_sats?: number | null
    /** the claimant has at least this many days to answer before the claim expires */
    answer_within_days?: number
  } = {},
): Promise<boolean> {
  const sets = ['status = $2', 'updated_at = now()', 'reviewed_at = now()']
  const params: unknown[] = [id, status, from]
  const add = (col: string, value: unknown) => {
    params.push(value)
    sets.push(`${col} = $${params.length}`)
  }
  if (fields.review_note !== undefined) add('review_note', fields.review_note)
  if (fields.reviewed_by !== undefined) add('reviewed_by', fields.reviewed_by)
  if (fields.award_sats !== undefined) add('award_sats', fields.award_sats)
  if (fields.answer_within_days !== undefined) {
    params.push(fields.answer_within_days)
    sets.push(
      `hold_expires_at = GREATEST(hold_expires_at, now() + make_interval(days => $${params.length}))`,
    )
  }
  // a destination is only kept while the claim can still be paid
  if (status === 'closed' || status === 'expired')
    sets.push('payout_destination = NULL', 'payout_destination_label = NULL')
  if (status === 'in_review') sets.push('submitted_at = COALESCE(submitted_at, now())')
  const { rowCount } = await pool.query(
    `UPDATE bounty_claims SET ${sets.join(', ')} WHERE id = $1 AND status = ANY($3)`,
    params,
  )
  return (rowCount ?? 0) > 0
}

/**
 * Shows a claimant as Anonymous on the public ledger. Only the claimant puts
 * their name on it (the claim form checkbox), so reviewers can hide a name
 * but never show one. Returns false if it was already hidden.
 */
export async function hideClaimFromLedger(
  id: string,
  actor: { id: string; label: string },
): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE bounty_claims SET show_on_ledger = false, updated_at = now() WHERE id = $1 AND show_on_ledger`,
    [id],
  )
  if ((rowCount ?? 0) === 0) return false
  await logClaimEvent(id, 'hide_from_ledger', actor)
  return true
}
