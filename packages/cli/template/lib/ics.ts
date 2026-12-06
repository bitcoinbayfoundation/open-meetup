/**
 * Minimal iCalendar (RFC 5545) feed generator.
 *
 * Emits a VCALENDAR containing one VEVENT per event so calendar clients
 * (Google, Outlook, Apple, Fastmail, etc.) can subscribe to a live feed
 * and auto-sync additions/updates/removals.
 *
 * No external deps — the format is simple and we control every field.
 */

import config from '@/site.config'
import { SITE_TIMEZONE } from './datetime'
import type { Event } from './events'
import { hasText } from './text'

const CRLF = '\r\n'
const PROD_ID = `-//${config.org.name}//Events//EN`

/**
 * Escape reserved iCalendar text characters per RFC 5545 §3.3.11.
 * Order matters: backslash first so we don't double-escape.
 */
function escapeText(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

/**
 * Fold lines to 75 octets per RFC 5545 §3.1. Continuation lines start with
 * a single space. We fold on character count as a pragmatic approximation
 * (all our content is ASCII-safe after escapeText).
 */
function foldLine(line: string): string {
  if (line.length <= 75) return line
  const chunks: string[] = []
  let i = 0
  chunks.push(line.slice(0, 75))
  i = 75
  while (i < line.length) {
    chunks.push(' ' + line.slice(i, i + 74))
    i += 74
  }
  return chunks.join(CRLF)
}

function pad(n: number, w = 2): string {
  return String(n).padStart(w, '0')
}

/** Format a Date as UTC in the ICS DATE-TIME form: 20260801T140000Z */
function formatUtc(input: string | Date): string {
  const d = typeof input === 'string' ? new Date(input) : input
  return (
    d.getUTCFullYear().toString() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z'
  )
}

interface BuildFeedOptions {
  events: Event[]
  baseUrl: string
  calendarName?: string
  calendarDescription?: string
}

/**
 * Build a full VCALENDAR document. Returns a string suitable for
 * `Content-Type: text/calendar; charset=utf-8`.
 */
export function buildIcsFeed({
  events,
  baseUrl,
  calendarName = `${config.org.name} Events`,
  calendarDescription = `Bitcoin meetups, workshops, and community events in the ${config.location.areaDescription}.`,
}: BuildFeedOptions): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PROD_ID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    // X-WR-* are widely supported hints for calendar client display
    `X-WR-CALNAME:${escapeText(calendarName)}`,
    `X-WR-CALDESC:${escapeText(calendarDescription)}`,
    `X-WR-TIMEZONE:${SITE_TIMEZONE}`,
    // Refresh hints — Google honors X-PUBLISHED-TTL, Apple honors REFRESH-INTERVAL
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ]

  const now = formatUtc(new Date())
  const host = new URL(baseUrl).host

  for (const event of events) {
    const uid = `event-${event.id}@${host}`
    const url = `${baseUrl}/events/${event.slug}`
    // Fall back to +2h if no end time is given — most calendar clients
    // reject VEVENTs without either DTEND or DURATION.
    const start = new Date(event.start_at)
    const end = hasText(event.end_at)
      ? new Date(event.end_at)
      : new Date(start.getTime() + 2 * 60 * 60 * 1000)

    const summary = event.title
    const descriptionParts: string[] = []
    if (event.description !== '') descriptionParts.push(event.description)
    if (hasText(event.hosts)) descriptionParts.push(`Hosted by ${event.hosts}`)
    if (hasText(event.meetup_url)) descriptionParts.push(`Meetup: ${event.meetup_url}`)
    descriptionParts.push(`Details: ${url}`)
    const description = descriptionParts.join('\n\n')

    const locationParts: string[] = []
    if (hasText(event.venue_name)) locationParts.push(event.venue_name)
    if (hasText(event.venue_address)) locationParts.push(event.venue_address)
    const location = locationParts.join(', ')

    const eventLines: string[] = [
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${now}`,
      `DTSTART:${formatUtc(start)}`,
      `DTEND:${formatUtc(end)}`,
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(description)}`,
      `URL:${url}`,
      `LAST-MODIFIED:${formatUtc(event.updated_at)}`,
      `CREATED:${formatUtc(event.created_at)}`,
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
    ]
    if (location !== '') eventLines.push(`LOCATION:${escapeText(location)}`)
    if (hasText(event.image)) eventLines.push(`IMAGE;VALUE=URI:${event.image}`)
    eventLines.push('END:VEVENT')

    lines.push(...eventLines)
  }

  lines.push('END:VCALENDAR')

  return lines.map(foldLine).join(CRLF) + CRLF
}
