'use client'

import { useState, type SubmitEvent } from 'react'
import { useRouter } from 'next/navigation'
import { readApiError } from '@/lib/json'
import type { ProofFile } from '@/lib/portal/claims'
import { REVIEW_DAYS } from '@/lib/portal/config'
import { ProofUploader } from './proof-uploader'
import s from './explorer.module.css'

function submitLabel(loading: boolean, busy: boolean): string {
  if (loading) return 'sending…'
  if (busy) return 'uploading…'
  return 'send proof'
}

export function AddProofForm({ claimId }: { claimId: string }) {
  const router = useRouter()
  const [files, setFiles] = useState<ProofFile[]>([])
  const [links, setLinks] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/claims/${encodeURIComponent(claimId)}/proof`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proof_links: links, proof_files: files, notes }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Something went wrong. Try again.'))
      setSent(true)
      setFiles([])
      setLinks('')
      setNotes('')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-5">
      {sent && (
        <p role="status" className="font-mono text-sm text-t-surface">
          Got it. Your proof is in. A Node Lead will review it within {REVIEW_DAYS} days.
        </p>
      )}

      <ProofUploader
        target={{ claim: claimId }}
        value={files}
        onChange={setFiles}
        onBusyChange={setBusy}
        disabled={loading}
      />
      <label className="flex items-center gap-3 font-mono text-[0.72rem] text-t-surface/55">
        <span className="shrink-0">or paste a link</span>
        <input
          value={links}
          onChange={(e) => setLinks(e.target.value)}
          placeholder="https://"
          className={s.field}
          aria-label="Proof link"
        />
      </label>
      <label className="flex flex-col gap-1.5 font-mono text-[0.66rem] tracking-[0.1em] text-t-surface/55 uppercase">
        note (optional)
        <textarea
          rows={2}
          maxLength={4000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={`${s.field} resize-none`}
          placeholder="anything the node lead should know"
        />
      </label>

      {error !== '' && (
        <p role="alert" className="font-mono text-sm text-t-accent-alt">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || busy}
        className="cursor-pointer self-start bg-t-accent px-6 py-3 font-mono text-[0.84rem] font-semibold text-t-dark lowercase transition hover:brightness-110 disabled:opacity-60"
      >
        {submitLabel(loading, busy)}
      </button>
    </form>
  )
}
