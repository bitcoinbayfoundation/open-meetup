import { CLOSABLE, HOLD_DAYS, OPEN_CLAIM_STATUSES } from './config'
import { expireStaleClaims, revalidateBountyPages } from './bounties'
import { getClaimById, logClaimEvent, setClaimStatus, type ClaimWithBounty } from './claims'
import { notifyClaimant, type ClaimNotice, type Notified } from './notify'
import { payClaim, releaseAttempt, settleClaim } from './payout'
import { hasText } from '@/lib/text'

/**
 * Reviewer actions on a claim, taken by an admin.
 * Each action writes the claim, logs an event, and DMs the claimant.
 * Money moves only on "pay", and only through lib/portal/payout.ts.
 */
export type ReviewAction =
  | { action: 'start_review' }
  | { action: 'request_info'; note: string }
  | { action: 'close'; note: string }
  | {
      action: 'pay'
      award_sats: number
      note: string | null
      destination_rev: number
      totp: string
    }
  | { action: 'settle' }
  | { action: 'release'; attempt_id: string; note: string; totp: string }
  | { action: 'resend' }
  | { action: 'note'; note: string }

type Failure = { ok: false; status: 400 | 401 | 404 | 409 | 429 | 503; error: string }

export type ReviewResult =
  | { ok: true; claim: ClaimWithBounty; notified: boolean; message: string | null }
  | Failure

