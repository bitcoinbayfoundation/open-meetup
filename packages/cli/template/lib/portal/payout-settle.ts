import 'server-only'

import type { PoolClient } from 'pg'
import { pool } from '@/lib/db'
import { log } from '@/lib/logger'
import * as ldk from '@/lib/ldk'
import { revalidateBountyPages } from './bounties'
import { getClaimById, logClaimEvent, type ClaimWithBounty } from './claims'
import { PAYOUT_ABSENT_AFTER_S, formatSats, type ClaimStatus } from './config'
import { notifyClaimant, notifyStaff, type ClaimNotice } from './notify'
import { hasText } from '@/lib/text'

/**
 * What the node says moves a payout attempt and its claim on. Paying and
 * releasing live in lib/portal/payout.ts, which is the only caller of
 * apply(); see its header for the whole flow.
 *
 * Two functions own this step. observe() asks the node and throws when it
 * can't, so "couldn't ask" never reads as "not there". apply() is the only
 * writer of attempt and claim state after the start: one transaction, claim
 * then attempt locked, moving from the state they are in now.
 */

const logger = log('portal/payout')

/** Why an approved claim isn't paid, for the claimant (review_note and the DM). */
export const WALLET_FAILED =
  "Your wallet couldn't be paid. Check where your sats go on your claim page; when you change it, a Node Lead is told and pays again."
const NOT_THROUGH = "The payment didn't go through. A Node Lead will send it again."

export type Actor = { id: string; label: string }

export interface Attempt {
  id: string
  claim_id: string
  actor: string
  award_sats: number
  destination_rev: number
  destination_label: string
  target: ldk.Target
  bolt11_hash: string | null
  provider_payment_id: string | null
  state: 'sending' | 'pending' | 'succeeded' | 'failed'
  failed_by: 'node' | 'refused' | 'released' | null
  error: string | null
  preimage: string | null
  fee_msat: string | null
  created_at: string
  checked_at: string | null
  finished_at: string | null
  /** seconds since created_at, by the database clock */
  age_s: number
}

export const ATTEMPT_SELECT = `SELECT *, EXTRACT(EPOCH FROM now() - created_at)::int AS age_s FROM payout_attempts`

export async function getAttempts(claimId: string): Promise<Attempt[]> {
  const { rows } = await pool.query<Attempt>(
    `${ATTEMPT_SELECT} WHERE claim_id = $1 ORDER BY created_at DESC`,
    [claimId],
  )
  return rows
}

export async function getAttempt(id: string): Promise<Attempt | null> {
  const { rows } = await pool.query<Attempt>(`${ATTEMPT_SELECT} WHERE id = $1`, [id])
  return rows[0] ?? null
}

export async function inTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

/** What staff see with an alert: the ids to look up, and what was found. */
export type AlertDetails = {
  claimId?: string
  releasedClaimId?: string
  attemptId?: string
  payments?: string[]
  seen?: Seen['kind']
  err?: string
}

export async function alert(text: string, details: AlertDetails) {
  logger.error(text, details)
  await notifyStaff(
    [`Payouts: ${text}`, JSON.stringify(details).slice(0, 1500)],
    hasText(details.claimId) ? `/admin/bounties/claims/${details.claimId}` : '/admin/bounties',
  )
}

export async function dm(claim: ClaimWithBounty, notice: ClaimNotice) {
  const sent = await notifyClaimant(claim, claim.bounty_title, notice)
  await logClaimEvent(
    claim.id,
    sent.ok ? 'dm_sent' : 'dm_failed',
    { label: 'system' },
    sent.ok ? notice.kind : `${notice.kind}: ${sent.reason}`,
  )
}

/* ── what the node says ── */

export type Seen =
  | { kind: 'succeeded'; payment: ldk.Payment }
  | { kind: 'pending'; payment: ldk.Payment }
  | { kind: 'failed' }
  | { kind: 'absent' }

/** The node's record of an attempt. Throws when the node can't be asked. */
export async function observe(attempt: Attempt): Promise<Seen> {
  const found = await ldk.find(
    attempt.target,
    attempt.id,
    Math.floor(Date.parse(attempt.created_at) / 1000),
  )
  if (new Set(found.map((p) => p.id)).size > 1)
    await alert('one attempt matches several node payments', {
      attemptId: attempt.id,
      payments: found.map((p) => p.id),
    })
  const paid = found.find((p) => p.status === 'succeeded')
  if (paid) return { kind: 'succeeded', payment: paid }
  const pending = found.find((p) => p.status === 'pending')
  if (pending) return { kind: 'pending', payment: pending }
  return found.length > 0 ? { kind: 'failed' } : { kind: 'absent' }
}

type Change =
  | Seen
  | { kind: 'refused'; error: string }
  | { kind: 'released'; note: string; actor: Actor }
