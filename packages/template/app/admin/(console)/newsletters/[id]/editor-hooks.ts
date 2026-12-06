'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { z } from 'zod'
import type { Newsletter, NewsletterEvent } from '@/lib/newsletters'
import { readApiError, readJson } from '@/lib/json'

/** An event line in the editor, with a key of its own so inputs keep their place as lines come and go. */
export interface EventRow {
  key: string
  event: NewsletterEvent
}

const toRows = (events: NewsletterEvent[]): EventRow[] =>
  events.map((event) => ({ key: crypto.randomUUID(), event }))

/** What the editor has typed, saved or not. */
export interface Draft {
  title: string
  body: string
  events: EventRow[]
  promoText: string
  promoButtonLabel: string
  promoButtonUrl: string
}

export type SetDraft = <K extends keyof Draft>(key: K, value: Draft[K]) => void

export function useDraft(newsletter: Newsletter, upcomingEvents: NewsletterEvent[]) {
  const [draft, setDraft] = useState<Draft>(() => ({
    title: newsletter.title,
    body: newsletter.body,
    events: toRows(newsletter.events.length > 0 ? newsletter.events : upcomingEvents),
    promoText: newsletter.promo_text ?? '',
    promoButtonLabel: newsletter.promo_button_label ?? '',
    promoButtonUrl: newsletter.promo_button_url ?? '',
  }))

  const set: SetDraft = (key, value) => setDraft((d) => ({ ...d, [key]: value }))
  const setEvents = (update: (rows: EventRow[]) => EventRow[]) =>
    setDraft((d) => ({ ...d, events: update(d.events) }))

  return {
    draft,
    set,
    addEvent: () =>
      setEvents((rows) => [...rows, ...toRows([{ date: '', name: '', details: '' }])]),
    updateEvent: (key: string, field: keyof NewsletterEvent, value: string) =>
      setEvents((rows) =>
        rows.map((r) => (r.key === key ? { ...r, event: { ...r.event, [field]: value } } : r)),
      ),
    removeEvent: (key: string) => setEvents((rows) => rows.filter((r) => r.key !== key)),
  }
}

/** What the API stores for a blank field. */
const orNull = (s: string): string | null => (s === '' ? null : s)

/** Saves the draft; the "saved" flag shows for two seconds. Does nothing once the newsletter is sent. */
export function useSave(newsletter: Newsletter, draft: Draft, setError: (message: string) => void) {
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function save() {
    if (newsletter.status === 'sent') return
    setSaving(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/newsletters/${newsletter.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title,
          body: draft.body,
          events: draft.events.map((r) => r.event),
          promo_text: orNull(draft.promoText),
          promo_button_label: orNull(draft.promoButtonLabel),
          promo_button_url: orNull(draft.promoButtonUrl),
        }),
      })
      if (!res.ok) throw new Error('Failed to save')
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      setError('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  return { saving, saved, save }
}

const Segments = z.object({ segments: z.array(z.object({ id: z.string(), name: z.string() })) })
const Broadcast = z.object({ broadcastId: z.string() })

/** The send flow: pick a segment in the confirmation box, then send to it. */
export function useSend(newsletterId: string, setError: (message: string) => void) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendResult, setSendResult] = useState<{ broadcastId: string } | null>(null)
  const [segments, setSegments] = useState<{ id: string; name: string }[]>([])
  const [selectedSegment, setSelectedSegment] = useState('')

  async function loadSegments() {
    try {
      const res = await fetch('/api/admin/newsletters/segments')
      if (!res.ok) return
      setSegments((await readJson(res, Segments)).segments)
    } catch {
      /* ignore */
    }
  }

  function open() {
    setConfirming(true)
    if (segments.length === 0) void loadSegments()
  }

  function cancel() {
    setConfirming(false)
    setSelectedSegment('')
  }

  async function send() {
    if (selectedSegment === '') {
      setError('Select a segment to send to')
      return
    }
    setSending(true)
    setError('')
    setSendResult(null)
    try {
      const res = await fetch(`/api/admin/newsletters/${newsletterId}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ segmentId: selectedSegment }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Failed to send'))
      setSendResult(await readJson(res, Broadcast))
      setConfirming(false)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send')
    } finally {
      setSending(false)
    }
  }

  return {
    confirming,
    sending,
    sendResult,
    segments,
    selectedSegment,
    selectSegment: setSelectedSegment,
    open,
    cancel,
    send,
  }
}
