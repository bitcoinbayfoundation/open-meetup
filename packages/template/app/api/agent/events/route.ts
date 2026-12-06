import { requireApiKey } from '@/lib/require-api-key'
import { createEvent, getAllEventsAdmin } from '@/lib/events'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import type { z } from 'zod'
import { NewEvent } from './schema'

const logger = log('api/agent/events')

/** The event to create from a POST body, with each omitted field's default. */
function eventInput(data: z.output<typeof NewEvent>, authorId: string) {
  return {
    title: data.title,
    description: data.description ?? '',
    author_id: authorId,
    hosts: data.hosts ?? null,
    start_at: data.start_at,
    end_at: data.end_at ?? null,
    venue_name: data.venue_name ?? null,
    venue_address: data.venue_address ?? null,
    image: data.image ?? null,
    meetup_url: data.meetup_url ?? null,
    is_free: data.is_free ?? true,
    price: data.price ?? null,
    status: data.status ?? 'draft',
    meta_title: data.meta_title ?? null,
    meta_description: data.meta_description ?? null,
    og_image: data.og_image ?? null,
  }
}

export async function GET(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  logger.info('GET entry', { userId: auth.userId })

  const url = new URL(request.url)
  const status = url.searchParams.get('status')
  const featured = url.searchParams.get('featured')
  const since = url.searchParams.get('since')
  const until = url.searchParams.get('until')
  const upcoming = url.searchParams.get('upcoming')
  const limit = url.searchParams.get('limit')

  let events = await getAllEventsAdmin()

  if (hasText(status)) events = events.filter((e) => e.status === status)
  if (featured !== null) events = events.filter((e) => e.is_free === (featured === 'true'))
  if (hasText(since)) events = events.filter((e) => e.start_at >= since)
  if (hasText(until)) events = events.filter((e) => e.start_at <= until)
  if (upcoming === 'true') events = events.filter((e) => new Date(e.start_at) >= new Date())
  if (hasText(limit)) events = events.slice(0, parseInt(limit, 10))

  logger.info('events fetched', { count: events.length })
  return NextResponse.json(events)
}

export async function POST(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const parsed = await parseBody(request, NewEvent)
  if (!parsed.ok) {
    logger.warn('validation error', { status: parsed.response.status, userId: auth.userId })
    return parsed.response
  }
  const data = parsed.data
  logger.info('POST entry', { title: data.title, userId: auth.userId })

  const event = await createEvent(eventInput(data, auth.attributedUserId ?? auth.userId))

  logger.info('event created', { eventId: event.id, title: event.title })
  return NextResponse.json(event, { status: 201 })
}
