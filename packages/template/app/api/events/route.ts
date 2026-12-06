import { requireAdminApi } from '@/lib/require-admin'
import { createEvent, updateEvent, type Event } from '@/lib/events'
import { createMeetupEvent, uploadMeetupEventPhoto } from '@/lib/meetup'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import type { z } from 'zod'
import { broadcastEvent, meetupVenueId } from './publish'
import { NewEvent } from './schema'

const logger = log('api/events')

/** Posts the new event to Meetup and links it. Returns the 502 to send when that fails. */
async function postToMeetup(event: Event, data: z.output<typeof NewEvent>) {
  logger.info('posting to meetup', { eventId: event.id, title: event.title })
  try {
    // Resolve venue by name so we push to the correct venue on Meetup
    // rather than falling back to whichever venue was most recent.
    const venueId = await meetupVenueId(
      logger,
      data.venue_name,
      'could not resolve venue on meetup at create; falling back',
    )

    const meetup = await createMeetupEvent({
      title: data.title,
      description: data.description ?? '',
      startAt: data.start_at,
      endAt: data.end_at ?? null,
      venueId,
    })

    await updateEvent(event.id, { meetup_url: meetup.meetupUrl })
    event.meetup_url = meetup.meetupUrl
    logger.info('meetup event created', { eventId: event.id, meetupUrl: meetup.meetupUrl })

    if (hasText(data.image)) {
      await uploadMeetupEventPhoto(meetup.meetupEventId, data.image)
    }

    return null
  } catch (err) {
    logger.error('failed to create meetup event', { err, eventId: event.id })
    return NextResponse.json(
      {
        error: 'Event saved but failed to post to Meetup.com. You can retry from the event editor.',
      },
      { status: 502 },
    )
  }
}

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await parseBody(request, NewEvent)
  if (!body.ok) {
    logger.warn('validation error', { status: body.response.status })
    return body.response
  }
  const data = body.data
  logger.info('POST entry', { title: data.title })

  // createEvent stores a missing optional field as null
  const event = await createEvent({
    title: data.title,
    description: data.description ?? '',
    author_id: session.user.id,
    hosts: data.hosts,
    start_at: data.start_at,
    end_at: data.end_at,
    venue_name: data.venue_name,
    venue_address: data.venue_address,
    image: data.image,
    meetup_url: data.meetup_url,
    is_free: data.is_free ?? true,
    price: data.price,
    status: data.status ?? 'draft',
    meta_title: data.meta_title,
    meta_description: data.meta_description,
    og_image: data.og_image,
  })

  if (data.post_to_meetup === true) {
    const failed = await postToMeetup(event, data)
    if (failed) return failed
  }

  logger.info('event created', { eventId: event.id, title: event.title, status: event.status })

  // Broadcast if requested
  if (data.broadcast === true && hasText(data.broadcast_segment_id)) {
    await broadcastEvent(logger, event, data.broadcast_segment_id, { eventId: event.id })
  }

  return NextResponse.json(event, { status: 201 })
}