export type Effect =
  | 'paid'
  | 'back_in_flight'
  | 'failed_node'
  | 'failed_refused'
  | 'released'
  | 'absent_too_long'
  | null

/** An attempt and its claim, locked inside apply()'s transaction, with the writes every change shares. */
interface Locked {
  c: PoolClient
  claimId: string
  /** the claim's status now */
  claim: ClaimStatus
  a: Attempt
  released: boolean
  live: boolean
  event: (action: string, note: string, actor?: Actor | null) => Promise<unknown>
  fail: (by: 'node' | 'refused' | 'released', error: string) => Promise<void>
}

/** Locks the claim, then the attempt. Null when there is no such attempt. */
async function lock(c: PoolClient, attemptId: string): Promise<Locked | null> {
  const { rows: ids } = await c.query<{ claim_id: string }>(
    `SELECT claim_id FROM payout_attempts WHERE id = $1`,
    [attemptId],
  )
  const owner = ids.at(0)
  if (owner === undefined) return null
  const claimId = owner.claim_id
  const { rows: claims } = await c.query<{ status: ClaimStatus }>(
    `SELECT status FROM bounty_claims WHERE id = $1 FOR UPDATE`,
    [claimId],
  )
  const { rows } = await c.query<Attempt>(`${ATTEMPT_SELECT} WHERE id = $1 FOR UPDATE`, [attemptId])
  const a = rows[0]
  const claim = claims[0].status
  return {
    c,
    claimId,
    claim,
    a,
    released: a.state === 'failed' && a.failed_by === 'released',
    live: a.state === 'sending' || a.state === 'pending',
    event: (action, note, actor = null) =>
      c.query(
        `INSERT INTO bounty_claim_events (claim_id, action, actor_id, actor, note) VALUES ($1, $2, $3, $4, $5)`,
        [claimId, action, actor?.id ?? null, actor?.label ?? 'system', note],
      ),
    fail: async (by, error) => {
      await c.query(
        `UPDATE payout_attempts SET state = 'failed', failed_by = $2, error = $3, checked_at = now(), finished_at = now() WHERE id = $1`,
        [a.id, by, error.slice(0, 500)],
      )
      if (claim === 'paying') {
        await c.query(
          `UPDATE bounty_claims SET status = 'approved', review_note = $2, updated_at = now() WHERE id = $1`,
          [claimId, by === 'released' ? NOT_THROUGH : WALLET_FAILED],
        )
      }
    },
  }
}

async function onSucceeded(l: Locked, p: ldk.Payment): Promise<Effect> {
  const { c, a, claim, claimId } = l
  if (!l.live && !l.released) return null
  // A claim that was closed or paid another way can't take this payment: the transaction fails and the caller alerts
  if (claim !== 'paying' && claim !== 'approved')
    throw new Error(`the node paid attempt ${a.id}, but its claim is ${claim}`)
  await c.query(
    `UPDATE payout_attempts SET state = 'succeeded', failed_by = NULL, provider_payment_id = $2, preimage = $3, fee_msat = $4,
            error = NULL, checked_at = now(), finished_at = now()
      WHERE id = $1`,
    [a.id, p.id, p.preimage, p.feeMsat?.toString() ?? null],
  )
  await c.query(
    `UPDATE bounty_claims SET status = 'paid', paid_at = now(), award_sats = $2, payout_destination = NULL, payout_destination_label = NULL, updated_at = now()
      WHERE id = $1`,
    [claimId, a.award_sats],
  )
  const hash = hasText(p.hash) ? `, payment hash ${p.hash}` : ''
  await l.event('paid', `${formatSats(a.award_sats)} sats to ${a.destination_label}${hash}`)
  return 'paid'
}

async function onPending(l: Locked, payment: ldk.Payment): Promise<Effect> {
  const { c, a, claim, claimId } = l
  if (a.state === 'sending') {
    await c.query(
      `UPDATE payout_attempts SET state = 'pending', provider_payment_id = $2, checked_at = now() WHERE id = $1`,
      [a.id, payment.id],
    )
    return null
  }
  if (l.released) {
    // A released attempt the node turns out to have: back in flight, and the claim with it
    if (claim !== 'approved')
      throw new Error(
        `released attempt ${a.id} is in flight on the node, but its claim is ${claim}`,
      )
    await c.query(
      `UPDATE payout_attempts SET state = 'pending', failed_by = NULL, finished_at = NULL, provider_payment_id = $2, checked_at = now() WHERE id = $1`,
      [a.id, payment.id],
    )
    await c.query(`UPDATE bounty_claims SET status = 'paying', updated_at = now() WHERE id = $1`, [
      claimId,
    ])
    await l.event(
      'pay_resumed',
      'A released payment showed up on the node; the claim is paying again.',
    )
    return 'back_in_flight'
  }
  await c.query(`UPDATE payout_attempts SET checked_at = now() WHERE id = $1`, [a.id])
  return null
}

