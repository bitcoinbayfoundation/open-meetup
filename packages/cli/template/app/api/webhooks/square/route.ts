import { NextResponse } from 'next/server'
import { isDbConfigured, pool } from '@/lib/db'
import { log } from '@/lib/logger'
import { isSquareConfigured, webhookSignatureKey } from '@/lib/square/client'
import { verifySquareSignature } from '@/lib/square/verify'
import { handleSquareEvent } from '@/lib/square/events'
import { SquareEventEnvelope } from '@/lib/square/types'
import { getBaseUrl } from '@/lib/get-host'
import { hasText } from '@/lib/text'

const logger = log('webhook/square')

/**
 * Square webhook receiver.
 *
 * Contract:
 *   1. Read raw body (never .json() first — HMAC needs raw bytes).
 *   2. Verify `x-square-hmacsha256-signature` against `notification_url + rawBody`.
 *   3. Dedup by `event.event_id` via `square_webhook_log` (when there is a database).
 *   4. Route to `handleSquareEvent` — notification + Resend side effects.
 *   5. Return 200 quickly regardless (Square retries for 72h on non-2xx).
 *
 * Env (see lib/square/client.ts for the sandbox variants):
 *   SQUARE_ACCESS_TOKEN, SQUARE_WEBHOOK_SIGNATURE_KEY — required; 404 without them
 *   SQUARE_WEBHOOK_URL — optional override for the URL used in the HMAC
 *                        payload. Defaults to `${getBaseUrl()}/api/webhooks/square`.
 */
export async function POST(request: Request) {
  if (!isSquareConfigured) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const rawBody = await request.text()
  const signature = request.headers.get('x-square-hmacsha256-signature')

  const configuredUrl = process.env.SQUARE_WEBHOOK_URL
  const notificationUrl = hasText(configuredUrl)
    ? configuredUrl
    : `${getBaseUrl()}/api/webhooks/square`

  if (!verifySquareSignature(notificationUrl, rawBody, signature, webhookSignatureKey)) {
    logger.warn('signature verification failed', {
      hasSignature: hasText(signature),
      notificationUrl,
    })
    return NextResponse.json({ ok: false, error: 'invalid signature' }, { status: 401 })
  }

  let evt: SquareEventEnvelope
  try {
    evt = SquareEventEnvelope.parse(JSON.parse(rawBody))
  } catch (err) {
    logger.error('failed to parse body after signature verified', { err })
    return NextResponse.json({ ok: true }) // ack — do not let Square retry a bad-JSON event forever
  }

  logger.info('incoming event', {
    eventId: evt.event_id,
    type: evt.type,
    merchantId: evt.merchant_id,
  })

  if (isDbConfigured && (await isDuplicate(evt))) {
    logger.info('duplicate event — skipping', { eventId: evt.event_id })
    return NextResponse.json({ ok: true })
  }

  try {
    await handleSquareEvent(evt)
  } catch (err) {
    logger.error('event handler threw', { err })
  }

  return NextResponse.json({ ok: true })
}

/** Records the event; true when it was already recorded. A failed write counts as new. */
async function isDuplicate(evt: SquareEventEnvelope): Promise<boolean> {
  try {
    const { rowCount } = await pool.query(
      `INSERT INTO square_webhook_log (event_id, event_type) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [evt.event_id, evt.type],
    )
    return (rowCount ?? 0) === 0
  } catch (err) {
    // Better to double-notify than to lose an event.
    logger.error('dedup DB error (proceeding anyway)', { err })
    return false
  }
}
