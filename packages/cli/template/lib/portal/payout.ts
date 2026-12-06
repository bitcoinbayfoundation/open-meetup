import 'server-only'

import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import { isUniqueViolation, pool } from '@/lib/db'
import { log } from '@/lib/logger'
import * as ldk from '@/lib/ldk'
import { consumeStepUp, type StepUpProof } from '@/lib/require-step-up'
import { getClaimById, type ClaimRow, type ClaimWithBounty } from './claims'
import {
  MAX_AWARD_SATS,
  PAYABLE,
  PAYOUT_ABSENT_AFTER_S,
  formatSats,
  type ClaimStatus,
} from './config'
import { openDestination, resolveTarget, type Destination } from './destination'
import {
  ATTEMPT_SELECT,
  alert,
  apply,
  dm,
  getAttempt,
  inTransaction,
  observe,
  record,
  settle,
  settleInTurn,
  type Actor,
  type Attempt,
  type Seen,
} from './payout-settle'
import { hasText } from '@/lib/text'

export { getAttempts, settle, type Attempt } from './payout-settle'

/**
 * The only place money moves. One click by an admin, with their
 * authenticator code, pays a claim:
 *
 *   1. the code is checked and used up (lib/require-step-up.ts);
 *   2. the destination is asked for something to pay (no transaction open);
 *   3. one transaction writes a payout attempt and sets the claim to paying,
 *      so every payment in flight can be looked up on the node;
 *   4. LDK Server is asked to pay, once;
 *   5. what the node says moves the attempt and the claim on.
 *
 * Two functions own step 5, in lib/portal/payout-settle.ts. observe() asks
 * the node and throws when it can't, so "couldn't ask" never reads as "not
 * there". apply() is the only writer of attempt and claim state after the
 * start: one transaction, claim then attempt locked, moving from the state
 * they are in now.
 *
 * A claim leaves `paying` only on the node's answer: succeeded -> paid;
 * failed, or refused before sending -> approved. A payment the node has no
 * record of stays `paying` until an admin releases it (with a code and a
 * note), no sooner than PAYOUT_ABSENT_AFTER_S; staff are alerted when it
 * gets there. Nothing here retries a send.
 *
 * A released payment may still turn up on the node. Every released attempt
 * on any claim by the same claimant on the same bounty must be absent before
 * that claimant is paid for it again, and released attempts are watched for
 * WATCH_DAYS, like the audit, so one that lands is alerted even on a closed claim.
 *
 * When a claim goes back to approved, review_note says why, in the
 * claimant's words: the claim page and a resent DM show it.
 */

const logger = log('portal/payout')

/** How long the audit looks back, and how long a released payment is watched. */
const WATCH_DAYS = 3

export type PayResult =
  | { ok: true; status: ClaimStatus; message: string }
  | { ok: false; status: 400 | 401 | 404 | 409 | 429 | 503; error: string }

type PayFailure = Extract<PayResult, { ok: false }>

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The award rules a reviewer must follow, in one place. The terms are the claim's: the bounty's award as posted when it was filed. */
function checkAward(
  rules: { bounty_award_sats: number; bounty_award_is_max: boolean },
  sats: number,
  note: string | null,
): string | null {
  if (!Number.isInteger(sats) || sats <= 0)
    return 'The award must be a positive whole number of sats.'
  if (sats > MAX_AWARD_SATS) return `No award can exceed ${formatSats(MAX_AWARD_SATS)} sats.`
  if (rules.bounty_award_is_max && sats > rules.bounty_award_sats)
    return `Award is capped at ${formatSats(rules.bounty_award_sats)} sats for this bounty.`
  // Fixed awards pay the posted amount; anything else needs a reason on the timeline
  if (!rules.bounty_award_is_max && sats !== rules.bounty_award_sats && !hasText(note)) {
    return `This bounty pays ${formatSats(rules.bounty_award_sats)} sats. Add a reason to pay ${formatSats(sats)}.`
  }
  return null
}

/* ── paying ── */

/**
 * Locks the claim and checks, as things are now, that this click may still
 * decide its award: payable, the destination the admin saw, the claim's
 * award terms. Returns why not, or null. Every write a pay click makes goes
 * through it, inside the transaction that writes.
 */
