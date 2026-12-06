import { authorName } from './author'
import { isDbConfigured, pool } from './db'
import { log } from './logger'
import { patched } from './patch'
import { slugify, uniqueSlug } from './slug'
import { hasText } from './text'

const logger = log('events')

export interface Event {
  id: string
  title: string
  slug: string
  description: string
  hosts: string | null
  start_at: string
  end_at: string | null
  venue_name: string | null
  venue_address: string | null
  image: string | null
  meetup_url: string | null
  is_free: boolean
  price: string | null
  status: 'draft' | 'published'
  meta_title: string | null
  meta_description: string | null
  og_image: string | null
  author_id: string
  author_name: string
  created_at: string
  updated_at: string
}

type EventWithRsvps = Event & { rsvp_count: number }

/** An events row as INSERT/UPDATE ... RETURNING * gives it: no joined author name. */
type EventRow = Omit<Event, 'author_name'>

export async function getUpcomingEvents(): Promise<EventWithRsvps[]> {
  if (!isDbConfigured) return []
  const { rows } = await pool.query<EventWithRsvps>(
    `SELECT e.*, u.name AS author_name,
            (SELECT COUNT(*)::int FROM event_rsvps r WHERE r.event_id = e.id) AS rsvp_count
     FROM events e
     JOIN "user" u ON u.id = e.author_id
     WHERE e.status = 'published' AND e.start_at >= now()
     ORDER BY e.start_at ASC`,
  )
  return rows
}

export async function getPastEvents(): Promise<EventWithRsvps[]> {
  if (!isDbConfigured) return []
  const { rows } = await pool.query<EventWithRsvps>(
    `SELECT e.*, u.name AS author_name,
            (SELECT COUNT(*)::int FROM event_rsvps r WHERE r.event_id = e.id) AS rsvp_count
     FROM events e
     JOIN "user" u ON u.id = e.author_id
     WHERE e.status = 'published' AND e.start_at < now()
     ORDER BY e.start_at DESC`,
  )
  return rows
}

export async function getEventBySlug(slug: string): Promise<Event | null> {
  if (!isDbConfigured) return null
  const { rows } = await pool.query<Event>(
    `SELECT e.*, u.name AS author_name
     FROM events e
     JOIN "user" u ON u.id = e.author_id
     WHERE e.slug = $1 AND e.status = 'published'`,
    [slug],
  )
  return rows.at(0) ?? null
}

export async function getAllEventsAdmin(): Promise<Event[]> {
  const { rows } = await pool.query<Event>(
    `SELECT e.*, u.name AS author_name
     FROM events e
     JOIN "user" u ON u.id = e.author_id
     ORDER BY e.start_at DESC`,
  )
  return rows
}

export async function getEventById(id: string): Promise<Event | null> {
  const { rows } = await pool.query<Event>(
    `SELECT e.*, u.name AS author_name
     FROM events e
     JOIN "user" u ON u.id = e.author_id
     WHERE e.id = $1`,
    [id],
  )
  return rows.at(0) ?? null
}

export async function createEvent(data: {
  title: string
  description: string
  author_id: string
  hosts?: string | null
  start_at: string
  end_at?: string | null
  venue_name?: string | null
  venue_address?: string | null
  image?: string | null
  meetup_url?: string | null
  is_free?: boolean
  price?: string | null
  status?: string
  meta_title?: string | null
  meta_description?: string | null
  og_image?: string | null
}): Promise<Event> {
  logger.info('creating event', { title: data.title })
  const slug = await uniqueSlug('events', slugify(data.title))
  const { rows } = await pool.query<EventRow>(
    `INSERT INTO events (title, slug, description, hosts, start_at, end_at, venue_name, venue_address, image, meetup_url, is_free, price, status, meta_title, meta_description, og_image, author_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
     RETURNING *`,
    [
      data.title,
      slug,
      data.description,
      data.hosts ?? null,
      data.start_at,
      data.end_at ?? null,
      data.venue_name ?? null,
      data.venue_address ?? null,
      data.image ?? null,
      data.meetup_url ?? null,
      data.is_free ?? true,
      data.price ?? null,
      data.status ?? 'draft',
      data.meta_title ?? null,
      data.meta_description ?? null,
      data.og_image ?? null,
      data.author_id,
    ],
  )

  const event: Event = { ...rows[0], author_name: await authorName(data.author_id) }
  logger.info('event created', { id: event.id })
  return event
}

