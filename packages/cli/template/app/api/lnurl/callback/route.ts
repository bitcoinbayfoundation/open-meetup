import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { log } from '@/lib/logger'
import { trackServer } from '@/lib/analytics'
import {
  COMMENT_MAX_LENGTH,
  MAX_SENDABLE_MSAT,
  MIN_SENDABLE_MSAT,
  lightningAddress,
} from '@/lib/lightning-address'
import { createInvoice } from '@/lib/lnd'
import { hasText } from '@/lib/text'

const logger = log('api/lnurl/callback')

/**
 * LNURL-pay callback (LUD-06) for the Lightning Address.
 *
 * Wallets call:  GET /api/lnurl/callback?amount=<millisats>[&comment=...][&nostr=...]
 *
 * This route creates a BOLT11 invoice on our LND node and returns it to the wallet.
 */

const INVOICE_EXPIRY_SECONDS = 3600

function lnurlError(reason: string) {
  return NextResponse.json({ status: 'ERROR', reason })
}

/** A query parameter that is set and not empty, else undefined. */
function param(searchParams: URLSearchParams, name: string): string | undefined {
  const value = searchParams.get(name)
  return hasText(value) ? value : undefined
}

export async function GET(req: NextRequest) {
  if (!lightningAddress) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { searchParams } = req.nextUrl

  // --- Validate amount ---
  const amountStr = searchParams.get('amount')
  if (!hasText(amountStr)) return lnurlError('Missing amount parameter')

  const amount = Number(amountStr)
  if (!Number.isFinite(amount) || amount < MIN_SENDABLE_MSAT || amount > MAX_SENDABLE_MSAT) {
    return lnurlError(
      `Amount must be between ${MIN_SENDABLE_MSAT} and ${MAX_SENDABLE_MSAT} millisatoshis`,
    )
  }

  // --- Optional comment (LUD-12) ---
  const comment = param(searchParams, 'comment')
  if (comment !== undefined && comment.length > COMMENT_MAX_LENGTH) {
    return lnurlError(`Comment exceeds ${COMMENT_MAX_LENGTH} characters`)
  }

  // --- Optional Nostr zap request (NIP-57 / LUD-18), only when zaps are on ---
  const nostr = lightningAddress.zapPubkey === undefined ? undefined : param(searchParams, 'nostr')

  // LUD-06 requires the invoice description_hash = SHA256(metadata).
  // For a NIP-57 zap request it is SHA256(zap request event JSON) instead.
  const hashSource = nostr ?? lightningAddress.metadata
  const descriptionHash = createHash('sha256').update(hashSource).digest('base64')

  try {
    const invoice = await createInvoice({
      amountMsat: amount,
      expirySeconds: INVOICE_EXPIRY_SECONDS,
      descriptionHash,
      memo: comment,
    })
    await trackServer('lightning_invoice_created', { sats: Math.round(amount / 1000) })

    return NextResponse.json(
      { pr: invoice.paymentRequest, routes: [] },
      { headers: { 'Access-Control-Allow-Origin': '*' } },
    )
  } catch (err) {
    logger.error('LND invoice error', { err })
    return lnurlError('Lightning service unavailable')
  }
}
