import { NextResponse } from 'next/server'
import { isDbConfigured, pool } from '@/lib/db'
import { buildIcsFeed } from '@/lib/ics'
import { getBaseUrl } from '@/lib/get-host'
import type { Event } from '@/lib/events'
import { log } from '@/lib/logger'

const logger = log('events.ics')

// Refresh once per hour — matches the REFRESH-INTERVAL hint in the feed.
export const revalidate = 3600

/**
 * Public iCalendar feed of all published events.
 *
 * Subscribe URLs:
 *   Google:  https://calendar.google.com/calendar/u/0/r/settings/addbyurl
 *   Apple:   Calendar → File → New Calendar Subscription…
 *   Outlook: Add calendar → Subscribe from web
 *
 * Emits a full past+future feed. Clients handle the windowing themselves,
 * and keeping past events in the feed means clients don't drop them from
 * users' calendars when they age out.
 */
export async function GET() {
  try {
    // Without a database the feed is a valid, empty calendar.
    const events = isDbConfigured
      ? (
          await pool.query<Event & { author_name: string }>(
            `SELECT e.*, u.name AS author_name
             FROM events e
             JOIN "user" u ON u.id = e.author_id
             WHERE e.status = 'published'
             ORDER BY e.start_at ASC`,
          )
        ).rows
      : []

    const body = buildIcsFeed({
      events,
      baseUrl: getBaseUrl(),
    })

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="events.ics"',
        // Let CDNs cache for an hour, allow stale-while-revalidate for a day.
        'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
      },
    })
  } catch (err) {
    logger.error('failed to build ICS feed', { err })
    return NextResponse.json({ error: 'Failed to build calendar feed' }, { status: 500 })
  }
}