async function lockForPay(c: PoolClient, claimId: string, input: PayInput): Promise<string | null> {
  const { rows } = await c.query<{
    status: ClaimStatus
    payout_destination_rev: number
    bounty_award_sats: number
    bounty_award_is_max: boolean
  }>(
    `SELECT status, payout_destination_rev, bounty_award_sats, bounty_award_is_max FROM bounty_claims WHERE id = $1 FOR UPDATE`,
    [claimId],
  )
  const now = rows.at(0)
  if (
    now === undefined ||
    !PAYABLE.includes(now.status) ||
    now.payout_destination_rev !== input.destinationRev
  ) {
    return 'Someone else just handled this claim, or the destination changed. Reload.'
  }
  return checkAward(now, input.awardSats, input.note)
}

/** Released attempts on every claim this claimant filed on this bounty, this claim's included. */
async function releasedFor(claim: ClaimRow): Promise<Attempt[]> {
  const { rows } = await pool.query<Attempt>(
    `${ATTEMPT_SELECT} WHERE failed_by = 'released' AND claim_id IN (SELECT id FROM bounty_claims WHERE bounty_id = $1 AND pubkey = $2)`,
    [claim.bounty_id, claim.pubkey],
  )
  return rows
}

export interface PayInput {
  awardSats: number
  note: string | null
  /** the destination revision the admin saw */
  destinationRev: number
  proof: StepUpProof
}

/** The claim as it was read, checked before anything else: payable, these award terms, the destination the admin saw. */
function checkPayable(
  claim: ClaimWithBounty,
  input: PayInput,
): PayFailure | { ok: true; sealed: string; label: string } {
  if (!PAYABLE.includes(claim.status))
    return {
      ok: false,
      status: 409,
      error: `Claim is ${claim.status.replace('_', ' ')}. Only a claim in review or approved can be paid.`,
    }
  const ruleBroken = checkAward(claim, input.awardSats, input.note)
  if (ruleBroken !== null) return { ok: false, status: 400, error: ruleBroken }
  // The database keeps a destination and its label together (021_get_involved.sql)
  const sealed = claim.payout_destination
  const label = claim.payout_destination_label
  if (!hasText(sealed) || label === null)
    return { ok: false, status: 409, error: "The claimant hasn't said where to send the sats yet." }
  if (claim.payout_destination_rev !== input.destinationRev)
    return {
      ok: false,
      status: 409,
      error: 'The claimant changed where the sats go. Reload and check it before paying.',
    }
  return { ok: true, sealed, label }
}

/**
 * A payment we released, for this claimant on this bounty, must not exist on
 * the node before we pay again. Asks about each in turn, and stops at the
 * first that is there. "Couldn't ask" is not "not there". `claimId` is the
 * id as the admin's request named it, for the alert.
 */
async function releasedOnNode(
  claimId: string,
  claim: ClaimRow,
  released: Attempt[],
): Promise<PayFailure | null> {
  const first = released.at(0)
  if (first === undefined) return null
  let seen: Seen
  try {
    seen = await observe(first)
  } catch {
    return {
      ok: false,
      status: 503,
      error: "Couldn't check a payment released earlier with the node. Nothing was sent.",
    }
  }
  if (seen.kind !== 'absent' && seen.kind !== 'failed') {
    await record(first, seen)
    await alert('a released payment showed up on the node; holding the retry', {
      claimId,
      releasedClaimId: first.claim_id,
      attemptId: first.id,
      seen: seen.kind,
    })
    const where =
      first.claim_id === claim.id ? '' : " (on this claimant's earlier claim for this bounty)"
    return {
      ok: false,
      status: 409,
      error: `A payment you released earlier${where} is on the node after all. Nothing was sent; reload.`,
    }
  }
  return releasedOnNode(claimId, claim, released.slice(1))
}

/**
 * Opens the destination sealed to `claim`, or says why it can't be paid.
 * `claimId` is the id as the admin's request named it, for the alert.
 */
async function openForPay(
  claimId: string,
  claim: ClaimRow,
  sealed: string,
): Promise<Destination | PayFailure> {
  try {
    return openDestination(sealed, claim.id)
  } catch (err) {
    await alert("a saved payout destination can't be opened", { claimId, err: String(err) })
    return {
      ok: false,
      status: 409,
      error:
        "The saved destination can't be read (check PAYOUT_DESTINATION_KEY), so nothing was sent and your code wasn't used. Or ask the claimant to save where their sats go again.",
    }
  }
}

