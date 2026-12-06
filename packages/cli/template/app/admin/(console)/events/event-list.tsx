'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Event } from '@/lib/events'
import { useState } from 'react'
import { hasText } from '@/lib/text'
import { SITE_TIMEZONE } from '@/lib/datetime'

function isPast(event: Event): boolean {
  return new Date(event.start_at) < new Date()
}

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-US', {
    timeZone: SITE_TIMEZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatTime(date: string): string {
  return new Date(date).toLocaleTimeString('en-US', {
    timeZone: SITE_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
  })
}

function EventRow({
  event,
  toggling,
  onToggle,
  onDelete,
}: {
  event: Event
  toggling: boolean
  onToggle: () => void
  onDelete: () => void
}) {
  return (
    <div className="border border-t-surface/20 p-5 transition-colors hover:border-t-surface/30">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h2 className="truncate font-mono font-bold text-t-surface lowercase">{event.title}</h2>

            {/* Status badge */}
            <button
              onClick={onToggle}
              disabled={toggling}
              className={`shrink-0 border px-2 py-0.5 font-mono text-[0.6rem] lowercase transition-colors ${
                event.status === 'published'
                  ? 'border-t-accent/40 text-t-accent hover:border-t-surface/40 hover:text-t-surface/60'
                  : 'border-t-surface/30 text-t-surface/55 hover:border-t-accent/40 hover:text-t-accent'
              }`}
            >
              {toggling ? '...' : event.status}
            </button>

            {/* Past badge */}
            {isPast(event) && (
              <span className="border border-t-surface/25 px-2 py-0.5 font-mono text-[0.6rem] text-t-surface/45 lowercase">
                past
              </span>
            )}
          </div>

          {/* Meta line */}
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[0.65rem] text-t-surface/55">
              {formatDate(event.start_at)} &middot; {formatTime(event.start_at)}
              {hasText(event.end_at) && ` – ${formatTime(event.end_at)}`}
              {hasText(event.venue_name) && ` &middot; ${event.venue_name}`}
            </p>
          </div>

          {hasText(event.hosts) && (
            <p className="mt-1 font-mono text-[0.6rem] text-t-surface/45">
              hosted by {event.hosts}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            href={`/admin/events/${event.id}/edit`}
            className="cursor-pointer border border-t-surface/25 px-3 py-1 font-mono text-[0.68rem] text-t-surface/65 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent"
          >
            edit
          </Link>
          <button
            onClick={onDelete}
            className="cursor-pointer border border-t-accent-alt/30 px-3 py-1 font-mono text-[0.68rem] text-t-accent-alt/70 lowercase transition-colors hover:border-t-accent-alt hover:bg-t-accent-alt/10 hover:text-t-accent-alt"
          >
            delete
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminEventList({ events }: { events: Event[] }) {
  const router = useRouter()
  const [togglingId, setTogglingId] = useState<string | null>(null)

  async function handleToggleStatus(event: Event) {
    setTogglingId(event.id)
    const newStatus = event.status === 'published' ? 'draft' : 'published'
    await fetch(`/api/events/${event.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    })
    setTogglingId(null)
    router.refresh()
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"?`)) return
    await fetch(`/api/events/${id}`, { method: 'DELETE' })
    router.refresh()
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">ls ./events</span>
        </div>

        <div className="mb-8 flex items-start justify-between">
          <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            events<span className="glow text-t-accent">.</span>
          </h1>
          <div className="flex items-center gap-3">
            <Link
              href="/admin/events/new"
              className="bg-t-accent px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
            >
              new event
            </Link>
          </div>
        </div>

        {events.length === 0 ? (
          <p className="font-mono text-sm text-t-surface/55">
            no events yet. create your first one.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {events.map((event) => (
              <EventRow
                key={event.id}
                event={event}
                toggling={togglingId === event.id}
                onToggle={() => void handleToggleStatus(event)}
                onDelete={() => void handleDelete(event.id, event.title)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
