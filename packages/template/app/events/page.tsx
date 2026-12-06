import { genMetadata } from '@/lib/og'
import { serializeJsonLd } from '@/lib/json-ld'
import NewsletterForm from '../newsletter-form'
import { getUpcomingEvents, getPastEvents } from '@/lib/events'
import type { Event } from '@/lib/events'
import Link from 'next/link'
import Image from 'next/image'
import { formatSiteDate, formatSiteTime, utcToSiteDatetimeLocal } from '@/lib/datetime'
import { hasText } from '@/lib/text'
import config from '@/site.config'
import { eventJsonLd } from './event-json-ld'

export const revalidate = 60

const programList = config.programs.map((p) => p.name).join(', ')

export const metadata = genMetadata({
  path: '/events',
  title: `Bitcoin & Blockchain Events in ${config.location.city}, ${config.location.stateAbbrev} — ${config.org.name}`,
  description: `Join ${config.org.name}'s meetups and events in ${config.location.city}, ${config.location.state}: ${programList}. Open to all — beginners welcome.`,
})

const meetupUrl =
  config.meetup === undefined ? null : `https://www.meetup.com/${config.meetup.groupSlug}/`

const feedUrl = `${config.url}/events.ics`
const webcalUrl = `webcal://${new URL(config.url).host}/events.ics`

const eventsFaqs = [
  {
    question: `What events does ${config.org.shortName} host?`,
    answer: `${config.org.name} hosts events across the ${config.location.areaDescription}: ${programList}. Every upcoming event is listed on this page and in the calendar feed.`,
  },
  {
    question: `Are ${config.org.shortName} events free to attend?`,
    answer: `Each event listing shows whether it is free or ticketed, and the price when there is one.`,
  },
  {
    question: `Where are ${config.org.shortName} meetups held?`,
    answer: `${config.org.name} events are held at various venues across the ${config.location.areaDescription}. Venue details are posted with each event listing. Check ${config.contact.domain}/events${meetupUrl === null ? '' : ' or our Meetup group'} for specific locations.`,
  },
  {
    question: 'Do I need Bitcoin experience to attend?',
    answer: `No experience is needed. ${config.org.name} events are open to every skill level, from people who just heard about Bitcoin to longtime bitcoiners.`,
  },
]

const eventsFaqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: eventsFaqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
}

