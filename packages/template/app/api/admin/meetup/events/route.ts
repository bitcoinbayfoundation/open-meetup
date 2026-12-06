import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { log } from '@/lib/logger'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { getMeetupEvents, getMeetupEventById, extractMeetupEventId } from '@/lib/meetup'
import {
  createEvent,
  getEventsByMeetupUrls,
  getEventByMeetupUrl,
  updateEvent,
  addRsvp,
  clearRsvps,
} from '@/lib/events'
import { z } from 'zod'

const logger = log('api/admin/meetup-events')

/** A Meetup event as GET returned it, sent back to import: the fields the import reads. */
const ImportedEvent = z.object({
  title: z.string(),
  description: z.string(),
  dateTime: z.string(),
  endTime: z.string().nullish(),
  eventUrl: z.string(),
  rsvpNames: z.array(z.string()).nullish(),
  venue: z
    .object({
      name: z.string().nullable(),
      address: z.string().nullable(),
      city: z.string().nullable(),
      state: z.string().nullable(),
    })
    .nullish(),
  image: z.object({ baseUrl: z.string() }).nullish(),
})

/** POST body: one `event`, or an array of `events`. */
const ImportRequest = z.object({
  events: z.array(ImportedEvent).optional(),
  event: ImportedEvent.nullish(),
})

const SyncRequest = z.object({
  meetupUrl: z.string({ error: 'meetupUrl required' }).min(1, 'meetupUrl required'),
})

type Venue = z.infer<typeof ImportedEvent>['venue']

/** "address, city, state" from the parts the venue has, or null without a venue. */
function venueAddress(venue: Venue): string | null {
  if (venue == null) return null
  return [venue.address, venue.city, venue.state].filter(hasText).join(', ')
}

export async function GET() {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('GET entry')
  try {
    const { upcoming, past } = await getMeetupEvents()
    const allEvents = [...upcoming, ...past]
    const meetupUrls = allEvents.map((e) => e.eventUrl)
    const importedUrls = await getEventsByMeetupUrls(meetupUrls)
    const importedSet = new Set(importedUrls)

    logger.info('meetup events fetched', {
      upcoming: upcoming.length,
      past: past.length,
      imported: importedSet.size,
    })

    const results = {
      upcoming: upcoming.map((e) =>
        Object.assign(e, { already_imported: importedSet.has(e.eventUrl) }),
      ),
      past: past.map((e) => Object.assign(e, { already_imported: importedSet.has(e.eventUrl) })),
    }

    return NextResponse.json(results)
  } catch (err) {
    logger.error('failed to fetch meetup events', { err })
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const parsed = await parseBody(request, ImportRequest)
  if (!parsed.ok) return parsed.response
  // Support both single event and array of events
  const { events: list, event: single } = parsed.data
  const events = list ?? (single ? [single] : [])

  logger.info('POST entry', { eventCount: events.length })

  if (events.length === 0) {
    logger.warn('no events provided')
    return NextResponse.json({ error: 'No events provided' }, { status: 400 })
  }

  // Dedup check
  const meetupUrls = events.map((e) => e.eventUrl)
  const alreadyImported = await getEventsByMeetupUrls(meetupUrls)
  const importedSet = new Set(alreadyImported)

  const toImport = events.filter((e) => !importedSet.has(e.eventUrl))

  if (toImport.length === 0) {
    return NextResponse.json({ imported: 0, message: 'All events already imported' })
  }

  const imported = await Promise.all(
    toImport.map(async (e) => {
      const event = await createEvent({
        title: e.title,
        description: e.description,
        author_id: session.user.id,
        start_at: e.dateTime,
        end_at: e.endTime ?? undefined,
        venue_name: e.venue?.name ?? null,
        venue_address: venueAddress(e.venue),
        meetup_url: e.eventUrl,
        image: e.image?.baseUrl ?? null,
        is_free: true,
        status: 'draft',
      })

      // Import RSVPs from Meetup
      const rsvpNames = e.rsvpNames ?? []
      if (rsvpNames.length > 0) {
        await Promise.all(rsvpNames.map((name) => addRsvp(event.id, name)))
      }

      return event
    }),
  )

  logger.info('events imported', { imported: imported.length })
  return NextResponse.json({ imported: imported.length, events: imported }, { status: 201 })
}

// Sync: pull latest data from Meetup into an already-imported local event
export async function PUT(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized PUT attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const parsed = await parseBody(request, SyncRequest)
  if (!parsed.ok) {
    logger.warn('validation error: meetupUrl missing')
    return parsed.response
  }
  const { meetupUrl } = parsed.data
  logger.info('PUT sync entry', { meetupUrl })

  // Find the local event
  const localEvent = await getEventByMeetupUrl(meetupUrl)
  if (!localEvent) {
    return NextResponse.json({ error: 'Event not found in local database' }, { status: 404 })
  }

  // Fetch fresh data from Meetup
  const meetupId = extractMeetupEventId(meetupUrl)
  if (!hasText(meetupId)) {
    return NextResponse.json(
      { error: 'Could not extract Meetup event ID from URL' },
      { status: 400 },
    )
  }

  const meetupEvent = await getMeetupEventById(meetupId)

  // Update local event with Meetup data
  const updated = await updateEvent(localEvent.id, {
    title: meetupEvent.title,
    description: meetupEvent.description,
    start_at: meetupEvent.dateTime,
    end_at: meetupEvent.endTime,
    venue_name: meetupEvent.venue?.name ?? null,
    venue_address: venueAddress(meetupEvent.venue),
    image: meetupEvent.image?.baseUrl ?? localEvent.image,
  })

  // Sync RSVPs: clear and re-import
  await clearRsvps(localEvent.id)
  if (meetupEvent.rsvpNames.length > 0) {
    await Promise.all(meetupEvent.rsvpNames.map((name) => addRsvp(localEvent.id, name)))
  }

  logger.info('event synced', { localEventId: localEvent.id, rsvps: meetupEvent.rsvpNames.length })
  return NextResponse.json({
    synced: true,
    event: updated,
    rsvps: meetupEvent.rsvpNames.length,
  })
}
