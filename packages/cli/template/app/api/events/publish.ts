import { render } from '@react-email/render'
import { NewEventEmail } from '@/emails/new-event'
import type { Event } from '@/lib/events'
import type { log } from '@/lib/logger'
import { findVenueId } from '@/lib/meetup'
import { sendBroadcast } from '@/lib/resend'
import { hasText } from '@/lib/text'
import { SITE_TIMEZONE } from '@/lib/datetime'
import config from '@/site.config'

/** The route's own logger, so these lines keep its name. */
type Logger = ReturnType<typeof log>

/**
 * The Meetup venue with this name, so we push to the right venue rather than
 * whichever one was most recent. Undefined when there is no name or no match.
 */
export async function meetupVenueId(
  logger: Logger,
  venueName: string | null | undefined,
  missing: string,
): Promise<string | undefined> {
  if (!hasText(venueName)) return undefined
  const resolved = await findVenueId(venueName)
  if (hasText(resolved)) return resolved
  logger.warn(missing, { venueName })
  return undefined
}

async function eventEmail(event: Event): Promise<string> {
  const start = new Date(event.start_at)
  const dateStr = start.toLocaleDateString('en-US', {
    timeZone: SITE_TIMEZONE,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
  const timeStr = start.toLocaleTimeString('en-US', {
    timeZone: SITE_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })

  return render(
    NewEventEmail({
      title: event.title,
      date: dateStr,
      time: timeStr,
      venue: event.venue_name ?? 'TBA',
      address: event.venue_address ?? '',
      description: event.description,
      eventUrl: `${config.url}/events/${event.slug}`,
      cost: event.is_free ? 'free' : (event.price ?? 'see event page'),
      meetupUrl: event.meetup_url ?? undefined,
      startAt: event.start_at,
      endAt: event.end_at ?? undefined,
      slug: event.slug,
    }),
  )
}

/**
 * Emails the event to a Resend segment. Failures are logged, never thrown:
 * the event is saved either way. `context` names the event in the logs.
 */
export async function broadcastEvent(
  logger: Logger,
  event: Event,
  segmentId: string,
  context: { eventId: string } | { id: string },
): Promise<void> {
  try {
    const html = await eventEmail(event)

    const sent = await sendBroadcast({
      name: `Event: ${event.title}`,
      subject: `Upcoming: ${event.title}`,
      html,
      segmentId,
    })

    if (!sent.ok) {
      logger.error('broadcast failed', { ...context, error: sent.error })
    } else {
      logger.info('broadcast sent for event', context)
    }
  } catch (err) {
    logger.error('broadcast error', { err, ...context })
  }
}