export async function updateEvent(
  id: string,
  data: Partial<{
    title: string
    description: string
    hosts: string | null
    start_at: string
    end_at: string | null
    venue_name: string | null
    venue_address: string | null
    image: string | null
    meetup_url: string | null
    is_free: boolean
    price: string | null
    status: string
    meta_title: string | null
    meta_description: string | null
    og_image: string | null
  }>,
): Promise<Event | null> {
  logger.info('updating event', { id })
  const existing = await getEventById(id)
  if (!existing) {
    logger.warn('event not found for update', { id })
    return null
  }

  const title = data.title ?? existing.title
  const slug =
    hasText(data.title) && data.title !== existing.title
      ? await uniqueSlug('events', slugify(data.title), id)
      : existing.slug

  const { rows } = await pool.query<EventRow>(
    `UPDATE events
     SET title = $1, slug = $2, description = $3, hosts = $4, start_at = $5,
         end_at = $6, venue_name = $7, venue_address = $8, image = $9,
         meetup_url = $10, is_free = $11, price = $12, status = $13,
         meta_title = $14, meta_description = $15, og_image = $16, updated_at = now()
     WHERE id = $17
     RETURNING *`,
    [
      title,
      slug,
      data.description ?? existing.description,
      patched(data.hosts, existing.hosts),
      data.start_at ?? existing.start_at,
      patched(data.end_at, existing.end_at),
      patched(data.venue_name, existing.venue_name),
      patched(data.venue_address, existing.venue_address),
      patched(data.image, existing.image),
      patched(data.meetup_url, existing.meetup_url),
      patched(data.is_free, existing.is_free),
      patched(data.price, existing.price),
      data.status ?? existing.status,
      patched(data.meta_title, existing.meta_title),
      patched(data.meta_description, existing.meta_description),
      patched(data.og_image, existing.og_image),
      id,
    ],
  )

  return { ...rows[0], author_name: existing.author_name }
}

export async function getEventByMeetupUrl(meetupUrl: string): Promise<Event | null> {
  const { rows } = await pool.query<Event>(
    `SELECT e.*, u.name AS author_name
     FROM events e
     JOIN "user" u ON u.id = e.author_id
     WHERE e.meetup_url = $1`,
    [meetupUrl],
  )
  return rows.at(0) ?? null
}

export async function getEventsByMeetupUrls(meetupUrls: string[]): Promise<string[]> {
  if (meetupUrls.length === 0) return []
  const { rows } = await pool.query<{ meetup_url: string }>(
    `SELECT meetup_url FROM events WHERE meetup_url = ANY($1)`,
    [meetupUrls],
  )
  return rows.map((r) => r.meetup_url)
}

export async function deleteEvent(id: string): Promise<void> {
  logger.info('deleting event', { id })
  await pool.query(`DELETE FROM events WHERE id = $1`, [id])
}

// --- RSVPs ---

export interface Rsvp {
  id: string
  event_id: string
  name: string
  created_at: string
}

export async function getRsvps(eventId: string): Promise<Rsvp[]> {
  const { rows } = await pool.query<Rsvp>(
    `SELECT * FROM event_rsvps WHERE event_id = $1 ORDER BY created_at ASC`,
    [eventId],
  )
  return rows
}

export async function getRsvpCount(eventId: string): Promise<number> {
  const { rows } = await pool.query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM event_rsvps WHERE event_id = $1`,
    [eventId],
  )
  return rows[0].count
}

export async function clearRsvps(eventId: string): Promise<void> {
  logger.info('clearing RSVPs', { eventId })
  await pool.query(`DELETE FROM event_rsvps WHERE event_id = $1`, [eventId])
}

export async function addRsvp(eventId: string, name: string): Promise<Rsvp> {
  logger.info('adding RSVP', { eventId, name })
  const { rows } = await pool.query<Rsvp>(
    `INSERT INTO event_rsvps (event_id, name) VALUES ($1, $2) RETURNING *`,
    [eventId, name.trim()],
  )
  return rows[0]
}
