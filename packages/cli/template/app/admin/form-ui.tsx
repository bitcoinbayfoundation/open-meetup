import { useState, type ChangeEvent, type DragEvent, type ReactNode } from 'react'
import Image from 'next/image'
import { uploadAndOptimize } from '@/lib/compress-image'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'

/** The pieces the admin sign-in, 2FA, reset and editor pages share. */

export const AUTH_INPUT_CLASS =
  'border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none'

export const AUTH_CODE_INPUT_CLASS =
  'border border-t-surface/15 bg-t-surface/5 px-4 py-3 text-center font-mono text-2xl tracking-[0.3em] text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none'

/** `$ <command>`: the terminal prompt above each page's heading. */
export function Prompt({ command }: { command: string }) {
  return (
    <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
      <span className="text-t-accent">$</span> <span className="text-t-surface/70">{command}</span>
    </div>
  )
}

/** The page heading with its orange full stop. */
export function EditorHeading({ children }: { children: ReactNode }) {
  return (
    <h1 className="mb-10 font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
      {children}
      <span className="glow text-t-accent">.</span>
    </h1>
  )
}

/** The red error box; renders nothing for an empty message. */
export function ErrorBanner({ message, children }: { message: string; children?: ReactNode }) {
  if (message === '') return null
  return (
    <div className="mb-6 border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
      <p className="font-mono text-sm text-t-accent-alt">{message}</p>
      {children}
    </div>
  )
}

/** The full-width orange submit button. */
export function SubmitButton({ disabled, children }: { disabled: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="bg-t-accent px-10 py-4 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50"
    >
      {children}
    </button>
  )
}

/** Comma-separated tag input to a list of tag names. */
export function parseTags(input: string): string[] {
  return input
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t !== '')
}

/** Throws the API's error message when a save came back not ok. */
export async function ensureSaved(res: Response): Promise<void> {
  if (!res.ok) throw new Error(await readApiError(res, 'Failed to save.'))
}

/** Uploads an image to blob storage; a failure is reported through `onError`. */
export function useImageUpload(onError: (message: string) => void) {
  const [uploading, setUploading] = useState(false)

  async function uploadImage(file: File): Promise<string | null> {
    setUploading(true)
    try {
      return await uploadAndOptimize(file)
    } catch {
      onError('Image upload failed.')
      return null
    } finally {
      setUploading(false)
    }
  }

  return { uploading, uploadImage }
}

/** A switch with the knob sized for the editors' small toggles. */
export function MiniSwitch({
  checked,
  onToggle,
  onClass,
  label,
}: {
  checked: boolean
  onToggle: () => void
  /** Track colour when on, as a literal class so Tailwind sees it. */
  onClass: 'bg-t-accent' | 'bg-t-warm'
  label?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-5 w-9 items-center transition-colors ${
        checked ? onClass : 'bg-t-surface/15'
      }`}
    >
      <span
        className={`inline-block size-3.5 transform bg-t-surface transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  )
}

function DropZoneLabel({
  uploading,
  dragging,
  label,
}: {
  uploading: boolean
  dragging: boolean
  label: string
}) {
  if (uploading) return <p className="font-mono text-sm text-t-accent">uploading...</p>
  if (dragging) return <p className="font-mono text-sm text-t-accent">drop image here</p>
  return (
    <>
      <p className="mb-1 font-mono text-sm text-t-surface/70">{label}</p>
      <p className="font-mono text-[0.6rem] text-t-surface/40">supports jpg, png, webp</p>
    </>
  )
}

/** An image field: its preview with a remove button, or a drop zone that uploads. */
export function ImageDropZone({
  value,
  onChange,
  upload,
  uploading,
  previewAlt,
  dropLabel,
}: {
  value: string
  onChange: (url: string) => void
  upload: (file: File) => Promise<string | null>
  uploading: boolean
  previewAlt: string
  dropLabel: string
}) {
  const [dragging, setDragging] = useState(false)

  async function uploadFile(file: File) {
    const url = await upload(file)
    if (hasText(url)) onChange(url)
  }

  async function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    await uploadFile(file)
  }

  async function handleDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files.item(0)
    if (file === null || !file.type.startsWith('image/')) return
    await uploadFile(file)
  }

  if (hasText(value)) {
    return (
      <div className="mb-4 flex items-center gap-4 border border-t-surface/10 p-4">
        <Image
          src={value}
          alt={previewAlt}
          width={80}
          height={80}
          unoptimized
          className="size-20 object-cover"
        />
        <div className="min-w-0 flex-1">
          <span className="block max-w-[300px] truncate font-mono text-[0.6rem] text-t-surface/40">
            {value}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onChange('')}
          className="shrink-0 font-mono text-[0.6rem] text-t-accent-alt/60 transition-colors hover:text-t-accent-alt"
        >
          remove
        </button>
      </div>
    )
  }

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        setDragging(false)
      }}
      onDrop={(e) => void handleDrop(e)}
      className={`mb-4 flex h-32 cursor-pointer flex-col items-center justify-center border border-dashed transition-colors ${
        dragging
          ? 'border-t-accent/50 bg-t-accent/5'
          : 'border-t-surface/20 hover:border-t-accent/30'
      }`}
    >
      <input
        type="file"
        accept="image/*,.heic,.heif"
        onChange={(e) => void handleChange(e)}
        className="hidden"
      />
      <DropZoneLabel uploading={uploading} dragging={dragging} label={dropLabel} />
    </label>
  )
}