/** Asks the destination for something to pay. A node that doesn't answer is a 503. */
async function resolveForPay(
  destination: Destination,
  sats: number,
): Promise<Awaited<ReturnType<typeof resolveTarget>> | PayFailure> {
  try {
    return await resolveTarget(destination, sats)
  } catch (err) {
    if (err instanceof ldk.NodeError)
      return {
        ok: false,
        status: 503,
        error:
          "LDK Server didn't answer. Nothing was sent and the claim is unchanged; your code was used.",
      }
    throw err
  }
}

/** The award is decided; the destination let us down. Approved, owed, nothing in flight. */
async function approveUnpaid(
  claim: ClaimWithBounty,
  input: PayInput,
  actor: Actor,
  error: string,
): Promise<PayResult> {
  const blocked = await inTransaction(async (c) => {
    const why = await lockForPay(c, claim.id, input)
    if (why !== null) return why
    await c.query(
      `UPDATE bounty_claims SET status = 'approved', award_sats = $2, reviewed_by = $3, review_note = $4, reviewed_at = now(), updated_at = now() WHERE id = $1`,
      [claim.id, input.awardSats, actor.id, error],
    )
    await c.query(
      `INSERT INTO bounty_claim_events (claim_id, action, actor_id, actor, note) VALUES ($1, 'pay_failed', $2, $3, $4)`,
      [
        claim.id,
        actor.id,
        actor.label,
        `${formatSats(input.awardSats)} sats approved, not paid. Destination: ${error}`,
      ],
    )
    return null
  })
  if (blocked !== null) return { ok: false, status: 409, error: blocked }
  await dm(claim, { kind: 'pay_failed', reason: error })
  return { ok: true, status: 'approved', message: `Approved, not paid: ${error}` }
}

/** One transaction writes the payout attempt and sets the claim to paying. True, or why not. */
async function startAttempt(
  claim: ClaimWithBounty,
  input: PayInput,
  actor: Actor,
  pay: { attemptId: string; target: ldk.Target; label: string },
): Promise<true | PayFailure> {
  const { attemptId, target, label } = pay
  let started: true | string
  try {
    started = await inTransaction(async (c) => {
      const why = await lockForPay(c, claim.id, input)
      if (why !== null) return why
      await c.query(
        `INSERT INTO payout_attempts (id, claim_id, actor_id, actor, award_sats, destination_rev, destination_label, target, bolt11_hash, state)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'sending')`,
        [
          attemptId,
          claim.id,
          actor.id,
          actor.label,
          input.awardSats,
          input.destinationRev,
          label,
          target,
          target.rail === 'bolt11' ? target.hash : null,
        ],
      )
      await c.query(
        `UPDATE bounty_claims SET status = 'paying', award_sats = $2, reviewed_by = $3, reviewed_at = now(), updated_at = now() WHERE id = $1`,
        [claim.id, input.awardSats, actor.id],
      )
      const reason = hasText(input.note) ? ` (${input.note})` : ''
      await c.query(
        `INSERT INTO bounty_claim_events (claim_id, action, actor_id, actor, note) VALUES ($1, 'pay', $2, $3, $4)`,
        [
          claim.id,
          actor.id,
          actor.label,
          `${formatSats(input.awardSats)} sats to ${label}${reason}`,
        ],
      )
      return true as const
    })
  } catch (err) {
    // Kept across failed attempts on purpose: a released attempt's invoice may yet be paid
    if (isUniqueViolation(err, 'payout_attempts_bolt11_hash_key')) {
      return {
        ok: false,
        status: 409,
        error:
          "The wallet handed back an invoice we've already tried to pay. Nothing was sent; pay again to ask it for a new one.",
      }
    }
    if (isUniqueViolation(err, 'idx_payout_attempts_one'))
      return {
        ok: false,
        status: 409,
        error: 'This claim already has a payment in flight or done.',
      }
    throw err
  }
  return started === true ? true : { ok: false, status: 409, error: started }
}

