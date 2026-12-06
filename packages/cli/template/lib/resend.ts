import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { render } from '@react-email/render'
import config from '@/site.config'
import { WelcomeEmail } from '@/emails/welcome'
import { log, maskEmail } from '@/lib/logger'
import { hasText } from '@/lib/text'

const logger = log('lib/resend')

const apiKey = process.env.RESEND_API_KEY

/** The Resend client; null without RESEND_API_KEY. */
export const resend = hasText(apiKey) ? new Resend(apiKey) : null

export const isResendConfigured = resend !== null

const audienceEnv = process.env.RESEND_AUDIENCE_ID

/**
 * The audience every subscriber joins and "All subscribers" sends to. Unset
 * until both RESEND_API_KEY and RESEND_AUDIENCE_ID are, so a set value means
 * subscriptions work.
 */
export const AUDIENCE_ID = isResendConfigured && hasText(audienceEnv) ? audienceEnv : undefined

/** The 503 a route answers when it needs Resend and it isn't set up. */
export function resendNotConfigured(): NextResponse {
  logger.warn('resend not configured')
  return NextResponse.json(
    {
      error:
        'Email is not configured. Set RESEND_API_KEY and RESEND_AUDIENCE_ID (see /docs?tab=resend).',
    },
    { status: 503 },
  )
}

/** Sender for every email the site sends. The domain must be verified in Resend. */
export const FROM = `${config.email.fromName} <${config.email.fromAddress}>`

/** Reply-To for every public email (broadcasts, welcome, receipts). */
export const REPLY_TO = config.email.replyTo ?? config.contact.email

/**
 * The segment id the segment picker offers for "All subscribers": a
 * broadcast to it goes to the whole audience.
 */
export const ALL_SUBSCRIBERS = 'all'

/** One segment, or the whole audience for ALL_SUBSCRIBERS; null when there is no audience. */
function broadcastRecipients(
  segmentId: string,
): { segmentId: string } | { audienceId: string } | null {
  if (segmentId !== ALL_SUBSCRIBERS) return { segmentId }
  return hasText(AUDIENCE_ID) ? { audienceId: AUDIENCE_ID } : null
}

/**
 * Creates and sends a broadcast to one segment, or to the whole audience for
 * ALL_SUBSCRIBERS. Resend's refusal comes back as `error`, never thrown.
 */
export async function sendBroadcast({
  name,
  subject,
  html,
  segmentId,
}: {
  name: string
  subject: string
  html: string
  segmentId: string
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!resend) return { ok: false, error: 'RESEND_API_KEY is not set' }
  const recipients = broadcastRecipients(segmentId)
  if (!recipients) return { ok: false, error: 'RESEND_AUDIENCE_ID is not set' }

  const { data, error } = await resend.broadcasts.create({
    name,
    from: FROM,
    replyTo: REPLY_TO,
    subject,
    html,
    ...recipients,
    send: true,
  })
  if (error) return { ok: false, error: error.message }
  return { ok: true, id: data.id }
}

interface SubscribeContactOptions {
  audienceId: string
  email: string
  firstName?: string
  lastName?: string
}

/**
 * Render and send the welcome email from `emails/welcome.tsx` (no dashboard
 * template needed). Failures are logged, never thrown: a subscription must
 * not fail because the welcome email didn't go out.
 */
async function sendWelcomeEmail(client: Resend, email: string, firstName?: string) {
  try {
    const html = await render(WelcomeEmail({ name: firstName }))
    const subject = hasText(firstName) ? `${firstName}, you're in.` : "You're in."
    const { error } = await client.emails.send({
      from: FROM,
      replyTo: REPLY_TO,
      to: email,
      subject,
      html,
    })
    if (error) {
      logger.warn('failed to send welcome email', {
        email: maskEmail(email),
        error: error.message,
      })
    }
  } catch (err) {
    logger.warn('welcome email threw', { email: maskEmail(email), err })
  }
}

/**
 * Create a Resend contact, send the welcome email, and (if
 * `RESEND_GENERAL_SEGMENT_ID` is set) add them to the general segment used
 * for newsletter broadcasts.
 *
 * Welcome-email and segment-add failures are logged but do not fail the
 * subscription itself.
 */
export async function subscribeContact({
  audienceId,
  email,
  firstName,
  lastName,
}: SubscribeContactOptions) {
  // Callers hold an AUDIENCE_ID, which is only set alongside the API key.
  if (!resend) throw new Error('RESEND_API_KEY is not set')

  const result = await resend.contacts.create({
    audienceId,
    email,
    ...(hasText(firstName) ? { firstName } : {}),
    ...(hasText(lastName) ? { lastName } : {}),
  })

  if (result.error) return result

  await sendWelcomeEmail(resend, email, firstName)

  const segmentId = process.env.RESEND_GENERAL_SEGMENT_ID
  if (!hasText(segmentId)) return result

  const { error: segmentError } = await resend.contacts.segments.add({
    contactId: result.data.id,
    segmentId,
  })

  if (segmentError) {
    logger.warn('failed to add contact to general segment', {
      contactId: result.data.id,
      error: segmentError.message,
    })
  }

  return result
}
