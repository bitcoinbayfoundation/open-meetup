'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { z } from 'zod'
import { SITE_TIMEZONE } from '@/lib/datetime'
import { readApiError, readJson } from '@/lib/json'
import { hasText } from '@/lib/text'

/** A Meetup event as `/api/admin/meetup/events` lists it. Loose: it is posted back whole to import. */
const MeetupEvent = z.looseObject({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  dateTime: z.string(),
  endTime: z.string().nullable(),
  eventUrl: z.string(),
  going: z.number(),
  rsvpNames: z.array(z.string()),
  venue: z
    .object({
      name: z.string().nullable(),
      address: z.string().nullable(),
      city: z.string().nullable(),
      state: z.string().nullable(),
    })
    .nullable(),
  image: z.object({ baseUrl: z.string() }).nullable(),
  already_imported: z.boolean(),
})
type MeetupEvent = z.infer<typeof MeetupEvent>

const MeetupData = z.object({ upcoming: z.array(MeetupEvent), past: z.array(MeetupEvent) })
type MeetupData = z.infer<typeof MeetupData>

const GroupData = z
  .object({
    name: z.string(),
    urlname: z.string(),
    link: z.string(),
    memberships: z.object({ totalCount: z.number() }),
    events: z.object({ totalCount: z.number() }),
  })
  .nullable()
type GroupData = z.infer<typeof GroupData>

const ImportResponse = z.object({ imported: z.number() })
const SyncResponse = z.object({ rsvps: z.number() })

interface ImportResult {
  id: string
  message: string
  type: 'success' | 'error'
}

async function fetchMeetup(): Promise<{ events: MeetupData; group: GroupData }> {
  const [eventsRes, groupRes] = await Promise.all([
    fetch('/api/admin/meetup/events'),
    fetch('/api/admin/meetup'),
  ])
  if (!eventsRes.ok) throw new Error(await readApiError(eventsRes, 'Failed to fetch events'))
  if (!groupRes.ok) throw new Error(await readApiError(groupRes, 'Failed to fetch group info'))
  const [events, group] = await Promise.all([
    readJson(eventsRes, MeetupData),
    readJson(groupRes, GroupData),
  ])
  return { events, group }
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

/** `data` with the event marked as imported. */
function markImported(data: MeetupData, id: string): MeetupData {
  const update = (list: MeetupEvent[]) =>
    list.map((e) => (e.id === id ? { ...e, already_imported: true } : e))
  return { upcoming: update(data.upcoming), past: update(data.past) }
}

interface MeetupSetters {
  setData: (data: MeetupData) => void
  setGroup: (group: GroupData) => void
  setError: (message: string) => void
  setLoading: (loading: boolean) => void
}

/** Fetches the group and its events into the state behind `set`. */
function loadMeetup(set: MeetupSetters) {
  return fetchMeetup()
    .then((meetup) => {
      set.setData(meetup.events)
      set.setGroup(meetup.group)
    })
    .catch((err: unknown) => set.setError(err instanceof Error ? err.message : 'Unknown error'))
    .finally(() => set.setLoading(false))
}

/** The group and its events, loaded on mount and on `refresh`. */
function useMeetupData() {
  const [data, setData] = useState<MeetupData | null>(null)
  const [group, setGroup] = useState<GroupData>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const setters = { setData, setGroup, setError, setLoading }

  function refresh() {
    setLoading(true)
    setError(null)
    void loadMeetup(setters)
  }

  useEffect(() => {
    void loadMeetup({ setData, setGroup, setError, setLoading })
  }, [])

  return { data, setData, group, error, loading, refresh }
}

/** Importing an event into ours, and syncing an imported one back from Meetup. */
function useEventActions(
  setData: (update: (prev: MeetupData | null) => MeetupData | null) => void,
) {
  const [importingId, setImportingId] = useState<string | null>(null)
  const [syncingId, setSyncingId] = useState<string | null>(null)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)

  async function handleImport(event: MeetupEvent) {
    setImportingId(event.id)
    setImportResult(null)

    try {
      const res = await fetch('/api/admin/meetup/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Import failed'))
      const json = await readJson(res, ImportResponse)

      if (json.imported === 0) {
        setImportResult({
          id: event.id,
          message: 'already imported',
          type: 'error',
        })
      } else {
        setImportResult({
          id: event.id,
          message: `added as draft with ${event.rsvpNames.length} rsvps`,
          type: 'success',
        })
        setData((prev) => (prev ? markImported(prev, event.id) : prev))
      }
    } catch (err) {
      setImportResult({
        id: event.id,
        message: err instanceof Error ? err.message : 'Import failed',
        type: 'error',
      })
    } finally {
      setImportingId(null)
    }
  }

  async function handleSync(event: MeetupEvent) {
    setSyncingId(event.id)
    setImportResult(null)

    try {
      const res = await fetch('/api/admin/meetup/events', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetupUrl: event.eventUrl }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Sync failed'))
      const json = await readJson(res, SyncResponse)

      setImportResult({
        id: event.id,
        message: `synced — ${json.rsvps} rsvps`,
        type: 'success',
      })
    } catch (err) {
      setImportResult({
        id: event.id,
        message: err instanceof Error ? err.message : 'Sync failed',
        type: 'error',
      })
    } finally {
      setSyncingId(null)
    }
  }

  return { importingId, syncingId, importResult, handleImport, handleSync }
}

