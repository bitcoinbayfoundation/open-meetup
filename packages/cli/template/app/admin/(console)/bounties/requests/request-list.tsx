'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { readApiError } from '@/lib/json'
import { ErrorBox, StatusPill } from '../ui'

interface Item {
  id: string
  topic: string
  location: string | null
  email: string | null
  status: 'new' | 'scheduled' | 'dismissed'
  date: string
}

const STATUSES = ['new', 'scheduled', 'dismissed'] as const

const PILL_STATUS = { new: 'in_review', scheduled: 'paid', dismissed: 'closed' } as const

export default function RequestList({ requests }: { requests: Item[] }) {
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function setStatus(id: string, status: string) {
    setBusyId(id)
    setError('')
    const res = await fetch(`/api/admin/meetup-requests/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (!res.ok) {
      setError(await readApiError(res, 'Request failed.'))
    }
    setBusyId(null)
    router.refresh()
  }

  if (requests.length === 0) {
    return <p className="font-mono text-[0.7rem] text-t-surface/45">no requests yet.</p>
  }

  return (
    <>
      {error !== '' && <ErrorBox>{error}</ErrorBox>}
      <div className="flex flex-col gap-3">
        {requests.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-center gap-4 border border-t-surface/20 p-4"
          >
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex flex-wrap items-center gap-3">
                <h3 className="font-mono font-bold text-t-surface">{r.topic}</h3>
                <StatusPill status={PILL_STATUS[r.status]} label={r.status} />
              </div>
              <p className="font-mono text-[0.65rem] break-all text-t-surface/55">
                {[r.date, r.location, r.email].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {STATUSES.filter((s) => s !== r.status).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => void setStatus(r.id, s)}
                  className="cursor-pointer border border-t-surface/25 px-3 py-1.5 font-mono text-[0.68rem] text-t-surface/65 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
