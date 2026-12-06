import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { badRequest, isUuid, notFound, readJsonObject, unauthorized } from '@/lib/bounty-api'
import { revalidateBountyPages } from '@/lib/portal/bounties'
import { getClaimById, hideClaimFromLedger } from '@/lib/portal/claims'
import { parseReviewAction, reviewClaim } from '@/lib/portal/review'
import { log } from '@/lib/logger'
import { hasText } from '@/lib/text'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/admin/bounty-claims/[id]')

// Paying runs here. Must equal PAY_MAX_DURATION_S in lib/portal/config.ts,
// which bounds how long before a missing payment may be released.
export const maxDuration = 60

/** Reviewer action. Body: { action, note?, award_sats?, destination_rev?, totp?, attempt_id? }. Returns the claim, `notified` and `message`. */
export async function POST(request: Request, ctx: RouteContext<'/api/admin/bounty-claims/[id]'>) {
  requirePortal()
  const session = await requireAdminApi()
  if (!session) return unauthorized()

  const { id } = await ctx.params
  if (!isUuid(id)) return notFound('Claim')
  const body = await readJsonObject(request)
  if (!body) return badRequest('Send a JSON object.')
  const action = parseReviewAction(body)
  if (typeof action === 'string') return badRequest(action)

  const result = await reviewClaim(id, action, {
    id: session.user.id,
    name: hasText(session.user.name) ? session.user.name : session.user.email,
  })
  logger.info('review action', {
    id,
    action: action.action,
    ok: result.ok,
    userId: session.user.id,
  })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  // The sealed destination stays on the server; the label says where the sats go
  const claim = { ...result.claim, payout_destination: undefined }
  return NextResponse.json({ claim, notified: result.notified, message: result.message })
}

/**
 * Hides the claimant's name on the public ledger. Body: { show_on_ledger: false }.
 * Only the claimant can put their name on the ledger, so `true` is refused.
 */
export async function PATCH(request: Request, ctx: RouteContext<'/api/admin/bounty-claims/[id]'>) {
  requirePortal()
  const session = await requireAdminApi()
  if (!session) return unauthorized()

  const { id } = await ctx.params
  if (!isUuid(id)) return notFound('Claim')
  const body = await readJsonObject(request)
  if (body?.show_on_ledger !== false) {
    return badRequest(
      'show_on_ledger can only be set to false. Only the claimant can show their name on the ledger.',
    )
  }

  const claim = await getClaimById(id)
  if (!claim) return notFound('Claim')
  await hideClaimFromLedger(id, {
    id: session.user.id,
    label: hasText(session.user.name) ? session.user.name : session.user.email,
  })
  revalidateBountyPages(claim.bounty_slug)
  logger.info('hidden from ledger', { id, userId: session.user.id })
  return NextResponse.json({ ok: true, show_on_ledger: false })
}
