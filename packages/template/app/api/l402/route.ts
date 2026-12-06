import { NextRequest, NextResponse } from 'next/server'
import config from '@/site.config'
import {
  PRICE_SATS,
  challengeHeader,
  isL402Enabled,
  mintToken,
  parseAuthHeader,
  preimageMatchesHash,
  verifyToken,
} from '@/lib/l402'
import { createInvoice, isInvoiceSettled } from '@/lib/lnd'
import { randomJoke } from '@/lib/l402-jokes'
import { sendNotification } from '@/lib/notify'
import { log } from '@/lib/logger'
import { hasText } from '@/lib/text'

const logger = log('l402')

const INVOICE_EXPIRY_SECONDS = 3600

// In-memory dedup of payment-hash notifications. Serverless instances are
// ephemeral so at worst we get one extra notification per cold start — far
// better than one on every retry with the same preimage.
const notifiedHashes = new Set<string>()

function notifyPaymentSettled(paymentHashHex: string, req: NextRequest) {
  if (notifiedHashes.has(paymentHashHex)) return
  notifiedHashes.add(paymentHashHex)

  const userAgentHeader = req.headers.get('user-agent')
  const userAgent = hasText(userAgentHeader) ? userAgentHeader.slice(0, 100) : 'unknown'
  const shortHash = `${paymentHashHex.slice(0, 8)}…${paymentHashHex.slice(-6)}`
  const text = [
    `⚡️ *L402 payment settled* · *${PRICE_SATS} sats*`,
    '',
    '*Endpoint:* `/api/l402`',
    `*Payment hash:* \`${shortHash}\``,
    `*User-Agent:* \`${userAgent.replace(/`/g, '')}\``,
  ].join('\n')

  // Fire and forget: a failed notification never breaks the response.
  sendNotification(text).catch((err: unknown) => {
    logger.error('notify failed', { err, paymentHashHex })
  })
}

/**
 * L402 tip jar.
 *
 *   Unauthenticated -> 402 Payment Required + WWW-Authenticate header
 *                      containing a fresh invoice and an opaque token.
 *   Authenticated   -> 200 with a thank-you and a (bad) bitcoin joke.
 *
 * See lib/l402.ts for protocol details.
 */

export const dynamic = 'force-dynamic'

async function handle(req: NextRequest): Promise<NextResponse> {
  if (!isL402Enabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const auth = parseAuthHeader(req.headers.get('authorization'))
  if (!auth) return challenge402()

  const payload = verifyToken(auth.token)
  if (!payload) {
    return NextResponse.json({ error: 'Invalid or tampered token' }, { status: 401 })
  }

  if (!preimageMatchesHash(auth.preimageHex, payload.ph)) {
    return NextResponse.json(
      { error: "Preimage does not match token's payment hash" },
      { status: 401 },
    )
  }

  let settled: boolean
  try {
    settled = await isInvoiceSettled(payload.ph)
  } catch (err) {
    logger.error('LND lookup failed', { err })
    return NextResponse.json({ error: 'Lightning service unavailable' }, { status: 503 })
  }

  // The preimage is right but LND hasn't seen the settlement yet: challenge
  // again so the client knows to wait or pay.
  if (!settled) return challenge402()

  notifyPaymentSettled(payload.ph, req)

  return NextResponse.json({
    thanks: `Thank you for paying via Lightning. ${config.org.name} appreciates it.`,
    joke: randomJoke(),
    paid_sats: PRICE_SATS,
  })
}

async function challenge402(): Promise<NextResponse> {
  let invoice: { paymentRequest: string; paymentHashHex: string }
  try {
    invoice = await createInvoice({
      amountMsat: PRICE_SATS * 1000,
      expirySeconds: INVOICE_EXPIRY_SECONDS,
      memo: `${config.org.name} L402 tip`,
    })
  } catch (err) {
    logger.error('invoice creation failed', { err })
    return NextResponse.json({ error: 'Lightning service unavailable' }, { status: 503 })
  }

  const token = mintToken(invoice.paymentHashHex)

  return NextResponse.json(
    {
      error: 'Payment Required',
      price_sats: PRICE_SATS,
      invoice: invoice.paymentRequest,
      macaroon: token,
      instructions:
        'Pay the invoice, then retry with header: Authorization: L402 <macaroon>:<preimage_hex>',
    },
    {
      status: 402,
      headers: {
        'WWW-Authenticate': challengeHeader(token, invoice.paymentRequest),
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': 'WWW-Authenticate',
      },
    },
  )
}

export async function GET(req: NextRequest) {
  return handle(req)
}

export async function POST(req: NextRequest) {
  return handle(req)
}
