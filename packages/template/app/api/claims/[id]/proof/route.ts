import { NextResponse } from 'next/server'
import { readJsonObject } from '@/lib/bounty-api'
import { log } from '@/lib/logger'
import { trackServer } from '@/lib/analytics'
import { addProof } from '@/lib/portal/claims'
import { trimOrNull } from '@/lib/portal/db-utils'
import { parseProof } from '@/lib/portal/proof'
import { notifyClaim } from '@/lib/portal/notify'
import { getClaimant, isSameOrigin } from '@/lib/portal/nostr-session'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/claims/proof')

/** The signed-in claimant adds proof to their own claim. */
export async function POST(request: Request, ctx: RouteContext<'/api/claims/[id]/proof'>) {
  requirePortal()
  try {
    if (!isSameOrigin(request)) return NextResponse.json({ error: 'Bad request.' }, { status: 403 })
    const claimant = await getClaimant()
    if (!claimant) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })

    const { id } = await ctx.params
    const body = await readJsonObject(request)
    if (!body) return NextResponse.json({ error: 'Send a JSON object.' }, { status: 400 })

    const proof = parseProof(body)
    if (proof.errors.length > 0) {
      return NextResponse.json({ error: proof.errors[0] }, { status: 400 })
    }

    const result = await addProof(id, claimant.pubkey, {
      proof_links: proof.proof_links,
      proof_files: proof.proof_files,
      notes: trimOrNull(body.notes, 4000),
    })
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    const { claim } = result
    // A note alone on a held claim leaves it on hold
    await notifyClaim(claim, claim.status === 'in_review' ? 'proof_added' : 'note_added')
    await trackServer('bounty_proof_added', { bounty: claim.bounty_slug })
    return NextResponse.json({ status: claim.status })
  } catch (err) {
    logger.error('add proof failed', { err })
    return NextResponse.json({ error: 'Something went wrong. Try again.' }, { status: 500 })
  }
}
