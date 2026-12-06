import { getEventBySlug, getRsvps, type Event, type Rsvp } from '@/lib/events'
import { notFound } from 'next/navigation'
import { formatSiteDate, formatSiteTime } from '@/lib/datetime'
import { serializeJsonLd } from '@/lib/json-ld'
import { hasText } from '@/lib/text'
import { DEFAULT_OG_IMAGE } from '@/lib/og'
import { eventJsonLd } from '../event-json-ld'
import type { Metadata } from 'next'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import Link from 'next/link'
import Image from 'next/image'
import EventRsvp from './rsvp'
import config from '@/site.config'

export const revalidate = 60

// Empty list: pages render on first visit and are then cached (ISR), instead
// of rendering dynamically on every request.
export async function generateStaticParams() {
  return []
}

export async function generateMetadata(ctx: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await ctx.params
  const event = await getEventBySlug(slug)
  if (!event) return {}

  const title = hasText(event.meta_title) ? event.meta_title : `${event.title} — ${config.org.name}`
  const description =
    [event.meta_description, event.description.slice(0, 160)].find(hasText) ??
    `Join us for ${event.title} in ${config.location.city}.`
  const image = [event.og_image, event.image].find(hasText) ?? DEFAULT_OG_IMAGE

  return {
    title,
    description,
    alternates: {
      canonical: `${config.url}/events/${slug}`,
    },
    openGraph: {
      title,
      description,
      type: 'article',
      images: [{ url: image, width: 1200, height: 630, alt: event.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  }
}

function breadcrumbJsonLd(event: Event) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: config.url,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Events',
        item: `${config.url}/events`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: event.title,
        item: `${config.url}/events/${event.slug}`,
      },
    ],
  }
}

function EventSidebar({ event, isPast, rsvps }: { event: Event; isPast: boolean; rsvps: Rsvp[] }) {
  return (
    <div className="order-1 lg:order-2 lg:col-span-1">
      <div className="space-y-6 border border-t-surface/10 p-6 lg:sticky lg:top-28">
        {/* Date & time */}
        <div>
          <p className="mb-2 font-mono text-[0.6rem] tracking-widest text-t-surface/50 uppercase">
            when
          </p>
          <p className="font-mono text-sm text-t-surface">{formatSiteDate(event.start_at)}</p>
          <p className="font-mono text-sm text-t-surface/70">
            {formatSiteTime(event.start_at)}
            {hasText(event.end_at) && ` – ${formatSiteTime(event.end_at)}`}
          </p>
        </div>

        {/* Venue */}
        {hasText(event.venue_name) && (
          <div>
            <p className="mb-2 font-mono text-[0.6rem] tracking-widest text-t-surface/50 uppercase">
              where
            </p>
            <a
              href={`https://maps.apple.com/?q=${encodeURIComponent(
                hasText(event.venue_address)
                  ? `${event.venue_name}, ${event.venue_address}`
                  : event.venue_name,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group/map block"
            >
              <p className="font-mono text-sm text-t-surface transition-colors group-hover/map:text-t-accent">
                {event.venue_name}
              </p>
              {hasText(event.venue_address) && (
                <p className="font-mono text-[0.75rem] text-t-surface/60 transition-colors group-hover/map:text-t-accent/70">
                  {event.venue_address}
                </p>
              )}
              <p className="mt-1 font-mono text-[0.6rem] text-t-accent/80 transition-colors group-hover/map:text-t-accent">
                open in maps →
              </p>
            </a>
          </div>
        )}

        {/* Price */}
        <div>
          <p className="mb-2 font-mono text-[0.6rem] tracking-widest text-t-surface/50 uppercase">
            price
          </p>
          <span className={`font-mono text-sm ${event.is_free ? 'text-green-400' : 'text-t-warm'}`}>
            {event.is_free ? 'free' : (event.price ?? 'paid')}
          </span>
        </div>

        {/* RSVP / Meetup link */}
        {hasText(event.meetup_url) && !isPast && (
          <a
            href={event.meetup_url}
            target="_blank"
            rel="noopener noreferrer"
            data-track="meetup_rsvp_click"
            data-track-event={event.slug}
            className="block w-full bg-t-accent px-6 py-3 text-center font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            rsvp on meetup
          </a>
        )}

        {/* RSVP */}
        {!isPast && <EventRsvp eventId={event.id} initialRsvps={rsvps} />}

        {/* Attendee count for past events */}
        {isPast && rsvps.length > 0 && (
          <p className="font-mono text-[0.65rem] text-t-surface/40">{rsvps.length} attended</p>
        )}
      </div>
    </div>
  )
}

export default async function EventPage(ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const event = await getEventBySlug(slug)
  if (!event) notFound()

  const isPast = new Date(event.start_at) < new Date()
  const rsvps = await getRsvps(event.id)
  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(eventJsonLd(event)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd(event)) }}
      />

      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        {/* Breadcrumb */}
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
          <Link href="/events" className="text-t-surface/60 transition-colors hover:text-t-accent">
            ← all events
          </Link>
          <span className="text-t-surface/40"> / </span>
          <span className="text-t-surface/70">{event.slug}</span>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-12">
          {/* Left column: main content */}
          <div className="order-2 lg:order-1 lg:col-span-2">
            {/* Past badge */}
            {isPast && (
              <span className="mb-4 inline-block border border-t-surface/20 px-2 py-0.5 font-mono text-[0.6rem] text-t-surface/40 lowercase">
                past event
              </span>
            )}

            <h1 className="mb-6 font-mono text-[clamp(2rem,5vw,4rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
              {event.title}
              <span className="glow text-t-accent">.</span>
            </h1>

            {hasText(event.hosts) && (
              <p className="mb-8 font-mono text-sm text-t-surface/60">
                hosted by <span className="text-t-surface/90">{event.hosts}</span>
              </p>
            )}

            {/* Event image */}
            {hasText(event.image) && (
              <div className="mb-8 overflow-hidden border border-t-surface/10">
                <Image
                  src={event.image}
                  alt={event.title}
                  width={800}
                  height={450}
                  unoptimized
                  className="w-full object-cover"
                />
              </div>
            )}

            {/* Description */}
            {hasText(event.description) && (
              <div>
                <h2 className="mb-4 font-mono text-lg font-bold text-t-surface lowercase">
                  details
                </h2>
                <div className="prose-dark">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{event.description}</ReactMarkdown>
                </div>
              </div>
            )}
          </div>

          {/* Right column: sidebar — shows first on mobile */}
          <EventSidebar event={event} isPast={isPast} rsvps={rsvps} />
        </div>
      </div>
    </main>
  )
}
