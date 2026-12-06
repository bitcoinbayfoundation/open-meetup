import { NextResponse } from 'next/server'
import { z } from 'zod'
import { AUDIENCE_ID, subscribeContact } from '@/lib/resend'
import { log } from '@/lib/logger'
import { trackServer } from '@/lib/analytics'
import { cleanSubmission } from '@/lib/portal/volunteer-form'
import { markVolunteerNotified, saveVolunteer } from '@/lib/portal/volunteers'
import { notifyVolunteer } from '@/lib/portal/notify'
import { hasText } from '@/lib/text'
import { requirePortal } from '@/lib/portal/enabled'

const logger = log('api/volunteer')

/** The signup's envelope; `answers` is checked by cleanSubmission. Anything but an object sends none. */
const VolunteerBody = z
  .object({ website: z.unknown(), answers: z.unknown(), newsletter: z.unknown() })
  .partial()
  .catch({})

/** Adds the volunteer to the newsletter audience. Never fails the signup. */
async function subscribe(name: string, email: string) {
  if (!hasText(AUDIENCE_ID)) return
  const [firstName, ...rest] = name.split(' ')
  const lastName = rest.join(' ')
  try {
    const result = await subscribeContact({
      audienceId: AUDIENCE_ID,
      email,
      firstName,
      lastName: lastName === '' ? undefined : lastName,
    })
    if (!result.error) await trackServer('newsletter_subscribed', { source: 'volunteer' })
  } catch (err) {
    logger.error('newsletter subscription failed', { err })
  }
}

export async function POST(request: Request) {
  requirePortal()
  try {
    const body = VolunteerBody.parse(await request.json())

    // Honeypot: bots fill this hidden field, humans don't
    const isBot = Boolean(body.website)
    if (isBot) return NextResponse.json({ success: true })

    const { answers, errors } = cleanSubmission(body.answers)
    if (errors.length > 0) {
      logger.warn('validation failed', { count: errors.length })
      return NextResponse.json({ error: errors[0], errors }, { status: 400 })
    }

    const newsletter = body.newsletter !== false
    // Save first: the signup survives a notification or Resend outage
    const saved = await saveVolunteer(answers, newsletter)
    logger.info('volunteer saved', { id: saved.id, area: saved.main_area })

    if (await notifyVolunteer(saved)) await markVolunteerNotified(saved.id)

    if (newsletter) await subscribe(saved.name, saved.email)

    await trackServer('volunteer_signed_up', {
      area: saved.main_area,
      node_lead: saved.node_lead === 'Yes' || saved.node_lead === 'Maybe, tell me more',
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error('volunteer signup error', { err: error })
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
