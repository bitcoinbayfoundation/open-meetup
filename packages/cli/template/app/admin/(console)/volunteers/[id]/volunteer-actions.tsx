'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { readApiError } from '@/lib/json'
import { VOLUNTEER_STATUSES, type VolunteerStatus } from '@/lib/portal/volunteer-form'

export default function VolunteerActions({
  id,
  status,
  notes,
}: {
  id: string
  status: VolunteerStatus
  notes: string
}) {
  const router = useRouter()
  const [draft, setDraft] = useState(notes)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function save(body: { status?: VolunteerStatus; staff_notes?: string }) {
    setBusy(true)
    setMessage('')
    const res = await fetch(`/api/admin/volunteers/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const failure = res.ok ? null : await readApiError(res, 'save failed.')
    setBusy(false)
    setMessage(failure ?? 'saved.')
    router.refresh()
  }

  return (
    <div className="my-10 flex flex-col gap-4 border border-t-surface/15 bg-t-dark-alt/40 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-2 font-mono text-[0.65rem] tracking-widest text-t-surface/55 uppercase">
          status
        </span>
        {VOLUNTEER_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy || s === status}
            onClick={() => void save({ status: s })}
            className={`cursor-pointer border px-3 py-1 font-mono text-[0.7rem] lowercase transition-colors disabled:cursor-default ${
              s === status
                ? 'border-t-accent bg-t-accent/10 text-t-accent'
                : 'border-t-surface/25 text-t-surface/65 hover:border-t-accent/50 hover:text-t-accent'
            }`}
          >
            {s}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-2">
        <span className="font-mono text-[0.65rem] tracking-widest text-t-surface/55 uppercase">
          staff notes (only admins see these)
        </span>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          maxLength={4000}
          className="resize-y border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface focus:border-t-accent focus:outline-none"
        />
      </label>
      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={busy || draft === notes}
          onClick={() => void save({ staff_notes: draft })}
          className="cursor-pointer bg-t-accent px-5 py-2 font-mono text-[0.72rem] font-semibold text-t-surface lowercase transition-all hover:bg-t-surface hover:text-t-dark disabled:opacity-50"
        >
          save notes
        </button>
        {message !== '' && (
          <span className="font-mono text-[0.7rem] text-t-surface/60">{message}</span>
        )}
      </div>
    </div>
  )
}
