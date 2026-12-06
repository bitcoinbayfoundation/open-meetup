import { NextResponse } from 'next/server'
import { readJsonObject } from '@/lib/bounty-api'
import { randomUUID } from 'crypto'
import { getBaseUrl } from '@/lib/get-host'
import { log } from '@/lib/logger'
import { trackServer } from '@/lib/analytics'
import { getPublicBountyBySlug } from '@/lib/portal/bounties'
import { trimOrNull } from '@/lib/portal/db-utils'
import { containsUrl } from '@/lib/portal/text'
import { isZapriteConfigured, zaprite } from '@/lib/zaprite'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/bounties/fund')

interface FundOrder {
  label: string
  tags: string[]
  metadata?: { [key: string]: string }
  email: 'OPTIONAL' | 'REQUIRED'
}

/** What the funder pays for: an open bounty by slug, or a new one they name. */
type FundTarget = { slug: string } | { title: string }

function fundTarget(slug: string | null, title: string | null): FundTarget | null {
  if (slug !== null) return { slug }
  if (title !== null) return { title }
  return null
}

/** Why the amount or text can't be funded, or null when it can. */
function invalidReason(title: string | null, details: string | null, cents: number) {
  if (!Number.isFinite(cents) || cents < 100 || cents > 10_000_000) {
    return NextResponse.json({ error: 'Minimum is $1.00.' }, { status: 400 })
  }
  // Both reach staff notifications, which turn web addresses into links
  if ((title !== null && containsUrl(title)) || (details !== null && containsUrl(details))) {
    return NextResponse.json(
      { error: 'Describe the bounty without web addresses.' },
      { status: 400 },
    )
  }
  return null
}

/** The order for an open bounty by slug, or null when there is no such bounty. */
async function existingBountyOrder(slug: string): Promise<FundOrder | null> {
  const bounty = await getPublicBountyBySlug(slug)
  if (!bounty) return null
  return {
    label: `Fund a bounty: ${bounty.title}`,
    tags: ['donation', 'bounty-fund', slug],
    email: 'OPTIONAL',
  }
}

/** A bounty the funder names: it travels on the order for a Node Lead to set up. */
function newBountyOrder(title: string, details: string | null): FundOrder {
  return {
    label: `New bounty: ${title}`,
    tags: ['donation', 'bounty-fund', 'new-bounty'],
    metadata: { bountyTitle: title, ...(details === null ? {} : { bountyDetails: details }) },
    email: 'REQUIRED',
  }
}

/**
 * Funds a bounty through a Zaprite checkout. Body: { amount, slug } for an
 * open bounty, or { amount, title, details? } to name a new one. A named
 * bounty travels on the order (label and metadata) and reaches the team with
 * the paid-order message (app/api/webhooks/zaprite); Zaprite asks for an
 * email so a Node Lead can reach the funder about it.
 */
export async function POST(request: Request) {
  requirePortal()
  if (!isZapriteConfigured)
    return NextResponse.json({ error: "Funding a bounty isn't set up yet." }, { status: 503 })
  try {
    const body = await readJsonObject(request)
    if (!body) return NextResponse.json({ error: 'Send a JSON object.' }, { status: 400 })
    const slug = trimOrNull(body.slug, 120)
    const title = trimOrNull(body.title, 120)
    const details = trimOrNull(body.details, 1000)
    const cents = Math.round(Number(body.amount) * 100)

    const target = fundTarget(slug, title)
    if (target === null) {
      return NextResponse.json(
        { error: 'Pick a bounty, or say what should get done.' },
        { status: 400 },
      )
    }
    const invalid = invalidReason(title, details, cents)
    if (invalid) return invalid

    const order =
      'slug' in target
        ? await existingBountyOrder(target.slug)
        : newBountyOrder(target.title, details)
    if (!order) return NextResponse.json({ error: 'Bounty not found.' }, { status: 404 })

    const baseUrl = getBaseUrl()
    const fundId = `bfund_${randomUUID().replace(/-/g, '').slice(0, 16)}`

    const result = await zaprite.orderCreate({
      body: {
        amount: cents,
        currency: 'USD',
        label: order.label,
        externalUniqId: fundId,
        redirectUrl: `${baseUrl}/donate/thank-you?order=${fundId}`,
        tags: order.tags,
        ...(order.metadata ? { metadata: order.metadata } : {}),
        customerFields: { name: 'OPTIONAL', email: order.email },
      },
    })

    if (result.error) {
      const msg = (result.error as { message?: string }).message ?? 'Failed to create order'
      logger.error('zaprite order creation failed', { fundId, error: msg })
      return NextResponse.json({ error: msg }, { status: 500 })
    }

    logger.info('bounty fund order created', { fundId, slug, named: slug === null, cents })
    await trackServer('bounty_fund_checkout_created', {
      bounty: slug ?? 'new',
      amount_usd: cents / 100,
    })
    return NextResponse.json({ checkoutUrl: result.data.checkoutUrl, orderId: result.data.id })
  } catch (err) {
    logger.error('bounty fund API error', { err })
    return NextResponse.json({ error: 'Something went wrong. Try again.' }, { status: 500 })
  }
}
