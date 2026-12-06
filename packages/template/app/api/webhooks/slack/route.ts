import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { z } from 'zod'
import { log } from '@/lib/logger'

const logger = log('webhook/slack')

const SIGNING_SECRET = process.env.SLACK_SIGNING_SECRET ?? ''

/** The fields of a Slack Events API request that we read. */
const SlackEnvelope = z
  .object({ type: z.unknown(), challenge: z.unknown(), event: z.unknown() })
  .partial()
const SlackEvent = z
  .object({
    type: z.unknown(),
    bot_id: z.unknown(),
    subtype: z.unknown(),
    text: z.string().nullish(),
  })
  .partial()

function verifySlackSignature(signature: string, timestamp: string, body: string): boolean {
  const baseString = `v0:${timestamp}:${body}`
  const hmac = crypto.createHmac('sha256', SIGNING_SECRET).update(baseString).digest('hex')
  const expected = `v0=${hmac}`
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
}

export async function POST(request: Request) {
  logger.info('POST entry')
  const body = await request.text()
  const timestamp = request.headers.get('x-slack-request-timestamp') ?? ''
  const signature = request.headers.get('x-slack-signature') ?? ''

  // Reject requests older than 5 minutes (replay protection)
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) {
    logger.warn('request too old, rejecting')
    return NextResponse.json({ error: 'Request too old' }, { status: 403 })
  }

  // Verify signature
  if (SIGNING_SECRET === '' || !verifySlackSignature(signature, timestamp, body)) {
    logger.warn('invalid signature')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 403 })
  }

  // A body that doesn't parse throws, as it always has.
  const payload = SlackEnvelope.parse(JSON.parse(body))

  // Handle Slack URL verification challenge
  if (payload.type === 'url_verification') {
    logger.info('url_verification challenge')
    return NextResponse.json({ challenge: payload.challenge })
  }

  // Handle event callbacks
  if (payload.type === 'event_callback') {
    const event = SlackEvent.parse(payload.event)

    // Ignore bot messages to prevent loops
    if (Boolean(event.bot_id) || event.subtype === 'bot_message') {
      return NextResponse.json({ ok: true })
    }

    // Log the event
    logger.info('event_callback received', { type: event.type, text: event.text?.slice(0, 100) })
  }

  logger.info('webhook processed successfully')
  return NextResponse.json({ ok: true })
}
