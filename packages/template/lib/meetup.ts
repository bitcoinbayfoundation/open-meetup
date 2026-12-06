import { z } from 'zod'
import { log } from './logger'
import {
  GROUP_URLNAME,
  groupEvents,
  meetupFetch,
  MutationErrors,
  throwIfErrors,
} from './meetup-client'
import { hasText } from './text'

export { isMeetupConfigured } from './meetup-client'
export { uploadMeetupEventPhoto } from './meetup-photo'

const logger = log('meetup')

const VenueNode = z.object({
  venue: z.object({ id: z.string().nullish(), name: z.string().nullish() }).nullish(),
})

export async function findVenueId(venueName?: string): Promise<string | null> {
  // Fetch a wider window so we can match a specific venue name from past events.
  // Meetup doesn't expose a venue-by-name query, so we rely on the group having
  // used the venue at least once before. Uses the same `events(first:)` shape as
  // before — just widened — to avoid schema-guessing.
  const data = await meetupFetch(
    `query($urlname: String!) {
      groupByUrlname(urlname: $urlname) {
        events(first: 50) {
          edges {
            node {
              venue {
                id
                name
              }
            }
          }
        }
      }
    }`,
    { urlname: GROUP_URLNAME },
    groupEvents(VenueNode),
  )

  const venues = (data.groupByUrlname?.events?.edges ?? []).map((edge) => edge.node.venue)

  // If a name is provided, try to match it (case-insensitive, trimmed).
  if (hasText(venueName)) {
    const wanted = venueName.trim().toLowerCase()
    const named = venues.find(
      (v) => hasText(v?.id) && v.name != null && v.name.trim().toLowerCase() === wanted,
    )
    if (named && hasText(named.id)) {
      logger.info('found venue id by name', { venueId: named.id, venueName: named.name })
      return named.id
    }
    logger.info('no venue matched by name; falling back to most recent', { venueName })
  }

  // Fallback: most recent non-null venue (previous behavior).
  const recent = venues.find((v) => hasText(v?.id))
  if (recent && hasText(recent.id)) {
    logger.info('found venue id (fallback)', { venueId: recent.id, venueName: recent.name })
    return recent.id
  }

  logger.info('no venue id found')
  return null
}

/** An ISO 8601 duration in minutes between two instants. */
function durationBetween(start: Date, endAt: string): string {
  return `PT${Math.round((new Date(endAt).getTime() - start.getTime()) / 60000)}M`
}

const CreateEventResult = z.object({
  createEvent: z.object({
    event: z.object({ id: z.string().nullish(), eventUrl: z.string() }).nullish(),
    errors: MutationErrors,
  }),
})

export async function createMeetupEvent(event: {
  title: string
  description: string
  startAt: string
  endAt?: string | null
  venueId?: string
  howToFindUs?: string
}): Promise<{ meetupEventId: string; meetupUrl: string }> {
  logger.info('creating meetup event', { title: event.title })
  const venueId = hasText(event.venueId) ? event.venueId : ((await findVenueId()) ?? undefined)

  const startDate = new Date(event.startAt)
  const duration = hasText(event.endAt) ? durationBetween(startDate, event.endAt) : 'PT120M'

  const data = await meetupFetch(
    `mutation($input: CreateEventInput!) {
      createEvent(input: $input) {
        event {
          id
          eventUrl
        }
        errors {
          message
          code
          field
        }
      }
    }`,
    {
      input: {
        groupUrlname: GROUP_URLNAME,
        title: event.title,
        description: event.description,
        startDateTime: startDate.toISOString(),
        duration,
        ...(hasText(venueId) ? { venueId } : {}),
        ...(hasText(event.howToFindUs) ? { howToFindUs: event.howToFindUs } : {}),
        publishStatus: 'PUBLISHED',
      },
    },
    CreateEventResult,
  )

  const result = data.createEvent
  throwIfErrors('Meetup create event error', result.errors)
  const created = result.event
  if (!created || !hasText(created.id)) {
    throw new Error('Meetup create returned no event')
  }

  logger.info('meetup event created', {
    meetupEventId: created.id,
    meetupUrl: created.eventUrl,
  })
  return {
    meetupEventId: created.id,
    meetupUrl: created.eventUrl,
  }
}

export function extractMeetupEventId(meetupUrl: string): string | null {
  // URL format: https://www.meetup.com/<group>/events/305234567/
  const match = meetupUrl.match(/\/events\/(\d+)/)
  return match ? match[1] : null
}