/** Asks LDK Server to pay, once, and records what it said. */
async function sendOnce(attemptId: string, target: ldk.Target, sats: number): Promise<void> {
  const sent = await ldk.send(target, sats, attemptId)
  if (sent.outcome === 'accepted') {
    await pool.query(`UPDATE payout_attempts SET provider_payment_id = $2 WHERE id = $1`, [
      attemptId,
      sent.paymentId,
    ])
  } else if (sent.outcome === 'refused') {
    await apply(attemptId, {
      kind: 'refused',
      error: `The node refused it (${sent.code}): ${sent.message}`,
    })
  } else {
    // Maybe sent. Only the node's record decides, so the claim stays paying.
    await pool.query(`UPDATE payout_attempts SET error = $2 WHERE id = $1 AND state = 'sending'`, [
      attemptId,
      `Send outcome unknown: ${sent.message}`.slice(0, 500),
    ])
  }
}

/** Most payments settle in a second or two: settle every 750 ms, up to 12 times, while it is in flight. */
async function settleAWhile(attemptId: string, attempt: Attempt | null, tries = 0) {
  if (tries >= 12 || !attempt || (attempt.state !== 'sending' && attempt.state !== 'pending'))
    return attempt
  await new Promise((r) => setTimeout(r, 750))
  return settleAWhile(attemptId, await settle(attemptId), tries + 1)
}

/** Approves and pays a claim in one step. */
export async function payClaim(claimId: string, input: PayInput, actor: Actor): Promise<PayResult> {
  if (!ldk.isConfigured())
    return { ok: false, status: 503, error: "Payouts aren't set up on this server (LDK_SERVER_*)." }
  const claim = await getClaimById(claimId)
  if (!claim) return { ok: false, status: 404, error: 'Claim not found.' }
  const payable = checkPayable(claim, input)
  if (!payable.ok) return payable

  const held = await releasedOnNode(claimId, claim, await releasedFor(claim))
  if (held) return held

  // Before the code is spent: a seal we can't open can't be paid, however many codes are used on it
  const destination = await openForPay(claimId, claim, payable.sealed)
  if ('ok' in destination) return destination

  // The code is spent here, even if the destination then fails: it authorized this click
  const step = await consumeStepUp(actor.id, input.proof)
  if (!step.ok) return { ok: false, status: step.status, error: step.error }

  const resolved = await resolveForPay(destination, input.awardSats)
  if ('status' in resolved) return resolved
  if (!resolved.ok) return approveUnpaid(claim, input, actor, resolved.error)
  const target = resolved.target

  const attemptId = randomUUID()
  const started = await startAttempt(claim, input, actor, {
    attemptId,
    target,
    label: payable.label,
  })
  if (started !== true) return started

  await sendOnce(attemptId, target, input.awardSats)

  // Most payments settle in a second or two; wait a little, then leave it to settle()
  const attempt = await settleAWhile(attemptId, await getAttempt(attemptId))
  const state = attempt?.state
  if (state === 'succeeded')
    return { ok: true, status: 'paid', message: `Paid ${formatSats(input.awardSats)} sats.` }
  if (state === 'failed')
    return {
      ok: true,
      status: 'approved',
      message: `Approved, not paid: ${attempt?.error ?? 'the payment failed'}`,
    }
  return {
    ok: true,
    status: 'paying',
    message: 'Sent to the node; still in flight. It settles on its own.',
  }
}

/**
 * An admin frees a claim whose payment the node has no record of, after the
 * window in which it could still appear. Needs their code and a note. The
 * attempt stays on file, and is checked again before any new payment.
 */
export async function releaseAttempt(
  claimId: string,
  attemptId: string,
  note: string,
  proof: StepUpProof,
  actor: Actor,
): Promise<PayResult> {
  if (!UUID_RE.test(attemptId))
    return { ok: false, status: 404, error: 'Payment attempt not found.' }
  const attempt = await getAttempt(attemptId)
  if (!attempt || attempt.claim_id !== claimId)
    return { ok: false, status: 404, error: 'Payment attempt not found on this claim.' }
  if (attempt.state !== 'sending')
    return {
      ok: false,
      status: 409,
      error: `This payment is ${attempt.state}; only a payment the node never showed can be released.`,
    }
  if (attempt.age_s < PAYOUT_ABSENT_AFTER_S) {
    return {
      ok: false,
      status: 409,
      error: `Wait ${Math.ceil((PAYOUT_ABSENT_AFTER_S - attempt.age_s) / 60)} more minutes: the payment could still reach the node.`,
    }
  }
  let seen: Seen
  try {
    seen = await observe(attempt)
  } catch {
    return { ok: false, status: 503, error: "Couldn't read the node's payments. Nothing changed." }
  }
  if (seen.kind !== 'absent') {
    await record(attempt, seen)
    return { ok: false, status: 409, error: 'The node has this payment now. Reload.' }
  }

  const step = await consumeStepUp(actor.id, proof)
  if (!step.ok) return { ok: false, status: step.status, error: step.error }
  const effect = await apply(attemptId, { kind: 'released', note, actor })
  if (effect !== 'released')
    return { ok: false, status: 409, error: 'This payment changed while you released it. Reload.' }
  return {
    ok: true,
    status: 'approved',
    message: 'Released. The claim is approved and can be paid again.',
  }
}

