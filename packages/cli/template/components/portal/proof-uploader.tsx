'use client'

import { useEffect, useRef, useState } from 'react'
import { upload } from '@vercel/blob/client'
import { PROOF_ACCEPT, PROOF_MAX_BYTES, PROOF_MAX_FILES } from '@/lib/portal/proof'
import type { ProofFile } from '@/lib/portal/claims'
import { hasText } from '@/lib/text'
import s from './explorer.module.css'

const HEIC_TYPES = new Set(['image/heic', 'image/heif'])

/** Blob rejects HEIC content types: re-wrap as octet-stream, keep the name. */
function prepareBlobFile(file: File): File {
  if (HEIC_TYPES.has(file.type) || /\.hei[cf]$/i.test(file.name)) {
    return new File([file], file.name, { type: 'application/octet-stream' })
  }
  return file
}

function safeName(name: string): string {
  const safe = name
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+/, '')
    .slice(-80)
  return safe === '' ? 'proof' : safe
}

interface Pending {
  key: string
  name: string
  preview: string | null
  progress: number
  error?: string
}

/** A browser preview for images it can show; HEIC and PDFs show their name. */
const previewOf = (file: File) =>
  file.type.startsWith('image/') && !HEIC_TYPES.has(file.type) ? URL.createObjectURL(file) : null

/** An upload still running (not failed): it holds a slot and keeps the form busy. */
const isRunning = (p: Pending) => !hasText(p.error)

/** One thumbnail: an uploaded file, or one on its way. */
interface Tile {
  key: string
  name: string
  preview: string | null
  progress: number
  error?: string
  done: boolean
}

/**
 * Uploads straight to Blob, one file at a time per call, and keeps what's on
 * its way (`pending`) and the browser previews of what has landed.
 */
function useProofUploads(
  target: { bounty: string } | { claim: string },
  value: ProofFile[],
  onChange: (files: ProofFile[]) => void,
) {
  const valueRef = useRef(value)
  useEffect(() => {
    valueRef.current = value
  }, [value])
  const [pending, setPending] = useState<Pending[]>([])
  const [previews, setPreviews] = useState<Record<string, string>>({})

  async function uploadOne(file: File) {
    const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    const preview = previewOf(file)
    if (file.size > PROOF_MAX_BYTES) {
      setPending((p) => [...p, { key, name: file.name, preview, progress: 0, error: 'Over 25 MB' }])
      return
    }
    setPending((p) => [...p, { key, name: file.name, preview, progress: 0 }])
    try {
      const blob = await upload(`bounty-proofs/${safeName(file.name)}`, prepareBlobFile(file), {
        access: 'public',
        handleUploadUrl: '/api/bounties/proof-upload',
        clientPayload: JSON.stringify(target),
        onUploadProgress: ({ percentage }) =>
          setPending((p) =>
            p.map((x) => (x.key === key ? { ...x, progress: Math.round(percentage) } : x)),
          ),
      })
      const next = [...valueRef.current, { url: blob.url, name: file.name, type: file.type }]
      valueRef.current = next
      onChange(next)
      if (hasText(preview)) setPreviews((m) => ({ ...m, [blob.url]: preview }))
      setPending((p) => p.filter((x) => x.key !== key))
    } catch {
      setPending((p) => p.map((x) => (x.key === key ? { ...x, error: "Didn't upload" } : x)))
    }
  }

  const tiles: Tile[] = [
    ...value.map((f) => ({
      key: f.url,
      name: f.name,
      preview: previews[f.url] ?? (f.type.startsWith('image/') ? f.url : null),
      progress: 100,
      error: undefined,
      done: true,
    })),
    ...pending.map((p) => ({
      key: p.key,
      name: p.name,
      preview: p.preview,
      progress: p.progress,
      error: p.error,
      done: false,
    })),
  ]

  return { pending, setPending, uploadOne, tiles }
}

function ProofTile({ t, onRemove }: { t: Tile; onRemove: () => void }) {
  return (
    <li className={s.thumb} title={t.name}>
      {hasText(t.preview) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.preview} alt={t.name} className="size-full object-cover" />
      ) : (
        <span className="flex h-full items-center justify-center p-1 font-mono text-[0.6rem] break-all text-t-surface/70">
          {t.name}
        </span>
      )}
      {!t.done && !hasText(t.error) && (
        <span className="absolute inset-x-0 bottom-0 h-1 bg-t-dark/60">
          <span
            className="block h-1 bg-t-accent transition-all"
            style={{ width: `${t.progress}%` }}
          />
        </span>
      )}
      {hasText(t.error) && (
        <span className="absolute inset-0 flex items-center justify-center bg-t-dark/80 font-mono text-[0.6rem] text-t-accent-alt">
          {t.error}
        </span>
      )}
      <button
        type="button"
        onClick={onRemove}
        className="absolute top-1 right-1 size-5 cursor-pointer bg-t-dark/85 font-mono text-xs text-t-surface hover:text-t-accent-alt"
        aria-label={`Remove ${t.name}`}
      >
        ×
      </button>
    </li>
  )
}

/**
 * Proof is nearly always a photo: a dashed drop zone that takes a drag, a
 * tap (camera on phones), or a pick, and shows each photo as it uploads.
 */
export function ProofUploader({
  target,
  value,
  onChange,
  disabled,
  onBusyChange,
  hint,
}: {
  /** What the files are proof for: an open bounty's claim form, or an open claim. */
  target: { bounty: string } | { claim: string }
  value: ProofFile[]
  onChange: (files: ProofFile[]) => void
  disabled?: boolean
  /** Fires with true while an upload is running so the form can hold its submit button. */
  onBusyChange?: (busy: boolean) => void
  /** What the bounty wants a photo of. */
  hint?: string
}) {
  const { pending, setPending, uploadOne, tiles } = useProofUploads(target, value, onChange)
  const [over, setOver] = useState(false)

  const busy = pending.some(isRunning)
  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

  const slots = PROOF_MAX_FILES - value.length - pending.filter(isRunning).length
  const full = disabled === true || slots <= 0

  function take(files: FileList | null) {
    if (!files || full) return
    for (const f of Array.from(files).slice(0, Math.max(slots, 0))) void uploadOne(f)
  }

  return (
    <div
      className={`${s.drop} ${over ? s.dropOver : ''} ${full ? 'opacity-60' : ''}`}
      onDragEnter={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        take(e.dataTransfer.files)
      }}
    >
      <input
        type="file"
        multiple
        accept={PROOF_ACCEPT}
        disabled={full}
        onChange={(e) => {
          take(e.target.files)
          e.target.value = ''
        }}
        className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
        aria-label="Add proof photos"
      />
      <div className={s.dropIcon} aria-hidden="true">
        ↑
      </div>
      <p className="font-mono text-[0.95rem] font-semibold text-t-surface">
        drop photos here, or tap to take one
      </p>
      <p className="mt-1 font-mono text-xs leading-relaxed text-t-surface/55">
        {hasText(hint) ? `${hint} ` : ''}Up to {PROOF_MAX_FILES} photos, 25 MB each.
      </p>

      {tiles.length > 0 && (
        <ul
          className="relative z-10 mt-4 flex flex-wrap justify-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {tiles.map((t) => (
            <ProofTile
              key={t.key}
              t={t}
              onRemove={() =>
                t.done
                  ? onChange(value.filter((x) => x.url !== t.key))
                  : setPending((p) => p.filter((x) => x.key !== t.key))
              }
            />
          ))}
        </ul>
      )}
    </div>
  )
}
