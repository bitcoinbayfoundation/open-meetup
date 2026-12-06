'use client'

import { useState, type SubmitEvent } from 'react'
import { useRouter } from 'next/navigation'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'
import s from './explorer.module.css'

export const PAYOUT_HINT =
  'a Lightning address (you@wallet.com), an NWC connection that can only receive, or a BOLT12 offer (lno1…)'

/** On the claim page: set or replace where the sats go. */
export function DestinationForm({
  claimId,
  rev,
  label,
}: {
  claimId: string
  rev: number
  label: string | null
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(!hasText(label))
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`/api/claims/${encodeURIComponent(claimId)}/destination`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payout: value, rev }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Something went wrong. Try again.'))
      setValue('')
      setEditing(false)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 font-mono text-[0.82rem]">
      {hasText(label) ? (
        <p className="break-all text-t-surface">
          {label}{' '}
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="ml-2 cursor-pointer text-[0.72rem] text-t-highlight hover:text-t-surface"
            >
              change
            </button>
          )}
        </p>
      ) : (
        <p className="text-t-surface/70">
          Not set yet. A Node Lead can&apos;t pay this claim until it is.
        </p>
      )}
      {editing && (
        <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-2">
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="you@wallet.com, nostr+walletconnect://…, or lno1…"
            className={s.field}
            spellCheck={false}
            autoComplete="off"
            aria-label="Where your sats go"
          />
          <p className="text-[0.7rem] text-t-surface/50">
            Paste {PAYOUT_HINT}. We check it now and pay it when your claim is approved.
          </p>
          <button
            type="submit"
            disabled={busy || value.trim() === ''}
            className="cursor-pointer self-start bg-t-accent px-5 py-2.5 text-[0.8rem] font-semibold text-t-dark lowercase disabled:opacity-60"
          >
            {busy ? 'checking…' : 'save'}
          </button>
        </form>
      )}
      {error !== '' && (
        <p role="alert" className="text-t-accent-alt">
          {error}
        </p>
      )}
    </div>
  )
}
