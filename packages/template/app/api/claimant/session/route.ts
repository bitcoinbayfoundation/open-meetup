import { NextResponse } from 'next/server'
import { nip19 } from 'nostr-tools'
import { getClaimant, isSameOrigin, signIn, signOut } from '@/lib/portal/nostr-session'
import { senderNpub } from '@/lib/portal/notify'
import { requirePortal } from '@/lib/portal/enabled'

/** Who is signed in, if anyone, and the npub our DMs come from. */
export async function GET() {
  requirePortal()
  const claimant = await getClaimant()
  if (!claimant)
    return NextResponse.json({ error: 'Not signed in.', dm_from: senderNpub() }, { status: 401 })
  return NextResponse.json({ npub: nip19.npubEncode(claimant.pubkey), dm_from: senderNpub() })
}

/** Sign in with a NIP-98 event. See lib/portal/nostr-session.ts. */
export async function POST(request: Request) {
  requirePortal()
  const result = await signIn(request)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 401 })
  return NextResponse.json({ npub: nip19.npubEncode(result.claimant.pubkey) })
}

export async function DELETE(request: Request) {
  requirePortal()
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Bad request.' }, { status: 403 })
  await signOut()
  return NextResponse.json({ ok: true })
}
