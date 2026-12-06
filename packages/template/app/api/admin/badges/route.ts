import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { badRequest, readJsonObject, unauthorized } from '@/lib/bounty-api'
import { BADGES } from '@/lib/portal/config'
import { pubkeyOf } from '@/lib/portal/npub'
import { markBadgeIssued } from '@/lib/portal/ledger'
import { hasText } from '@/lib/text'
import { requirePortal } from '@/lib/portal/enabled'

/** Body: { npub, badge }. Records that the badge was issued on nostr. */
export async function POST(request: Request) {
  requirePortal()
  const session = await requireAdminApi()
  if (!session) return unauthorized()

  const body = await readJsonObject(request)
  if (!body) return badRequest('Send a JSON object.')
  const pubkey = typeof body.npub === 'string' ? pubkeyOf(body.npub) : null
  if (!hasText(pubkey)) return badRequest("npub must be the contributor's npub1…")
  if (typeof body.badge !== 'string' || !BADGES.some((b) => b.id === body.badge)) {
    return badRequest(`badge must be one of: ${BADGES.map((b) => b.id).join(', ')}`)
  }
  await markBadgeIssued(pubkey, body.badge, session.user.id)
  return NextResponse.json({ ok: true })
}