/** Settles every payment in flight, and watches recently released ones. The cron and page loads call it. */
export async function settlePending(limit = 50): Promise<number> {
  const { rows } = await pool.query<{ id: string }>(
    `SELECT id FROM payout_attempts
      WHERE state IN ('sending', 'pending')
         OR (failed_by = 'released' AND finished_at > now() - make_interval(days => $2))
      ORDER BY state IN ('sending', 'pending') DESC, checked_at NULLS FIRST LIMIT $1`,
    [limit, WATCH_DAYS],
  )
  await settleInTurn(rows.map((r) => r.id))
  return rows.length
}

/** Settles one claim's payment in flight, if it has one (claim and review pages). */
export async function settleClaim(claimId: string): Promise<void> {
  const { rows } = await pool.query<{ id: string }>(
    `SELECT id FROM payout_attempts WHERE claim_id = $1 AND state IN ('sending', 'pending')`,
    [claimId],
  )
  await settleInTurn(rows.map((r) => r.id))
}

/**
 * The node's side of the books, daily: every outbound payment it made in the
 * last few days must belong to an attempt in flight or succeeded. A payment
 * of a failed attempt is the worst finding (a claim may be paid twice). Also
 * reports how long the app's macaroon has left.
 */
export async function audit(): Promise<{
  unmatched: string[]
  ofFailedAttempts: string[]
  macaroonDaysLeft: number | null
}> {
  const since = Math.floor(Date.now() / 1000) - WATCH_DAYS * 86400
  const payments = (await ldk.outboundSince(since)).filter((p) => p.status !== 'failed')
  // Matched by key against every attempt ever made, so an old attempt is never "unmatched"
  const { rows } = await pool.query<{
    id: string
    state: Attempt['state']
    provider_payment_id: string | null
    bolt11_hash: string | null
  }>(
    `SELECT id, state, provider_payment_id, bolt11_hash FROM payout_attempts
      WHERE provider_payment_id = ANY($1) OR bolt11_hash = ANY($2) OR id::text = ANY($3)`,
    [
      payments.map((p) => p.id),
      payments.map((p) => p.hash).filter(Boolean),
      payments.map((p) => p.payerNote).filter(Boolean),
    ],
  )
  const owner = (p: ldk.Payment) =>
    rows.find(
      (a) =>
        a.provider_payment_id === p.id ||
        (a.bolt11_hash !== null && a.bolt11_hash === p.hash) ||
        (p.payerNote !== null && a.id === p.payerNote),
    )

  const unmatched: string[] = []
  const ofFailedAttempts: string[] = []
  for (const p of payments) {
    const a = owner(p)
    if (!a) unmatched.push(p.id)
    else if (a.state === 'failed') ofFailedAttempts.push(p.id)
  }

  const { caveats } = await ldk.permissions()
  const expiry = caveats.map((c) => c.match(/^time-before = (\d+)$/)?.[1]).find(Boolean)
  const macaroonDaysLeft = hasText(expiry)
    ? Math.floor((Number(expiry) - Date.now() / 1000) / 86400)
    : null

  if (ofFailedAttempts.length > 0)
    await alert('the node paid attempts we marked failed: a claim may be paid twice', {
      payments: ofFailedAttempts,
    })
  if (unmatched.length > 0)
    await alert('the node made payments no claim started', { payments: unmatched })
  if (macaroonDaysLeft !== null && macaroonDaysLeft < 7)
    await alert(`the payout macaroon expires in ${macaroonDaysLeft} days`, {})
  logger.info('payout audit', {
    checked: payments.length,
    unmatched: unmatched.length,
    ofFailedAttempts: ofFailedAttempts.length,
    macaroonDaysLeft,
  })
  return { unmatched, ofFailedAttempts, macaroonDaysLeft }
}
