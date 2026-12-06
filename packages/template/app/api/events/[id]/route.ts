import { requireAdminApi } from '@/lib/require-admin'
import { updateEvent, deleteEvent, type Event } from '@/lib/events'
import {
  createMeetupEvent,
  editMeetupEvent,
  extractMeetupEventId,
  uploadMeetupEventPhoto,
} from '@/lib/meetup'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { broadcastEvent, meetupVenueId } from '../publish'
import { EventPatch } from '../schema'

const logger = log('api/events/[id]')

/** Carries this edit to the event's Meetup copy. Returns the 502 to send when that fails. */
async function syncMeetupEdit(id: string, meetupId: string, event: Event, data: EventPatch) {
  logger.info('syncing edit to meetup', { id, meetupId })
  try {
    // Resolve venue by name if the venue changed on this update.
    const venueId = await meetupVenueId(
      logger,
      data.venue_name,
      'could not resolve venue on meetup; skipping venue sync',
    )

    await editMeetupEvent(meetupId, {
      title: data.title ?? undefined,
      description: data.description ?? undefined,
      startAt: data.start_at ?? undefined,
      endAt: data.end_at,
      venueId,
    })

    // If image changed on this edit, re-upload to Meetup.
    if (hasText(data.image) && hasText(event.image)) {
      try {
        await uploadMeetupEventPhoto(meetupId, event.image)
      } catch (photoErr) {
        logger.warn('meetup photo re-upload on edit failed (soft-fail)', {
          id,
          meetupId,
          err: String(photoErr),
        })
      }
    }

    return null
  } catch (err) {
    logger.error('failed to sync edit to meetup', { err, id, meetupId })
    return NextResponse.json(
      { error: 'Event updated locally but failed to sync to Meetup.com.' },
      { status: 502 },
    )
  }
}

/** Posts an event that isn't on Meetup yet. Returns the 502 to send when that fails. */
async function createOnMeetup(id: string, event: Event) {
  logger.info('creating meetup event for existing event', { id })
  try {
    const meetup = await createMeetupEvent({
      title: event.title,
      description: event.description,
      startAt: event.start_at,
      endAt: event.end_at ?? null,
    })

    await updateEvent(id, { meetup_url: meetup.meetupUrl })
    event.meetup_url = meetup.meetupUrl
    logger.info('meetup event created', { id, meetupUrl: meetup.meetupUrl })

    if (hasText(event.image)) {
      await uploadMeetupEventPhoto(meetup.meetupEventId, event.image)
    }

    return null
  } catch (err) {
    logger.error('failed to create meetup event', { err, id })
    return NextResponse.json(
      { error: 'Event updated locally but failed to post to Meetup.com.' },
      { status: 502 },
    )
  }
}

/** Syncs the saved event to Meetup: edits its copy there, or posts it when asked. */
async function syncMeetup(id: string, event: Event, data: EventPatch) {
  if (hasText(event.meetup_url)) {
    // Event already on Meetup — sync edits
    const meetupId = extractMeetupEventId(event.meetup_url)
    return hasText(meetupId) ? syncMeetupEdit(id, meetupId, event, data) : null
  }
  // Event not yet on Meetup — create it
  return data.post_to_meetup === true ? createOnMeetup(id, event) : null
}

export async function PUT(request: Request, ctx: RouteContext<'/api/events/[id]'>) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized PUT attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('PUT entry', { id })
  const body = await parseBody(request, EventPatch)
  if (!body.ok) {
    logger.warn('validation error', { id, status: body.response.status })
    return body.response
  }
  const data = body.data

  // A null title, description, start_at or status keeps the current value.
  const event = await updateEvent(id, {
    title: data.title ?? undefined,
    description: data.description ?? undefined,
    hosts: data.hosts,
    start_at: data.start_at ?? undefined,
    end_at: data.end_at,
    venue_name: data.venue_name,
    venue_address: data.venue_address,
    image: data.image,
    meetup_url: data.meetup_url,
    is_free: data.is_free,
    price: data.price,
    status: data.status ?? undefined,
    meta_title: data.meta_title,
    meta_description: data.meta_description,
    og_image: data.og_image,
  })
  if (!event) {
    logger.warn('event not found', { id })
    return NextResponse.json({ error: 'Event not found' }, { status: 404 })
  }

  const failed = await syncMeetup(id, event, data)
  if (failed) return failed

  logger.info('event updated', { id })

  // Broadcast if requested
  if (data.broadcast === true && hasText(data.broadcast_segment_id)) {
    await broadcastEvent(logger, event, data.broadcast_segment_id, { id })
  }

  return NextResponse.json(event)
}

export async function DELETE(_request: Request, ctx: RouteContext<'/api/events/[id]'>) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized DELETE attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('DELETE entry', { id })
  await deleteEvent(id)

  logger.info('event deleted', { id })
  return NextResponse.json({ ok: true })
}
