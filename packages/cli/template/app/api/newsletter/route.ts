import { z } from 'zod'
import { AUDIENCE_ID, resendNotConfigured, subscribeContact } from '@/lib/resend'
import { log, maskEmail } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { trackServer } from '@/lib/analytics'
import { hasText } from '@/lib/text'

const logger = log('api/newsletter')

/** The form's fields, each checked below. Anything but an object sends none. */
const NewsletterBody = z
  .object({ name: z.unknown(), email: z.unknown(), website: z.unknown() })
  .partial()
  .catch({})

/** First word of the name, and the rest when there is any. */
function splitName(name: string | undefined) {
  if (!hasText(name)) return { firstName: undefined, lastName: undefined }
  const words = name.trim().split(' ')
  const rest = words.slice(1).join(' ')
  return { firstName: words[0], lastName: rest === '' ? undefined : rest }
}

/** The email to subscribe, or the response refusing it. */
function readEmail(email: unknown): string | NextResponse {
  if (typeof email !== 'string' || email.trim() === '') {
    logger.warn('validation error: email missing')
    return NextResponse.json({ error: 'Email is required.' }, { status: 400 })
  }

  if (!email.includes('@') || !email.includes('.')) {
    logger.warn('validation error: invalid email format')
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
  }
  return email
}

export async function POST(request: Request) {
  try {
    if (!hasText(AUDIENCE_ID)) return resendNotConfigured()

    const { name, email, website } = NewsletterBody.parse(await request.json())
    logger.info('POST entry', { email: typeof email === 'string' ? maskEmail(email) : undefined })

    // Honeypot check — bots fill this hidden field, humans don't
    const isBot = Boolean(website)
    if (isBot) {
      logger.warn('honeypot triggered')
      // Return success to avoid tipping off bots
      return NextResponse.json({ success: true })
    }

    const checked = readEmail(email)
    if (checked instanceof NextResponse) return checked

    if (name !== undefined && typeof name !== 'string') {
      return NextResponse.json({ error: 'Name must be text.' }, { status: 400 })
    }

    const result = await subscribeContact({
      audienceId: AUDIENCE_ID,
      email: checked,
      ...splitName(name),
    })

    if (result.error) {
      logger.error('newsletter provider rejected subscription', { error: result.error.message })
      return NextResponse.json(
        { error: 'Could not subscribe right now. Please try again.' },
        { status: 502 },
      )
    }

    logger.info('newsletter subscription successful', { email: maskEmail(checked) })
    await trackServer('newsletter_subscribed', { source: 'newsletter' })
    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error('newsletter subscription error', { err: error })
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
