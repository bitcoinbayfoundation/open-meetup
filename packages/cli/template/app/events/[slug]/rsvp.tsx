'use client'

import { useState, type SubmitEvent } from 'react'
import { z } from 'zod'
import type { Rsvp } from '@/lib/events'
import { gaEvent } from '@/lib/gtag'
import { readApiError, readJson } from '@/lib/json'

const RsvpResponse = z.object({
  id: z.string(),
  event_id: z.string(),
  name: z.string(),
  created_at: z.string(),
}) satisfies z.ZodType<Rsvp>

interface Props {
  eventId: string
  initialRsvps: Rsvp[]
}

export default function EventRsvp({ eventId, initialRsvps }: Props) {
  const [rsvps, setRsvps] = useState<Rsvp[]>(initialRsvps)
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault()
    if (name.trim() === '') return

    setSubmitting(true)
    setError('')

    try {
      const res = await fetch(`/api/events/${eventId}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      })

      if (!res.ok) throw new Error(await readApiError(res, 'Failed to RSVP'))

      const rsvp = await readJson(res, RsvpResponse)
      setRsvps((prev) => [...prev, rsvp])
      setName('')
      setSubmitted(true)
      gaEvent('event_rsvp', { event_id: eventId })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="border border-t-surface/10 p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-mono text-sm font-bold text-t-surface lowercase">attending</h3>
        <span className="font-mono text-[0.65rem] text-t-accent">{rsvps.length} going</span>
      </div>

      {/* RSVP form */}
      {!submitted ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mb-4 flex flex-col gap-2 sm:flex-row"
        >
          <label htmlFor={`rsvp-name-${eventId}`} className="sr-only">
            Your name
          </label>
          <input
            id={`rsvp-name-${eventId}`}
            type="text"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError('')
            }}
            aria-invalid={error !== ''}
            aria-describedby={error !== '' ? `rsvp-error-${eventId}` : undefined}
            placeholder="your name"
            className="w-full min-w-0 border border-t-surface/15 bg-t-surface/5 px-3 py-2 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none sm:flex-1"
          />
          <button
            type="submit"
            disabled={submitting || name.trim() === ''}
            className="w-full shrink-0 bg-t-accent px-5 py-2 font-mono text-[0.72rem] font-semibold tracking-[0.04em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50 sm:w-auto"
          >
            {submitting ? '...' : "i'm going"}
          </button>
        </form>
      ) : (
        <div role="status" className="mb-4 border border-green-500/20 bg-green-500/5 p-3">
          <p className="font-mono text-[0.72rem] text-green-400">
            you&apos;re on the list. see you there.
          </p>
        </div>
      )}

      {error !== '' && (
        <p
          id={`rsvp-error-${eventId}`}
          role="alert"
          className="mb-3 font-mono text-[0.65rem] text-t-accent-alt"
        >
          {error}
        </p>
      )}

      {/* Attendee list */}
      {rsvps.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {rsvps.map((rsvp) => (
            <span
              key={rsvp.id}
              className="border border-t-surface/15 px-2 py-1 font-mono text-[0.6rem] text-t-surface/70"
            >
              {rsvp.name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
