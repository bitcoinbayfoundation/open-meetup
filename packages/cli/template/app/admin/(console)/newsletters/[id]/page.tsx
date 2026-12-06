import { requireAdmin } from '@/lib/require-admin'
import { getNewsletterById } from '@/lib/newsletters'
import { getUpcomingEvents } from '@/lib/events'
import { notFound } from 'next/navigation'
import { SITE_TIMEZONE } from '@/lib/datetime'
import config from '@/site.config'
import NewsletterEditor from './editor'

export default async function AdminNewsletterEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireAdmin()
  const { id } = await params
  const newsletter = await getNewsletterById(id)
  if (!newsletter) notFound()

  // Fetch upcoming events for the next 30 days to pre-populate
  const upcoming = await getUpcomingEvents()
  const thirtyDaysOut = new Date()
  thirtyDaysOut.setDate(thirtyDaysOut.getDate() + 30)

  const upcomingEvents = upcoming
    .filter((e) => new Date(e.start_at) <= thirtyDaysOut)
    .map((e) => {
      const start = new Date(e.start_at)
      const dateStr = start.toLocaleDateString('en-US', {
        timeZone: SITE_TIMEZONE,
        month: 'numeric',
        day: 'numeric',
      })
      const timeStr = start.toLocaleTimeString('en-US', {
        timeZone: SITE_TIMEZONE,
        hour: 'numeric',
        minute: '2-digit',
      })
      const details = [timeStr, e.venue_name].filter(Boolean).join(' · ')
      return {
        date: dateStr,
        name: e.title,
        details,
        url: `${config.url}/events/${e.slug}`,
      }
    })

  return <NewsletterEditor newsletter={newsletter} upcomingEvents={upcomingEvents} />
}