async function onAbsent(l: Locked): Promise<Effect> {
  const { c, a } = l
  if (a.state !== 'sending') return null
  const late = a.age_s >= PAYOUT_ABSENT_AFTER_S
  const note = late
    ? `Not found on the node after ${Math.round(PAYOUT_ABSENT_AFTER_S / 60)} minutes.`
    : a.error
  await c.query(`UPDATE payout_attempts SET checked_at = now(), error = $2 WHERE id = $1`, [
    a.id,
    note,
  ])
  // Once, the first time it's late: only an admin can move it on
  return late && a.error !== note ? 'absent_too_long' : null
}

/** Moves the locked attempt and claim from the state they are in now. Repeating a change is a no-op. */
async function applyLocked(l: Locked, change: Change): Promise<Effect> {
  switch (change.kind) {
    case 'succeeded':
      return onSucceeded(l, change.payment)
    case 'pending':
      return onPending(l, change.payment)
    case 'failed': {
      if (!l.live) return null
      await l.fail('node', 'The node says the payment failed.')
      await l.event('pay_failed', 'node: the payment failed')
      return 'failed_node'
    }
    case 'absent':
      return onAbsent(l)
    case 'refused': {
      if (l.a.state !== 'sending') return null
      await l.fail('refused', change.error)
      await l.event('pay_failed', `refused: ${change.error}`)
      return 'failed_refused'
    }
    case 'released': {
      // Only a payment the node never showed: a pending one is the node's to settle
      if (l.a.state !== 'sending') return null
      await l.fail('released', `Released by ${change.actor.label}: ${change.note}`)
      await l.event('release', change.note, change.actor)
      return 'released'
    }
  }
}

/** After the transaction: the claimant's DM, and staff's alert, for what apply() did. */
async function announce(attemptId: string, change: Change, effect: Effect): Promise<void> {
  if (effect === 'paid' || effect === 'failed_node') {
    const attempt = await getAttempt(attemptId)
    const claim = attempt && (await getClaimById(attempt.claim_id))
    if (attempt && claim) {
      if (effect === 'paid') {
        await dm(claim, {
          kind: 'paid',
          awardSats: attempt.award_sats,
          paymentHash: change.kind === 'succeeded' ? change.payment.hash : null,
        })
        revalidateBountyPages(claim.bounty_slug)
      } else {
        await dm(claim, { kind: 'pay_failed', reason: WALLET_FAILED })
      }
    }
  }
  if (effect === 'absent_too_long') {
    const attempt = await getAttempt(attemptId)
    await alert(
      `a payment isn't on the node after ${Math.round(PAYOUT_ABSENT_AFTER_S / 60)} minutes: check the node, then release it on the claim page`,
      {
        claimId: attempt?.claim_id,
        attemptId,
      },
    )
  }
}

/**
 * The only writer after a payment starts. Locks the claim, then the attempt,
 * and moves them from the state they are in now. Repeating a change is a
 * no-op. Returns what happened, for the caller's DMs and messages.
 */
export async function apply(attemptId: string, change: Change): Promise<Effect> {
  const effect = await inTransaction<Effect>(async (c) => {
    const locked = await lock(c, attemptId)
    if (locked === null) return null
    return applyLocked(locked, change)
  })
  await announce(attemptId, change, effect)
  return effect
}

/**
 * Records what the node said, and alerts when it can't: a conflict here is
 * how a double payment would surface (the one-attempt index, or a claim that
 * moved on). Every caller that applies an observation goes through this.
 */
export async function record(attempt: Attempt, seen: Seen): Promise<Effect> {
  try {
    return await apply(attempt.id, seen)
  } catch (err) {
    await alert("couldn't record what the node says about a payment", {
      attemptId: attempt.id,
      claimId: attempt.claim_id,
      seen: seen.kind,
      err: String(err),
    })
    return null
  }
}

/**
 * Asks the node about one attempt and records the answer. Never sends. Safe
 * to call any number of times, from anywhere.
 */
export async function settle(attemptId: string): Promise<Attempt | null> {
  const attempt = await getAttempt(attemptId)
  if (!attempt) return null
  // Terminal, except a release: the node may yet show that payment
  if (
    attempt.state === 'succeeded' ||
    (attempt.state === 'failed' && attempt.failed_by !== 'released')
  )
    return attempt
  let seen: Seen
  try {
    seen = await observe(attempt)
  } catch (err) {
    logger.warn('node unreachable while settling', { attemptId, err })
    return attempt
  }
  await record(attempt, seen)
  return getAttempt(attemptId)
}

/** Settles each attempt in turn: one node conversation at a time. */
export async function settleInTurn(attemptIds: readonly string[]): Promise<void> {
  if (attemptIds.length === 0) return
  await settle(attemptIds[0])
  await settleInTurn(attemptIds.slice(1))
}
