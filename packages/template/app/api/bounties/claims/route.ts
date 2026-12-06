import { NextResponse } from 'next/server'
import { readJsonObject, type JsonObject } from '@/lib/bounty-api'
import { log } from '@/lib/logger'
import { trackServer } from '@/lib/analytics'
import { randomUUID } from 'node:crypto'
import {
  createClaim,
  findOpenClaim,
  logClaimEvent,
  type ClaimWithBounty,
} from '@/lib/portal/claims'
import { getPublicBountyBySlug } from '@/lib/portal/bounties'
import { prepareDestination } from '@/lib/portal/destination'
import { trimOrNull } from '@/lib/portal/db-utils'
import { containsUrl } from '@/lib/portal/text'
import { parseProof } from '@/lib/portal/proof'
import { notifyClaim, notifyClaimant } from '@/lib/portal/notify'
import { getClaimant, isSameOrigin } from '@/lib/portal/nostr-session'
import { NodeError } from '@/lib/ldk'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/bounties/claims')

/** The receipt total as dollars and cents, or undefined when it isn't one. */
function receiptTotal(amountRaw: string): string | undefined {
  const n = Number(amountRaw.replace(/[$,]/g, ''))
  if (!Number.isFinite(n) || n <= 0 || n > 100_000) return undefined
  return n.toFixed(2)
}

type ClaimFields =
  | {
      ok: true
      slug: string
      name: string
      merchant: string | null
      notes: string | null
      amount_requested: string | null
    }
  | { ok: false; error: string }

/** The claim's text fields, trimmed and checked, or the first problem with them. */
function readClaimFields(body: JsonObject): ClaimFields {
  const slug = trimOrNull(body.slug, 120)
  const name = trimOrNull(body.name, 120)
  const merchant = trimOrNull(body.merchant, 300)
  const notes = trimOrNull(body.notes, 4000)
  const amountRaw = trimOrNull(body.amount_requested, 20)

  if (slug === null || name === null) {
    return { ok: false, error: 'Enter the name you want on the ledger.' }
  }
  // Both go into DMs and staff notifications, which turn web addresses into links
  if (containsUrl(name)) {
    return { ok: false, error: 'Enter your name without a web address.' }
  }
  if (merchant !== null && containsUrl(merchant)) {
    return {
      ok: false,
      error: "Enter the merchant's name and street address, not a web address.",
    }
  }

  let amount_requested: string | null = null
  if (amountRaw !== null) {
    const total = receiptTotal(amountRaw)
    if (total === undefined) {
      return { ok: false, error: 'Enter the receipt total as a dollar amount.' }
    }
    amount_requested = total
  }
  return { ok: true, slug, name, merchant, notes, amount_requested }
}

/** Tell the claimant their claim arrived, tell staff, and count it. */
async function announceClaim(claim: ClaimWithBounty) {
  const notified = await notifyClaimant(claim, claim.bounty_title, { kind: 'received' })
  await logClaimEvent(
    claim.id,
    notified.ok ? 'dm_sent' : 'dm_failed',
    { label: 'system' },
    notified.ok ? 'claim_received' : `claim_received: ${notified.reason}`,
  )
  await notifyClaim(claim, claim.status === 'in_review' ? 'submitted' : 'claimed')
  await trackServer('bounty_claimed', {
    bounty: claim.bounty_slug,
    with_proof: claim.status === 'in_review',
  })
}

/** The signed-in claimant claims a bounty. Returns the claim's id, so the form can take them to it. */
export async function POST(request: Request) {
  requirePortal()
  try {
    if (!isSameOrigin(request)) return NextResponse.json({ error: 'Bad request.' }, { status: 403 })
    const claimant = await getClaimant()
    if (!claimant)
      return NextResponse.json({ error: 'Sign in with nostr to claim.' }, { status: 401 })

    const body = await readJsonObject(request)
    if (!body) return NextResponse.json({ error: 'Send a JSON object.' }, { status: 400 })

    const fields = readClaimFields(body)
    if (!fields.ok) return NextResponse.json({ error: fields.error }, { status: 400 })
    const { slug, name, merchant, notes, amount_requested } = fields

    const proof = parseProof(body)
    if (proof.errors.length > 0) {
      return NextResponse.json({ error: proof.errors[0] }, { status: 400 })
    }

    // A second claim lands on the first before anything is checked; nothing sent with it is saved
    const open = await findOpenClaim(slug, claimant.pubkey)
    if (open)
      return NextResponse.json({
        id: open.id,
        status: open.status,
        hold_expires_at: open.hold_expires_at,
        duplicate: true,
      })

    // Every claim says where its sats go, checked against the award before it's filed
    const listed = await getPublicBountyBySlug(slug)
    if (!listed) return NextResponse.json({ error: 'Bounty not found.' }, { status: 404 })
    const id = randomUUID()
    const prepared = await prepareDestination(trimOrNull(body.payout, 2000) ?? '', id, {
      sats: listed.award_sats,
      isMax: listed.award_is_max,
    })
    if (!prepared.ok)
      return NextResponse.json({ error: prepared.error, field: 'payout' }, { status: 400 })

    const result = await createClaim({
      id,
      destination: { sealed: prepared.sealed, label: prepared.label },
      slug,
      pubkey: claimant.pubkey,
      name,
      merchant,
      amount_requested,
      proof_links: proof.proof_links,
      proof_files: proof.proof_files,
      notes,
      show_on_ledger: body.show_on_ledger !== false,
    })
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    const { claim, duplicate } = result
    const response = {
      id: claim.id,
      status: claim.status,
      hold_expires_at: claim.hold_expires_at,
      duplicate,
    }
    if (duplicate) return NextResponse.json(response)

    await announceClaim(claim)
    return NextResponse.json(response)
  } catch (err) {
    if (err instanceof NodeError) {
      return NextResponse.json(
        { error: "We couldn't check where your sats go right now. Try again in a minute." },
        { status: 503 },
      )
    }
    logger.error('claim failed', { err })
    return NextResponse.json({ error: 'Something went wrong. Try again.' }, { status: 500 })
  }
}
