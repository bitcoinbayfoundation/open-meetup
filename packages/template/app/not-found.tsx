import Link from 'next/link'
import { getUpcomingEvents } from '@/lib/events'
import { formatSiteDate } from '@/lib/datetime'
import { log } from '@/lib/logger'
import { isPageEnabled } from '@/lib/feature-pages'
import NotFoundPath from './not-found-path'

const logger = log('not-found')

const ROUTES = [
  { href: '/events', cmd: './events', note: 'meetups, workshops, socials' },
  { href: '/posts', cmd: './posts', note: 'writing from the community' },
  { href: '/map', cmd: './map', note: 'where to spend sats nearby' },
  { href: '/donate', cmd: './donate', note: 'fund the mission' },
  { href: '/', cmd: 'cd ~', note: 'back to the homepage' },
].filter((r) => isPageEnabled(r.href))

async function nextEvents() {
  try {
    return (await getUpcomingEvents()).slice(0, 3)
  } catch (err) {
    // A 404 must still render when the database is unreachable.
    logger.warn('could not load upcoming events', { err })
    return []
  }
}

export default async function NotFound() {
  const events = await nextEvents()

  return (
    <main className="grain min-h-screen bg-t-dark text-t-surface">
      <section className="mx-auto max-w-[1400px] px-6 pt-32 pb-16 lg:px-12 lg:pt-44">
        <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">bitcoin-cli getblock</span>
          <NotFoundPath />
        </div>
        <p className="mb-10 font-mono text-[0.65rem] text-t-accent-alt">
          error code: -5 · Block not found
        </p>

        <h1 className="font-mono text-[clamp(6rem,22vw,18rem)] leading-[0.85] font-bold tracking-[-0.04em] text-t-surface lowercase">
          404<span className="glow text-t-accent">.</span>
        </h1>

        <p className="mt-8 max-w-xl text-lg leading-relaxed text-t-surface/60">
          This page isn&apos;t in our chain. It got orphaned, or it was never mined. Pick a valid
          tip below.
        </p>
      </section>

      <section className="mx-auto grid max-w-[1400px] gap-12 px-6 pb-24 lg:grid-cols-2 lg:px-12">
        <div>
          <p className="mb-4 font-mono text-[0.6rem] tracking-[0.3em] text-t-accent uppercase">
            valid routes
          </p>
          <ul className="border-t border-t-surface/10">
            {ROUTES.map((r) => (
              <li key={r.href} className="border-b border-t-surface/10">
                <Link
                  href={r.href}
                  className="group flex items-baseline justify-between gap-6 py-4 font-mono"
                >
                  <span className="text-t-surface transition-colors group-hover:text-t-accent">
                    <span className="mr-3 text-t-surface/30">→</span>
                    {r.cmd}
                  </span>
                  <span className="text-right text-[0.7rem] text-t-surface/40">{r.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {events.length > 0 && (
          <div>
            <p className="mb-4 font-mono text-[0.6rem] tracking-[0.3em] text-t-accent uppercase">
              next blocks
            </p>
            <ul className="space-y-3">
              {events.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/events/${e.slug}`}
                    className="group block border border-t-surface/10 bg-t-dark-alt/40 p-5 transition-colors hover:border-t-accent/60"
                  >
                    <span className="mb-2 block font-mono text-[0.65rem] text-t-accent">
                      {formatSiteDate(e.start_at)}
                    </span>
                    <span className="block font-mono font-bold text-t-surface lowercase transition-colors group-hover:text-t-accent">
                      {e.title}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </main>
  )
}
