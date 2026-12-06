import { NextResponse } from 'next/server'
import { z } from 'zod'
import { AUDIENCE_ID, subscribeContact } from '@/lib/resend'
import { isNotificationsConfigured, sendNotification } from '@/lib/notify'
import { isDbConfigured } from '@/lib/db'
import { log } from '@/lib/logger'
import { getBaseUrl } from '@/lib/get-host'
import { trackServer } from '@/lib/analytics'
import { saveContactMessage, markContactMessageNotified } from '@/lib/contact-messages'
import { hasText } from '@/lib/text'

const logger = log('api/contact')

/** The form's fields, each checked below. Anything but an object sends none. */
const ContactBody = z
  .object({ name: z.unknown(), email: z.unknown(), message: z.unknown(), website: z.unknown() })
  .partial()
  .catch({})

interface ContactMessage {
  name: string
  email: string
  message: string
}

/** The three fields, trimmed and not blank, or null when one is missing. */
function readMessage(name: unknown, email: unknown, message: unknown): ContactMessage | null {
  if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string') {
    return null
  }
  const contact = { name: name.trim(), email: email.trim(), message: message.trim() }
  if (contact.name === '' || contact.email === '' || contact.message === '') return null
  return contact
}

/** Saves the message for /admin/messages. Null without a database. */
async function save(contact: ContactMessage): Promise<string | null> {
  if (!isDbConfigured) return null
  const saved = await saveContactMessage(contact)
  logger.info('contact message saved', { messageId: saved.id })
  return saved.id
}

/** Tells the operators. A saved message survives a failed notification. */
async function notify({ name, email, message }: ContactMessage, messageId: string | null) {
  const text = [
    `📩 *New message from ${name}* (${email})`,
    ``,
    `> ${message.replace(/\n/g, '\n> ')}`,
    ...(messageId === null ? [] : [``, `${getBaseUrl()}/admin/messages`]),
  ].join('\n')

  try {
    const sent = await sendNotification(text)
    if (sent && messageId !== null) await markContactMessageNotified(messageId)
  } catch (err) {
    logger.error('contact notification failed', { err, messageId })
  }
}

/** Adds the sender to the newsletter. True when the provider took them. */
async function subscribe(name: string, email: string): Promise<boolean> {
  if (!hasText(AUDIENCE_ID)) return false
  const [firstName, ...rest] = name.split(' ')
  const lastName = rest.join(' ')

  try {
    const result = await subscribeContact({
      audienceId: AUDIENCE_ID,
      email,
      firstName,
      lastName: lastName === '' ? undefined : lastName,
    })
    if (result.error) {
      logger.warn('contact newsletter subscription rejected', { error: result.error.message })
      return false
    }
    return true
  } catch (error) {
    logger.error('contact newsletter subscription failed', { err: error })
    return false
  }
}

export async function POST(request: Request) {
  logger.info('POST entry')
  try {
    // A message needs somewhere to go: the admin inbox or an operator alert.
    if (!isDbConfigured && !isNotificationsConfigured) {
      return NextResponse.json(
        {
          error:
            'Contact form is not configured yet. Set POSTGRES_URL to keep messages in the admin inbox, and/or set up notifications (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID, or SLACK_BOT_TOKEN).',
        },
        { status: 503 },
      )
    }

    const { name, email, message, website } = ContactBody.parse(await request.json())

    // Honeypot check — bots fill this hidden field, humans don't
    const isBot = Boolean(website)
    if (isBot) {
      // Return success to avoid tipping off bots
      return NextResponse.json({ success: true })
    }

    const contact = readMessage(name, email, message)
    if (contact === null) {
      logger.warn('validation error: missing required fields')
      return NextResponse.json({ error: 'All fields are required.' }, { status: 400 })
    }

    if (!contact.email.includes('@') || !contact.email.includes('.')) {
      logger.warn('validation error: invalid email')
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }

    // Save first: the message survives even if the notification fails
    const messageId = await save(contact)
    await notify(contact, messageId)

    logger.info('subscribing to newsletter')
    const newsletterSubscribed = await subscribe(contact.name, contact.email)

    logger.info('contact form submitted successfully')
    await trackServer('contact_submitted', { subscribed: newsletterSubscribed })
    if (newsletterSubscribed) {
      await trackServer('newsletter_subscribed', { source: 'contact' })
    }
    return NextResponse.json({ success: true, newsletterSubscribed })
  } catch (error) {
    logger.error('contact form error', { err: error })
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
