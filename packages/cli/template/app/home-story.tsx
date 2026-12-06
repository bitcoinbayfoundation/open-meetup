import Image from 'next/image'
import Link from 'next/link'
import config from '@/site.config'
import type { Event } from '@/lib/events'
import { formatSiteDate } from '@/lib/datetime'
import { partnerHref, partners, type Partner } from '@/lib/partners'
import { isPageEnabled } from '@/lib/feature-pages'
import { Reveal } from './home-client'

const FUNDAMENTALS = [
  { key: 'SUPPLY', val: '21,000,000', note: 'fixed. forever.' },
  { key: 'UPTIME', val: '99.98%', note: '15+ years running.' },
  { key: 'NETWORK', val: '24/7/365', note: 'never closes.' },
  { key: 'TRUST', val: 'VERIFY', note: "don't trust. verify." },
]

export function WhatWeDoSection() {
  return (
    <section className="overflow-hidden bg-t-surface text-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-24 lg:px-12 lg:py-36">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:sticky lg:top-[100px] lg:col-span-4 lg:self-start">
            <Reveal>
              <span className="mb-6 inline-block bg-t-accent/10 px-3 py-1 font-mono text-[0.55rem] tracking-[0.3em] text-t-accent uppercase">
                what we do
              </span>
              <h2 className="font-mono text-[clamp(2rem,4vw,3.2rem)] leading-[0.92] font-bold tracking-[-0.02em] text-t-dark lowercase">
                growing <span className="text-t-accent">bitcoin</span>
                <br />
                from the ground up.
              </h2>
              <p className="mt-6 max-w-[32ch] font-sans text-[0.95rem] leading-[1.7] text-t-dark/60">
                We&apos;re not waiting for permission. We&apos;re building the infrastructure for
                sound money adoption — one meetup, one workshop, one community event at a time.
              </p>
            </Reveal>
          </div>

          <div className="space-y-6 lg:col-span-7 lg:col-start-6">
            {config.programs.map((program, i) => (
              <Reveal key={program.name} delay={i * 150}>
                <div className="group border-l-4 border-l-t-accent bg-t-white p-8 transition-transform duration-300 hover:translate-x-2 lg:p-10">
                  <div className="mb-4 flex items-start justify-between">
                    <span className="font-mono text-[0.6rem] tracking-[0.15em] text-t-dark/25">
                      {String(i + 1).padStart(3, '0')}
                    </span>
                    <span className="font-mono text-[0.6rem] text-t-accent opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      →
                    </span>
                  </div>
                  <h3 className="font-mono text-[1.3rem] leading-tight font-bold tracking-[-0.01em] text-t-dark lowercase">
                    {program.name}
                  </h3>
                  <p className="mt-3 font-sans text-[0.9rem] leading-[1.75] text-t-dark/60">
                    {program.description}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function MissionSection() {
  return (
    <section className="grid min-h-[80vh] grid-cols-1 lg:grid-cols-2">
      <div className="grain flex flex-col justify-center bg-t-accent p-10 text-t-dark lg:p-16 xl:p-24">
        <Reveal>
          <span className="mb-6 block font-mono text-[0.55rem] tracking-[0.3em] text-t-dark/50 uppercase">
            the mission
          </span>
          <h2 className="font-mono text-[clamp(2.2rem,4.5vw,4rem)] leading-[0.9] font-bold tracking-[-0.03em] text-t-dark lowercase">
            bitcoin is for
            <br />
            everyone.
          </h2>
          <p className="mt-6 max-w-[38ch] font-sans text-[clamp(0.95rem,1.2vw,1.1rem)] leading-[1.7] text-t-dark/70">
            A {config.legal.nonprofitStatus} nonprofit making Bitcoin accessible in{' '}
            {config.location.city} — not just for the technically inclined. Sound money is a human
            right.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/about"
              className="bg-t-dark px-7 py-3 font-mono text-[0.72rem] font-semibold tracking-[0.04em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
            >
              our story
            </Link>
            {isPageEnabled('/donate') && (
              <Link
                href="/donate"
                className="border-2 border-t-dark/40 px-7 py-3 font-mono text-[0.72rem] tracking-[0.04em] text-t-dark lowercase transition-all duration-200 hover:border-t-dark hover:bg-t-dark hover:text-t-surface"
              >
                support us
              </Link>
            )}
          </div>
        </Reveal>
      </div>

      <div className="grain scanlines flex flex-col justify-center bg-t-dark p-10 text-t-surface lg:p-16 xl:p-24">
        <Reveal delay={200}>
          <div className="mb-8 font-mono text-[0.6rem] text-t-surface/50">
            <span className="text-t-accent">$</span> cat /bitcoin/fundamentals.dat
          </div>
          <div className="space-y-8">
            {FUNDAMENTALS.map((row) => (
              <div key={row.key} className="border-b border-t-surface/8 pb-6">
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[0.6rem] tracking-[0.2em] text-t-accent uppercase">
                    {row.key}
                  </span>
                  <span className="font-mono text-[clamp(1.8rem,3vw,2.8rem)] leading-none font-bold tracking-tight text-t-surface">
                    {row.val}
                  </span>
                </div>
                <span className="mt-1 block text-right font-mono text-[0.65rem] text-t-surface/60">
                  {row.note}
                </span>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/** Partners with a logo, from content/partners.json. Hidden when none has one. */
export function SupportersSection() {
  const withLogos = partners.filter((p): p is Partner & { logo: string } => p.logo !== undefined)
  if (withLogos.length === 0) return null

  return (
    <section className="bg-t-surface py-16">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
        <div className="flex flex-col items-center gap-8 text-center">
          <Link
            href="/partners"
            className="font-mono text-[0.75rem] tracking-[0.25em] text-t-dark/60 uppercase transition-colors hover:text-t-accent"
          >
            supported by
          </Link>
          <div className="flex flex-wrap items-center justify-center gap-10 lg:gap-14">
            {withLogos.map((p) => (
              <a
                key={p.name}
                href={partnerHref(p)}
                target="_blank"
                rel="noopener noreferrer"
                className="opacity-70 transition-opacity duration-300 hover:opacity-100"
              >
                <Image
                  src={p.logo}
                  alt={p.name}
                  width={120}
                  height={48}
                  unoptimized
                  className="max-h-[36px] w-auto object-contain"
                />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function EventCard({ event }: { event: Event }) {
  return (
    <Link
      href={`/events/${event.slug}`}
      className="group block border-l-4 border-l-t-accent bg-t-surface/5 p-8 transition-colors duration-300 hover:bg-t-surface/8 lg:p-10"
    >
      <span className="mb-4 block font-mono text-[0.6rem] tracking-[0.15em] text-t-accent">
        {formatSiteDate(event.start_at)}
      </span>
      <h3 className="font-mono text-[1.3rem] leading-tight font-bold tracking-[-0.01em] text-t-surface lowercase transition-colors group-hover:text-t-accent">
        {event.title}
      </h3>
      {event.venue_name !== null && (
        <p className="mt-3 font-sans text-[0.9rem] leading-[1.75] text-t-surface/60">
          {event.venue_name}
        </p>
      )}
    </Link>
  )
}

/** Who we are, for people and crawlers, beside the next few events on the calendar. */
export function AboutSection({ events }: { events: Event[] }) {
  return (
    <section className="grain bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-24 lg:px-12 lg:py-36">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: sticky header */}
          <div className="lg:sticky lg:top-[100px] lg:col-span-4 lg:self-start">
            <Reveal>
              <span className="mb-6 inline-block bg-t-accent/10 px-3 py-1 font-mono text-[0.55rem] tracking-[0.3em] text-t-accent uppercase">
                the foundation
              </span>
              <h2 className="font-mono text-[clamp(2rem,4vw,3.2rem)] leading-[0.92] font-bold tracking-[-0.02em] text-t-surface lowercase">
                {config.location.city}&apos;s <span className="text-t-accent">bitcoin</span>
                <br />
                community.
              </h2>
              <p className="mt-6 max-w-[32ch] font-sans text-[0.95rem] leading-[1.7] text-t-surface/60">
                {config.org.name} is a {config.legal.nonprofitStatus} nonprofit in{' '}
                {config.location.city}, {config.location.state}. {config.org.description}
              </p>
            </Reveal>
          </div>

          {/* Right: what's next on the calendar */}
          <div className="space-y-6 lg:col-span-7 lg:col-start-6">
            {events.map((event, i) => (
              <Reveal key={event.id} delay={i * 100}>
                <EventCard event={event} />
              </Reveal>
            ))}
            <Reveal delay={events.length * 100}>
              <Link
                href="/events"
                className="group flex items-center justify-between border border-t-surface/20 p-6 transition-all duration-300 hover:border-t-accent/40 lg:p-8"
              >
                <p className="font-mono text-[clamp(1rem,2vw,1.4rem)] font-bold text-t-surface lowercase transition-colors group-hover:text-t-accent">
                  {events.length > 0 ? 'see every event →' : 'see the calendar →'}
                </p>
              </Link>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  )
}
