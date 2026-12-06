import { NextResponse } from 'next/server'
import { readJsonObject } from '@/lib/bounty-api'
import { log } from '@/lib/logger'
import {
  getOwnClaim,
  logClaimEvent,
  setDestination,
  type ClaimWithBounty,
} from '@/lib/portal/claims'
import { prepareDestination } from '@/lib/portal/destination'
import { revalidateBountyPages } from '@/lib/portal/bounties'
import { trimOrNull } from '@/lib/portal/db-utils'
import { notifyClaim, notifyClaimant } from '@/lib/portal/notify'
import { getClaimant, isSameOrigin } from '@/lib/portal/nostr-session'
import { NodeError } from '@/lib/ldk'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/claims/destination')

/** Once a reviewer sets the award it is exact; before that, the bounty says */
function awardOf(claim: ClaimWithBounty) {
  return claim.award_sats != null && claim.award_sats !== 0
    ? { sats: claim.award_sats, isMax: false }
    : { sats: claim.bounty_award_sats, isMax: claim.bounty_award_is_max }
}

/** The signed-in claimant sets where their sats go. Body: { payout, rev }. */
export async function PUT(request: Request, ctx: RouteContext<'/api/claims/[id]/destination'>) {
  requirePortal()
  try {
    if (!isSameOrigin(request)) return NextResponse.json({ error: 'Bad request.' }, { status: 403 })
    const claimant = await getClaimant()
    if (!claimant) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })

    const { id } = await ctx.params
    const claim = await getOwnClaim(id, claimant.pubkey)
    if (!claim) return NextResponse.json({ error: 'Claim not found.' }, { status: 404 })

    const body = await readJsonObject(request)
    const payout = trimOrNull(body?.payout, 2000)
    const rev = Number(body?.rev)
    if (payout === null || !Number.isInteger(rev))
      return NextResponse.json({ error: 'Paste where your sats should go.' }, { status: 400 })

    const prepared = await prepareDestination(payout, claim.id, awardOf(claim))
    if (!prepared.ok) return NextResponse.json({ error: prepared.error }, { status: 400 })

    const next = await setDestination(claim.id, claimant.pubkey, rev, prepared)
    if (next === null)
      return NextResponse.json(
        { error: 'This claim changed. Reload and try again.' },
        { status: 409 },
      )

    // Staff hear of it: a needs-info claim is back in review, and an approved one can be paid again
    await notifyClaim(
      { ...claim, status: next.status, payout_destination_label: prepared.label },
      'destination_changed',
    )

    // A changed destination is the one thing a stolen session would do: tell the key's owner
    const notified = await notifyClaimant(claim, claim.bounty_title, {
      kind: 'destination_changed',
      label: prepared.label,
    })
    await logClaimEvent(
      claim.id,
      notified.ok ? 'dm_sent' : 'dm_failed',
      { label: 'system' },
      notified.ok ? 'destination_changed' : `destination_changed: ${notified.reason}`,
    )
    revalidateBountyPages(claim.bounty_slug)
    return NextResponse.json({ label: prepared.label, rev: next.rev })
  } catch (err) {
    if (err instanceof NodeError) {
      return NextResponse.json(
        { error: "We couldn't check where your sats go right now. Try again in a minute." },
        { status: 503 },
      )
    }
    logger.error('set destination failed', { err })
    return NextResponse.json({ error: 'Something went wrong. Try again.' }, { status: 500 })
  }
}