function EventCard({ event }: { event: Event & { rsvp_count?: number } }) {
  return (
    <Link
      href={`/events/${event.slug}`}
      className="group block border border-t-surface/10 transition-colors hover:border-t-accent/30"
    >
      {hasText(event.image) && (
        <div className="aspect-[2/1] overflow-hidden border-b border-t-surface/10">
          <Image
            src={event.image}
            alt={event.title}
            width={600}
            height={300}
            unoptimized
            className="size-full object-cover opacity-80 transition-opacity group-hover:opacity-100"
          />
        </div>
      )}
      <div className="p-5 md:p-6">
        {/* Date line */}
        <p className="mb-2 font-mono text-[0.65rem] text-t-accent">
          {formatSiteDate(event.start_at)} &middot; {formatSiteTime(event.start_at)}
          {hasText(event.end_at) && ` – ${formatSiteTime(event.end_at)}`}
        </p>

        <h2 className="mb-2 font-mono text-lg font-bold text-t-surface lowercase transition-colors group-hover:text-t-accent">
          {event.title}
        </h2>

        {hasText(event.hosts) && (
          <p className="mb-3 font-mono text-[0.65rem] text-t-surface/50">hosted by {event.hosts}</p>
        )}

        {/* Venue */}
        {hasText(event.venue_name) && (
          <p className="font-sans text-sm text-t-surface/60">
            {event.venue_name}
            {hasText(event.venue_address) && (
              <span className="text-t-surface/50"> &middot; {event.venue_address}</span>
            )}
          </p>
        )}

        {/* Price badge */}
        <div className="mt-3 flex items-center gap-3">
          <span
            className={`border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${
              event.is_free ? 'border-green-500/30 text-green-400' : 'border-t-warm/30 text-t-warm'
            }`}
          >
            {event.is_free ? 'free' : (event.price ?? 'paid')}
          </span>
          {event.rsvp_count != null && event.rsvp_count > 0 && (
            <span className="font-mono text-[0.6rem] text-t-surface/50">
              {event.rsvp_count} going
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}

interface EventSection {
  label: string
  events: (Event & { rsvp_count?: number })[]
}

const DAY_MS = 86_400_000

/** The site-timezone calendar date an instant falls on, as days since 1970-01-01. */
function siteDayNumber(iso: string): number {
  const [y, m, d] = utcToSiteDatetimeLocal(iso).slice(0, 10).split('-').map(Number)
  return Date.UTC(y, m - 1, d) / DAY_MS
}

/**
 * Sections follow the organization's calendar, not the server's: on a UTC
 * server an evening event would otherwise slip into the next week or month.
 */
function groupUpcomingEvents(events: (Event & { rsvp_count?: number })[]): EventSection[] {
  if (events.length === 0) return []

  const nowIso = new Date().toISOString()
  const today = siteDayNumber(nowIso)
  // 1970-01-01 was a Thursday; weeks run Sunday to Saturday.
  const thisWeekEnd = today - ((today + 4) % 7) + 7
  const nextWeekEnd = thisWeekEnd + 7
  const currentYear = utcToSiteDatetimeLocal(nowIso).slice(0, 4)

  const thisWeekEvents: typeof events = []
  const nextWeekEvents: typeof events = []
  const laterEvents: typeof events = []

  for (const event of events) {
    const day = siteDayNumber(event.start_at)
    if (day < thisWeekEnd) {
      thisWeekEvents.push(event)
    } else if (day < nextWeekEnd) {
      nextWeekEvents.push(event)
    } else {
      laterEvents.push(event)
    }
  }

  const sections: EventSection[] = []

  if (thisWeekEvents.length > 0) {
    sections.push({ label: 'this week', events: thisWeekEvents })
  }
  if (nextWeekEvents.length > 0) {
    sections.push({ label: 'next week', events: nextWeekEvents })
  }

  // Remaining events by month, keyed YYYY-MM in the site timezone
  const monthGroups = new Map<string, typeof events>()
  for (const event of laterEvents) {
    const key = utcToSiteDatetimeLocal(event.start_at).slice(0, 7)
    const group = monthGroups.get(key) ?? []
    group.push(event)
    monthGroups.set(key, group)
  }

  for (const [key, group] of monthGroups) {
    const label = new Date(`${key}-01T12:00:00Z`)
      .toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'long',
        year: key.startsWith(currentYear) ? undefined : 'numeric',
      })
      .toLowerCase()
    sections.push({ label, events: group })
  }

  return sections
}

function CalendarSubscribe() {
  return (
    <div className="mb-16 border border-t-surface/10 p-6 md:p-8">
      <div className="flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="mb-2 font-mono text-base font-bold text-t-surface lowercase">
            subscribe to the calendar
          </h3>
          <p className="max-w-xl font-mono text-[0.75rem] leading-relaxed text-t-surface/60">
            add every {config.org.shortName.toLowerCase()} event to your calendar of choice —
            google, outlook, apple, or anything that speaks ical. new events show up automatically.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link
            href="/events.ics"
            prefetch={false}
            data-track="calendar_subscribe"
            data-track-via="ics"
            className="inline-block border border-t-accent px-5 py-2 font-mono text-[0.7rem] font-semibold tracking-[0.06em] text-t-accent lowercase transition-all duration-200 hover:bg-t-accent hover:text-t-dark"
          >
            download .ics
          </Link>
          <a
            href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`}
            data-track="calendar_subscribe"
            data-track-via="google"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block border border-t-surface/30 px-5 py-2 font-mono text-[0.7rem] font-semibold tracking-[0.06em] text-t-surface/80 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent"
          >
            add to google
          </a>
          <a
            href={webcalUrl}
            data-track="calendar_subscribe"
            data-track-via="webcal"
            className="inline-block border border-t-surface/30 px-5 py-2 font-mono text-[0.7rem] font-semibold tracking-[0.06em] text-t-surface/80 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent"
          >
            add to apple / outlook
          </a>
        </div>
      </div>
      <p className="mt-5 font-mono text-[0.65rem] text-t-surface/40">
        feed url: <code className="text-t-surface/60">{feedUrl}</code>
      </p>
    </div>
  )
}

function EventsFaq() {
  return (
    <section className="mt-20">
      <div className="mb-8 flex items-center gap-4">
        <h2 className="font-mono text-xl font-bold text-t-surface lowercase">frequently asked</h2>
        <div className="flex-1 border-t border-t-surface/10" />
      </div>
      <div className="max-w-[72ch] space-y-4">
        {eventsFaqs.map((faq) => (
          <details key={faq.question} className="group border border-t-surface/10 bg-t-surface/5">
            <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-mono text-[0.85rem] text-t-surface/80 transition-colors hover:text-t-accent">
              <span>{faq.question}</span>
              <span className="ml-4 shrink-0 text-lg text-t-accent transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="border-t border-t-surface/10 px-5 pt-4 pb-5 text-[0.85rem] leading-[1.8] text-t-surface/60">
              {faq.answer}
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}

function MeetupCta({ href }: { href: string }) {
  return (
    <div className="mt-16 border-t border-t-surface/10 pt-12 text-center">
      <p className="mb-6 font-mono text-sm text-t-surface/60">
        rsvp and stay updated on our meetup group
      </p>
      <a
        href={href}
        data-track="meetup_rsvp_click"
        data-track-placement="events-footer"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block bg-t-accent px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
      >
        view on meetup
      </a>
    </div>
  )
}

function PastEvents({ past }: { past: (Event & { rsvp_count?: number })[] }) {
  if (past.length === 0) return null
  return (
    <section>
      <div className="mb-8 flex items-center gap-4">
        <h2 className="font-mono text-xl font-bold text-t-surface lowercase">past events</h2>
        <div className="flex-1 border-t border-t-surface/10" />
        <span className="font-mono text-[0.6rem] text-t-surface/50">
          {past.length} event{past.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {past.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </div>
    </section>
  )
}

export default async function EventsPage() {
  const [upcoming, past] = await Promise.all([getUpcomingEvents(), getPastEvents()])

  const allPublished = [...upcoming, ...past]
  const jsonLd = allPublished.map(eventJsonLd)
  const upcomingSections = groupUpcomingEvents(upcoming)

  return (
    <main className="scanlines min-h-screen bg-t-dark">
      {jsonLd.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(jsonLd.length === 1 ? jsonLd[0] : jsonLd),
          }}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(eventsFaqJsonLd) }}
      />

      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        {/* Terminal prompt */}
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">curl api.{config.contact.domain}/events</span>
        </div>

        <h1 className="mb-6 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          events<span className="glow text-t-accent">.</span>
        </h1>

        <p className="mb-8 max-w-2xl text-lg leading-relaxed text-t-surface/60">
          Bitcoin meetups, workshops, and community events in {config.location.city}. Open to all
          levels — beginners welcome.
        </p>

        {/* Upcoming Events — time-based sections */}
        {upcomingSections.length === 0 ? (
          <section className="mb-16">
            <div className="mb-8 flex items-center gap-4">
              <h2 className="font-mono text-xl font-bold text-t-surface lowercase">upcoming</h2>
              <div className="flex-1 border-t border-t-surface/10" />
            </div>
            <div className="border border-t-surface/10 p-8">
              <p className="mb-4 font-mono text-sm text-t-surface/40">
                no upcoming events scheduled.
              </p>
              {meetupUrl !== null && (
                <a
                  href={meetupUrl}
                  data-track="meetup_rsvp_click"
                  data-track-placement="events-empty"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[0.78rem] text-t-accent lowercase transition-colors hover:text-t-surface"
                >
                  check our meetup group for updates →
                </a>
              )}
            </div>
          </section>
        ) : (
          upcomingSections.map((section) => (
            <section key={section.label} className="mb-16">
              <div className="mb-8 flex items-center gap-4">
                <h2 className="font-mono text-xl font-bold text-t-surface lowercase">
                  {section.label}
                </h2>
                <div className="flex-1 border-t border-t-surface/10" />
                <span className="font-mono text-[0.6rem] text-t-surface/50">
                  {section.events.length} event{section.events.length !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {section.events.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            </section>
          ))
        )}

        <div className="mb-16">
          <NewsletterForm formLocation="events" />
        </div>

        {/* Calendar subscription */}
        <CalendarSubscribe />

        {/* Past Events */}
        <PastEvents past={past} />

        {/* FAQ */}
        <EventsFaq />

        {/* Meetup CTA */}
        {meetupUrl !== null && <MeetupCta href={meetupUrl} />}
      </div>
    </main>
  )
}
