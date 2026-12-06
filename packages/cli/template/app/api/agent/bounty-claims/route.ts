import { NextResponse } from 'next/server'
import { requireApiKey } from '@/lib/require-api-key'
import { badRequest, isUuid } from '@/lib/bounty-api'
import { CLAIM_STATUSES, type ClaimStatus } from '@/lib/portal/config'
import { listClaims } from '@/lib/portal/claims'
import { hasText } from '@/lib/text'
import { log } from '@/lib/logger'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/agent/bounty-claims')

function isClaimStatus(s: string): s is ClaimStatus {
  return CLAIM_STATUSES.some((status) => status === s)
}

/**
 * Read-only claims list. Query: `status` (comma list), `bounty_id`, `limit`.
 * Agents triage claims; they never need to reach the claimant or touch money.
 * Approving and paying happen in /admin only.
 */
export async function GET(request: Request) {
  requirePortal()
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const url = new URL(request.url)
  const statusParam = url.searchParams.get('status')
  let statuses: ClaimStatus[] | undefined
  if (hasText(statusParam)) {
    const named = statusParam
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s !== '')
    statuses = named.filter(isClaimStatus)
    if (statuses.length < named.length)
      return badRequest(`status must be a comma list of: ${CLAIM_STATUSES.join(', ')}`)
  }
  const bountyId = url.searchParams.get('bounty_id') ?? undefined
  if (hasText(bountyId) && !isUuid(bountyId)) return badRequest('bounty_id must be a bounty id')
  const limit = Number(url.searchParams.get('limit') ?? 300)

  const claims = await listClaims({
    statuses,
    bountyId,
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, 500) : 300,
  })
  // Named fields only: a column added to claims later stays private until listed here.
  // Not listed: pubkey, payout destination, reviewer id, and the merchant matching keys (internal).
  const safe = claims.map((c) => ({
    id: c.id,
    bounty_id: c.bounty_id,
    bounty_slug: c.bounty_slug,
    bounty_title: c.bounty_title,
    bounty_track: c.bounty_track,
    bounty_award_sats: c.bounty_award_sats,
    bounty_award_is_max: c.bounty_award_is_max,
    name: c.name,
    merchant: c.merchant,
    amount_requested: c.amount_requested,
    proof_links: c.proof_links,
    proof_files: c.proof_files,
    notes: c.notes,
    show_on_ledger: c.show_on_ledger,
    status: c.status,
    hold_expires_at: c.hold_expires_at,
    submitted_at: c.submitted_at,
    review_note: c.review_note,
    reviewed_at: c.reviewed_at,
    award_sats: c.award_sats,
    paid_at: c.paid_at,
    created_at: c.created_at,
    updated_at: c.updated_at,
  }))
  logger.info('claims fetched', { count: safe.length, userId: auth.userId })
  return NextResponse.json(safe)
}