/** The fields of Meetup's EditEventInput we set. */
interface EditEventInput {
  eventId: string
  title?: string
  description?: string
  howToFindUs?: string
  startDateTime?: string
  duration?: string
  venueId?: string
}

const EditEventResult = z.object({ editEvent: z.object({ errors: MutationErrors }) })

export async function editMeetupEvent(
  meetupEventId: string,
  event: {
    title?: string
    description?: string
    startAt?: string
    endAt?: string | null
    venueId?: string
    howToFindUs?: string
  },
): Promise<void> {
  logger.info('editing meetup event', { meetupEventId })
  const input: EditEventInput = { eventId: meetupEventId }

  if (hasText(event.title)) input.title = event.title
  if (hasText(event.description)) input.description = event.description
  if (event.howToFindUs !== undefined) input.howToFindUs = event.howToFindUs

  if (hasText(event.startAt)) {
    const startDate = new Date(event.startAt)
    input.startDateTime = startDate.toISOString()
    if (hasText(event.endAt)) input.duration = durationBetween(startDate, event.endAt)
  }

  if (hasText(event.venueId)) input.venueId = event.venueId

  const data = await meetupFetch(
    `mutation($input: EditEventInput!) {
      editEvent(input: $input) {
        event {
          id
        }
        errors {
          message
          code
          field
        }
      }
    }`,
    { input },
    EditEventResult,
  )

  throwIfErrors('Meetup edit event error', data.editEvent.errors)
  logger.info('meetup event edited', { meetupEventId })
}

const DeleteEventResult = z.object({
  deleteEvent: z.object({ success: z.boolean().nullish(), errors: MutationErrors }),
})

export async function deleteMeetupEvent(meetupEventId: string): Promise<void> {
  logger.info('deleting meetup event', { meetupEventId })
  const data = await meetupFetch(
    `mutation($input: DeleteEventInput!) {
      deleteEvent(input: $input) {
        success
        errors {
          message
          code
          field
        }
      }
    }`,
    { input: { eventId: meetupEventId, removeFromCalendar: true } },
    DeleteEventResult,
  )

  const result = data.deleteEvent
  const errors = result.errors ?? []
  if (errors.length > 0 || result.success !== true) {
    const messages = errors.map((e) => e.message).join(', ')
    throw new Error(`Meetup delete event error: ${messages !== '' ? messages : 'no success flag'}`)
  }
  logger.info('meetup event deleted', { meetupEventId })
}

export interface MeetupEvent {
  id: string
  title: string
  /** Plain text: Meetup's HTML is converted on read. */
  description: string
  dateTime: string
  endTime: string | null
  eventUrl: string
  going: number
  rsvpNames: string[]
  venue: {
    name: string | null
    address: string | null
    city: string | null
    state: string | null
  } | null
  image: {
    baseUrl: string
  } | null
}

const EVENT_FIELDS = `
  id
  title
  description
  dateTime
  endTime
  eventUrl
  rsvps(first: 200) {
    totalCount
    edges {
      node {
        member {
          name
        }
      }
    }
  }
  venue {
    name
    address
    city
    state
  }
  featuredEventPhoto {
    highResUrl
  }
`

/** An event as EVENT_FIELDS reads it. */
const EventNode = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullish(),
  dateTime: z.string(),
  endTime: z.string().nullish(),
  eventUrl: z.string(),
  rsvps: z
    .object({
      totalCount: z.number(),
      edges: z
        .array(z.object({ node: z.object({ member: z.object({ name: z.string() }) }) }))
        .nullish(),
    })
    .nullish(),
  venue: z
    .object({
      name: z.string().nullable(),
      address: z.string().nullable(),
      city: z.string().nullable(),
      state: z.string().nullable(),
    })
    .nullish(),
  featuredEventPhoto: z.object({ highResUrl: z.string().nullish() }).nullish(),
})

const NAMED_ENTITIES: Record<string, string> = {
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '\u2019',
  lsquo: '\u2018',
  rdquo: '\u201d',
  ldquo: '\u201c',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
}

/** True for code points that are safe to put in Postgres TEXT. */
function isPrintableCodePoint(n: number): boolean {
  if (n === 0x09 || n === 0x0a || n === 0x0d) return true
  if (n < 0x20 || n === 0x7f) return false
  if (n >= 0xd800 && n <= 0xdfff) return false // lone surrogates
  return n <= 0x10ffff
}

