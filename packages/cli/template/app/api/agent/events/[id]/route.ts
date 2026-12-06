import { requireApiKey } from '@/lib/require-api-key'
import { getEventById, updateEvent } from '@/lib/events'
import { parseBody } from '@/lib/request-body'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { EventPatch } from '../schema'

const logger = log('api/agent/events/[id]')

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await params
  logger.info('GET entry', { id })
  const event = await getEventById(id)
  if (!event) {
    logger.warn('event not found', { id })
    return NextResponse.json({ error: 'Event not found' }, { status: 404 })
  }

  return NextResponse.json(event)
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await params
  logger.info('PATCH entry', { id })
  const parsed = await parseBody(request, EventPatch)
  if (!parsed.ok) {
    logger.warn('validation error', { id, status: parsed.response.status })
    return parsed.response
  }
  const data = parsed.data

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

  logger.info('event updated', { id })
  return NextResponse.json(event)
}
