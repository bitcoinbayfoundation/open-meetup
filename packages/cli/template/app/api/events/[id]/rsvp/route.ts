import { getRsvps, addRsvp, getEventById } from '@/lib/events'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { trackServer } from '@/lib/analytics'
import { z } from 'zod'

const logger = log('api/events/rsvp')

/** The name is checked below; a body without one, or no JSON at all, sends none. */
const RsvpBody = z.object({ name: z.unknown() }).partial().catch({})

async function getPublishedEvent(id: string) {
  const event = await getEventById(id)
  return event?.status === 'published' ? event : null
}

export async function GET(_request: Request, ctx: RouteContext<'/api/events/[id]/rsvp'>) {
  const { id } = await ctx.params
  logger.info('GET rsvps', { eventId: id })
  const event = await getPublishedEvent(id)
  if (!event) {
    return NextResponse.json({ error: 'Event not found' }, { status: 404 })
  }
  const rsvps = await getRsvps(id)
  return NextResponse.json(rsvps)
}

export async function POST(request: Request, ctx: RouteContext<'/api/events/[id]/rsvp'>) {
  const { id } = await ctx.params
  const { name } = RsvpBody.parse(await request.json().catch(() => null))

  if (typeof name !== 'string' || name.trim() === '') {
    logger.warn('validation error: name missing', { eventId: id })
    return NextResponse.json({ error: 'Name is required' }, { status: 400 })
  }

  logger.info('POST rsvp', { eventId: id, name: name.slice(0, 50) })

  const event = await getPublishedEvent(id)
  if (!event) {
    logger.warn('event not found for RSVP', { eventId: id })
    return NextResponse.json({ error: 'Event not found' }, { status: 404 })
  }

  if (new Date(event.start_at) < new Date()) {
    logger.warn('RSVP attempted after event start', { eventId: id })
    return NextResponse.json({ error: 'RSVPs are closed' }, { status: 409 })
  }

  const rsvp = await addRsvp(id, name.trim())
  logger.info('rsvp added', { eventId: id, rsvpId: rsvp.id })
  await trackServer('rsvp_created', { event: event.slug })
  return NextResponse.json(rsvp, { status: 201 })
}