const text = (v: unknown, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

const NOTE_ACTIONS = ['request_info', 'close', 'note'] as const
const BARE_ACTIONS = ['start_review', 'settle', 'resend'] as const

const isNoteAction = (v: unknown): v is (typeof NOTE_ACTIONS)[number] =>
  NOTE_ACTIONS.some((a) => a === v)
const isBareAction = (v: unknown): v is (typeof BARE_ACTIONS)[number] =>
  BARE_ACTIONS.some((a) => a === v)

/** A review body as sent: the action and whichever fields it needs, not yet checked. */
export interface ReviewBody {
  action?: unknown
  note?: unknown
  award_sats?: unknown
  destination_rev?: unknown
  totp?: unknown
  attempt_id?: unknown
}

function parsePay(body: ReviewBody): ReviewAction | string {
  const sats = Number(body.award_sats)
  const rev = Number(body.destination_rev)
  const totp = text(body.totp, 12)
  if (!Number.isInteger(sats) || sats <= 0) return 'award_sats must be a positive whole number'
  if (!Number.isInteger(rev)) return 'destination_rev must be the revision you were shown'
  if (totp === '') return 'totp is required: the code from your authenticator'
  const note = text(body.note)
  return {
    action: 'pay',
    award_sats: sats,
    note: note === '' ? null : note,
    destination_rev: rev,
    totp,
  }
}

function parseRelease(body: ReviewBody): ReviewAction | string {
  const note = text(body.note)
  const totp = text(body.totp, 12)
  if (typeof body.attempt_id !== 'string' || note === '' || totp === '')
    return 'attempt_id, note and totp are required'
  return { action: 'release', attempt_id: body.attempt_id, note, totp }
}

/** Validates a review body. Returns the action, or an error message. */
export function parseReviewAction(body: ReviewBody): ReviewAction | string {
  const { action } = body
  if (isBareAction(action)) return { action }
  if (isNoteAction(action)) {
    const note = text(body.note)
    return note === '' ? 'note is required' : { action, note }
  }
  if (action === 'pay') return parsePay(body)
  if (action === 'release') return parseRelease(body)
  return 'action must be one of: start_review, request_info, close, pay, settle, release, resend, note'
}

type Actor = { id: string; label: string }
/** `notified` is the DM this action sent, if any; `message` is for the reviewer. */
type Handled = { notified: Notified | null; message?: string } | Failure
/** Each action's input, by its name. */
type ActionInput = { [A in ReviewAction['action']]: Extract<ReviewAction, { action: A }> }
type Handler<A extends ReviewAction['action']> = (
  claim: ClaimWithBounty,
  input: ActionInput[A],
  actor: Actor,
) => Promise<Handled>

function conflict(error: string): Failure {
  return { ok: false, status: 409, error }
}

/** The DM that describes where a claim stands. */
function currentNotice(claim: ClaimWithBounty): ClaimNotice | null {
  switch (claim.status) {
    case 'claimed':
    case 'in_review':
      return { kind: 'received' }
    case 'needs_info':
      return hasText(claim.review_note) ? { kind: 'needs_info', ask: claim.review_note } : null
    case 'closed':
      return hasText(claim.review_note)
        ? { kind: 'closed', reason: claim.review_note, bountySlug: claim.bounty_slug }
        : null
    case 'approved':
      // payout.ts keeps why it isn't paid in review_note
      return {
        kind: 'pay_failed',
        reason: claim.review_note ?? "The payment hasn't gone through yet.",
      }
    case 'paid':
      return claim.award_sats !== null && claim.award_sats !== 0
        ? { kind: 'paid', awardSats: claim.award_sats, paymentHash: null }
        : null
    case 'paying':
    case 'expired':
      return null
  }
}

const HANDLERS: { [A in keyof ActionInput]: Handler<A> } = {
  async note(claim, input, actor) {
    await logClaimEvent(claim.id, 'note', actor, input.note)
    return { notified: null }
  },

  // Closed and expired claims stay closed: reviving one would skip the spot
  // and duplicate-merchant checks. The claimant claims again instead.
  async start_review(claim, _input, actor) {
    const moved = await setClaimStatus(claim.id, 'in_review', ['claimed', 'needs_info'], {
      reviewed_by: actor.id,
    })
    if (!moved) return conflict(`Cannot move a ${claim.status} claim into review`)
    await logClaimEvent(claim.id, 'start_review', actor)
    return { notified: null }
  },

  // The claimant gets HOLD_DAYS to answer; unanswered, the claim expires and its spot reopens
  async request_info(claim, input, actor) {
    const moved = await setClaimStatus(claim.id, 'needs_info', OPEN_CLAIM_STATUSES, {
      review_note: input.note,
      reviewed_by: actor.id,
      answer_within_days: HOLD_DAYS,
    })
    if (!moved) return conflict(`Claim is ${claim.status}`)
    await logClaimEvent(claim.id, 'request_info', actor, input.note)
    const asked = (await getClaimById(claim.id)) ?? claim
    return {
      notified: await notifyClaimant(asked, asked.bounty_title, {
        kind: 'needs_info',
        ask: input.note,
      }),
    }
  },

  // Never while a payment is in flight: the node may still pay it
  async close(claim, input, actor) {
    const moved = await setClaimStatus(claim.id, 'closed', CLOSABLE, {
      review_note: input.note,
      reviewed_by: actor.id,
    })
    if (!moved) return conflict(`A ${claim.status} claim can't be closed`)
    await logClaimEvent(claim.id, 'close', actor, input.note)
    return {
      notified: await notifyClaimant(claim, claim.bounty_title, {
        kind: 'closed',
        reason: input.note,
        bountySlug: claim.bounty_slug,
      }),
    }
  },

  // payout.ts writes its own events and DMs
  async pay(claim, input, actor) {
    const result = await payClaim(
      claim.id,
      {
        awardSats: input.award_sats,
        note: input.note,
        destinationRev: input.destination_rev,
        proof: { totp: input.totp },
      },
      actor,
    )
    return result.ok ? { notified: null, message: result.message } : result
  },

  async settle(claim) {
    await settleClaim(claim.id)
    return { notified: null }
  },

  async release(claim, input, actor) {
    const result = await releaseAttempt(
      claim.id,
      input.attempt_id,
      input.note,
      { totp: input.totp },
      actor,
    )
    return result.ok ? { notified: null, message: result.message } : result
  },

  // DMs the claimant about where the claim stands now, for a DM that never arrived
  async resend(claim, _input, actor) {
    const notice = currentNotice(claim)
    if (!notice) return conflict(`Nothing to resend for a ${claim.status} claim`)
    await logClaimEvent(claim.id, 'resend', actor)
    return { notified: await notifyClaimant(claim, claim.bounty_title, notice) }
  },
}

/** Runs the handler for `action` on its input. */
function handle<A extends keyof ActionInput>(
  action: A,
  input: ActionInput[A],
  claim: ClaimWithBounty,
  actor: Actor,
): Promise<Handled> {
  const handler: Handler<A> = HANDLERS[action]
  return handler(claim, input, actor)
}

export async function reviewClaim(
  id: string,
  input: ReviewAction,
  reviewer: { id: string; name: string },
): Promise<ReviewResult> {
  // A lapsed hold must not be acted on before the sweep marks it expired
  await expireStaleClaims()
  const claim = await getClaimById(id)
  if (!claim) return { ok: false, status: 404, error: 'Claim not found' }

  const result = await handle(input.action, input, claim, { id: reviewer.id, label: reviewer.name })
  if ('ok' in result) return result

  const { notified } = result
  if (notified) {
    await logClaimEvent(
      id,
      notified.ok ? 'dm_sent' : 'dm_failed',
      { label: 'system' },
      notified.ok ? input.action : `${input.action}: ${notified.reason}`,
    )
  }
  revalidateBountyPages(claim.bounty_slug)
  // Claims are never deleted; the read before the action stands in if this one finds nothing
  const updated = await getClaimById(id)
  return {
    ok: true,
    claim: updated ?? claim,
    notified: notified?.ok ?? true,
    message: result.message ?? null,
  }
}