/** Decodes entities in one pass, so "&amp;lt;" stays "&lt;". */
function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const n =
        code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return isPrintableCodePoint(n) ? String.fromCodePoint(n) : ''
    }
    if (code.toLowerCase() === 'amp') return '&'
    return NAMED_ENTITIES[code.toLowerCase()] ?? whole
  })
}

/** The first capture group that took part in the match: an alternation leaves the others undefined. */
function firstGroup(match: RegExpExecArray): string | undefined {
  const groups: (string | undefined)[] = match.slice(1)
  return groups.find((group) => group !== undefined)
}

/** Meetup returns descriptions with some HTML; local events store plain text. */
function toPlainText(html: string): string {
  const text = html
    // Keep link targets: "<a href=X>label</a>" becomes "label (X)".
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_m, attrs: string, inner: string) => {
      const href = /href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs)
      const url = href ? firstGroup(href) : ''
      const label = inner.replace(/<[^>]+>/g, '').trim()
      if (!hasText(url)) return label
      return label !== '' && label !== url ? `${label} (${url})` : url
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|h[1-6]|ul|ol)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
  return decodeEntities(text)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function mapEventNode(n: z.infer<typeof EventNode>): MeetupEvent {
  const photoUrl = n.featuredEventPhoto?.highResUrl
  return {
    id: n.id,
    title: n.title,
    description: toPlainText(n.description ?? ''),
    dateTime: n.dateTime,
    endTime: n.endTime ?? null,
    eventUrl: n.eventUrl,
    going: n.rsvps?.totalCount ?? 0,
    rsvpNames: (n.rsvps?.edges ?? []).map((e) => e.node.member.name),
    venue: n.venue ?? null,
    image: hasText(photoUrl) ? { baseUrl: photoUrl } : null,
  }
}

export async function getMeetupEventById(meetupEventId: string): Promise<MeetupEvent> {
  logger.info('fetching meetup event by id', { meetupEventId })
  const data = await meetupFetch(
    `query($id: ID!) {
      event(id: $id) {
        ${EVENT_FIELDS}
      }
    }`,
    { id: meetupEventId },
    z.object({ event: EventNode }),
  )

  return mapEventNode(data.event)
}

export async function getMeetupEvents(): Promise<{
  upcoming: MeetupEvent[]
  past: MeetupEvent[]
}> {
  const data = await meetupFetch(
    `query($urlname: String!) {
      groupByUrlname(urlname: $urlname) {
        events(first: 50, sort: DESC) {
          edges { node { ${EVENT_FIELDS} } }
        }
      }
    }`,
    { urlname: GROUP_URLNAME },
    groupEvents(EventNode),
  )

  const edges = data.groupByUrlname?.events?.edges ?? []
  const all = edges.map((edge) => mapEventNode(edge.node))

  const now = new Date()
  const isUpcoming = (event: MeetupEvent) => new Date(event.dateTime) >= now

  // Upcoming sorted ascending (soonest first), past stays descending (most recent first)
  const upcoming = all
    .filter(isUpcoming)
    .toSorted((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
  const past = all.filter((event) => !isUpcoming(event))

  logger.info('fetched meetup events', { upcoming: upcoming.length, past: past.length })
  return { upcoming, past }
}

/**
 * The group as the admin debug page shows it. Loose: the response passes
 * through whole, these are the fields it reads.
 */
export const MeetupGroupInfo = z.looseObject({
  name: z.string(),
  urlname: z.string(),
  link: z.string(),
  memberships: z.looseObject({ totalCount: z.number() }),
  events: z.looseObject({ totalCount: z.number() }),
})
export type MeetupGroupInfo = z.infer<typeof MeetupGroupInfo>

export async function getGroupInfo(): Promise<MeetupGroupInfo | null> {
  logger.info('fetching group info')
  const data = await meetupFetch(
    `query($urlname: String!) {
      groupByUrlname(urlname: $urlname) {
        id
        name
        urlname
        link
        description
        memberships {
          totalCount
        }
        events(first: 10) {
          totalCount
          edges {
            node {
              id
              title
              eventUrl
              dateTime
              rsvps {
                totalCount
              }
              venue {
                name
                address
                city
              }
            }
          }
        }
      }
    }`,
    { urlname: GROUP_URLNAME },
    z.object({ groupByUrlname: MeetupGroupInfo.nullable() }),
  )

  return data.groupByUrlname
}
