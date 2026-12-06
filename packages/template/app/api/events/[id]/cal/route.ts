import config from '@/site.config'
import { getEventBySlug } from '@/lib/events'
import { buildIcsFeed } from '@/lib/ics'

/** One event as an .ics download: the "add to calendar" link in event emails. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: slug } = await params
  const event = await getEventBySlug(slug)
  if (!event) {
    return new Response('Event not found', { status: 404 })
  }

  const ics = buildIcsFeed({ events: [event], baseUrl: config.url, calendarName: event.title })

  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${event.slug}.ics"`,
    },
  })
}