type EventActions = ReturnType<typeof useEventActions> & {
  previewId: string | null
  onTogglePreview: (id: string) => void
}

export default function MeetupDebug({ groupSlug }: { groupSlug: string }) {
  const { data, setData, group, error, loading, refresh } = useMeetupData()
  const actions = useEventActions(setData)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const eventActions: EventActions = {
    ...actions,
    previewId,
    onTogglePreview: (id) => setPreviewId((prev) => (prev === id ? null : id)),
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">sync meetup.com/{groupSlug}</span>
        </div>

        <div className="mb-4 flex items-start justify-between">
          <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            meetup<span className="glow text-t-accent">.</span>
          </h1>
          <button
            onClick={refresh}
            disabled={loading}
            className="cursor-pointer border border-t-surface/30 px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface/70 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent disabled:opacity-50"
          >
            {loading ? 'loading...' : 'refresh'}
          </button>
        </div>

        {/* Sync description */}
        <p className="mb-8 max-w-2xl font-mono text-[0.7rem] leading-relaxed text-t-surface/50">
          bidirectional sync with meetup.com. import events from meetup into our events table with
          rsvps, or create events locally and post them to meetup.
        </p>

        {hasText(error) && (
          <div className="mb-6 border border-red-500/30 bg-red-500/10 p-4">
            <p className="font-mono text-[0.75rem] text-red-400">error: {error}</p>
          </div>
        )}

        {loading && !data && (
          <div className="flex items-center justify-center border border-t-surface/20 p-12">
            <p className="animate-pulse font-mono text-[0.75rem] text-t-surface/55">
              fetching meetup data...
            </p>
          </div>
        )}

        {group && <GroupInfo group={group} />}

        {data && (
          <>
            <EventSection
              title="upcoming"
              titleClass="text-t-accent"
              events={data.upcoming}
              emptyMessage="no upcoming events on meetup"
              actions={eventActions}
              className="mb-12"
            />
            <EventSection
              title="past"
              titleClass="text-t-surface/50"
              events={data.past}
              emptyMessage="no past events found"
              actions={eventActions}
            />
          </>
        )}
      </div>
    </main>
  )
}

function GroupInfo({ group }: { group: NonNullable<GroupData> }) {
  return (
    <div className="mb-8 border border-t-surface/20 p-6">
      <h2 className="mb-4 font-mono text-[0.8rem] font-bold tracking-wider text-t-accent uppercase">
        group
      </h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Field label="name" value={group.name} />
        <Field label="urlname" value={group.urlname} />
        <Field label="members" value={String(group.memberships.totalCount)} />
        <Field label="total events" value={String(group.events.totalCount)} />
      </div>
      <div className="mt-3">
        <a
          href={group.link}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-[0.65rem] text-t-accent hover:underline"
        >
          {group.link}
        </a>
      </div>
    </div>
  )
}

function EventSection({
  title,
  titleClass,
  events,
  emptyMessage,
  actions,
  className,
}: {
  title: string
  /** The heading colour, as a literal class so Tailwind sees it. */
  titleClass: 'text-t-accent' | 'text-t-surface/50'
  events: MeetupEvent[]
  emptyMessage: string
  actions: EventActions
  className?: string
}) {
  return (
    <section className={className}>
      <h2
        className={`mb-4 font-mono text-[0.8rem] font-bold tracking-wider uppercase ${titleClass}`}
      >
        {title} ({events.length})
      </h2>
      {events.length === 0 ? (
        <p className="font-mono text-[0.75rem] text-t-surface/45">{emptyMessage}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} actions={actions} />
          ))}
        </div>
      )}
    </section>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="mb-1 font-mono text-[0.6rem] tracking-wider text-t-surface/45 uppercase">
        {label}
      </p>
      <p className="font-mono text-[0.75rem] text-t-surface">{value}</p>
    </div>
  )
}

/** The button that adds an event to ours, or syncs it when it is already there. */
function ImportOrSync({ event, actions }: { event: MeetupEvent; actions: EventActions }) {
  if (event.already_imported) {
    return (
      <button
        onClick={() => void actions.handleSync(event)}
        disabled={actions.syncingId === event.id}
        className="cursor-pointer border border-t-surface/25 px-3 py-1.5 font-mono text-[0.68rem] font-semibold text-t-surface/65 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent disabled:opacity-50"
      >
        {actions.syncingId === event.id ? 'syncing...' : 'sync'}
      </button>
    )
  }
  return (
    <button
      onClick={() => void actions.handleImport(event)}
      disabled={actions.importingId === event.id}
      className="cursor-pointer bg-t-accent px-3 py-1.5 font-mono text-[0.68rem] font-semibold text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50"
    >
      {actions.importingId === event.id ? 'adding...' : 'add to events'}
    </button>
  )
}

function EventSummary({ event }: { event: MeetupEvent }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <a
          href={event.eventUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="truncate font-mono font-bold text-t-surface lowercase transition-colors hover:text-t-accent"
        >
          {event.title}
        </a>
        {event.already_imported && (
          <span className="shrink-0 border border-green-500/30 px-2 py-0.5 font-mono text-[0.6rem] text-green-400/70 lowercase">
            imported
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="font-mono text-[0.65rem] text-t-surface/55">
          {formatDate(event.dateTime)} &middot; {formatTime(event.dateTime)}
          {hasText(event.endTime) && ` – ${formatTime(event.endTime)}`}
        </p>
      </div>

      {event.venue && (
        <p className="mt-1 font-mono text-[0.6rem] text-t-surface/45">
          {event.venue.name}
          {hasText(event.venue.city) ? `, ${event.venue.city}` : ''}
        </p>
      )}
    </div>
  )
}

/** Each RSVP name with a key that stays unique when a name repeats. */
function rsvpEntries(names: string[]): { key: string; name: string }[] {
  const seen = new Map<string, number>()
  return names.map((name) => {
    const count = (seen.get(name) ?? 0) + 1
    seen.set(name, count)
    return { key: `${name}#${count}`, name }
  })
}

function EventPreview({ event }: { event: MeetupEvent }) {
  return (
    <div className="border-t border-t-surface/10 bg-t-dark-alt/30 p-5">
      {event.image !== null && hasText(event.image.baseUrl) && (
        <Image
          src={event.image.baseUrl}
          alt={event.title}
          width={448}
          height={252}
          unoptimized
          className="mb-4 h-auto w-full max-w-md border border-t-surface/10"
        />
      )}

      <div className="mb-4 max-h-[300px] overflow-y-auto font-mono text-[0.7rem] whitespace-pre-wrap text-t-surface/65">
        {stripHtmlBasic(event.description)}
      </div>

      {/* RSVP list */}
      {event.rsvpNames.length > 0 && (
        <div className="border-t border-t-surface/10 pt-4">
          <h3 className="mb-2 font-mono text-[0.7rem] font-bold tracking-wider text-t-accent/80 uppercase">
            rsvps ({event.going})
          </h3>
          <div className="flex flex-wrap gap-2">
            {rsvpEntries(event.rsvpNames).map(({ key, name }) => (
              <span
                key={key}
                className="border border-t-surface/15 px-2 py-0.5 font-mono text-[0.6rem] text-t-surface/60"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function EventCard({ event, actions }: { event: MeetupEvent; actions: EventActions }) {
  const { importResult, previewId, onTogglePreview } = actions
  const result = importResult?.id === event.id ? importResult : null
  const showPreview = previewId === event.id

  return (
    <div className="border border-t-surface/15 transition-colors hover:border-t-surface/25">
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <EventSummary event={event} />

          <div className="flex shrink-0 items-center gap-3">
            {/* RSVP count */}
            <span className="font-mono text-[0.65rem] whitespace-nowrap text-t-accent/70">
              {event.going} rsvps
            </span>

            {/* Preview toggle */}
            <button
              onClick={() => onTogglePreview(event.id)}
              className="cursor-pointer border border-t-surface/25 px-3 py-1 font-mono text-[0.68rem] text-t-surface/65 lowercase transition-colors hover:border-t-surface/40 hover:text-t-surface"
            >
              {showPreview ? 'hide' : 'preview'}
            </button>

            {/* Add to events or sync */}
            <ImportOrSync event={event} actions={actions} />
          </div>
        </div>

        {/* Result feedback */}
        {result && (
          <p
            className={`mt-2 font-mono text-[0.65rem] ${
              result.type === 'success' ? 'text-green-400' : 'text-red-400'
            }`}
          >
            {result.message}
          </p>
        )}
      </div>

      {/* Preview panel */}
      {showPreview && <EventPreview event={event} />}
    </div>
  )
}

function stripHtmlBasic(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
