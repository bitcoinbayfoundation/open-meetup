'use client'

import { useState, useEffect, type ReactNode } from 'react'
import { z } from 'zod'
import config from '@/site.config'

export interface PublishOptions {
  status: 'draft' | 'published'
  broadcast: boolean
  broadcastSegmentId: string
  postToMeetup: boolean
  featured: boolean
}

interface Props {
  open: boolean
  onClose: () => void
  onConfirm: (options: PublishOptions) => void
  saving: boolean
  /** "post" or "event" */
  type: 'post' | 'event'
  /** Whether this is an edit of an existing item */
  isEdit: boolean
  /** For events: hide "post to meetup" if already on meetup */
  alreadyOnMeetup?: boolean
  /** Initial values */
  defaults?: Partial<PublishOptions>
}

interface Segment {
  id: string
  name: string
}

const SegmentsResponse = z
  .object({
    segments: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
    error: z.string().optional(),
  })
  .nullable()

async function loadSegments(signal: AbortSignal): Promise<Segment[]> {
  const response = await fetch('/api/admin/newsletters/segments', { signal })
  const parsed = SegmentsResponse.safeParse(await response.json().catch(() => null))
  const data = parsed.success ? parsed.data : null

  if (!response.ok) {
    throw new Error(data?.error ?? 'Failed to load newsletter segments.')
  }
  return data?.segments ?? []
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

/** The newsletter segments, fetched once `enabled` turns on (and again after a failure is cleared). */
function useSegments(enabled: boolean) {
  const [segments, setSegments] = useState<Segment[] | null>(null)
  const [segmentError, setSegmentError] = useState('')

  useEffect(() => {
    if (!enabled || segments !== null || segmentError !== '') return

    const controller = new AbortController()
    void loadSegments(controller.signal)
      .then(setSegments)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setSegmentError(errorMessage(error, 'Failed to load newsletter segments.'))
      })

    return () => controller.abort()
  }, [enabled, segmentError, segments])

  return { segments, segmentError, clearSegmentError: () => setSegmentError('') }
}

export default function PublishModal({ open, ...props }: Props) {
  if (!open) return null

  return <PublishModalContent {...props} />
}

function Divider() {
  return <div className="border-t border-t-surface/10" />
}

function Switch({
  checked,
  onToggle,
  onClass,
}: {
  checked: boolean
  onToggle: () => void
  /** Track colour when on, as a literal class so Tailwind sees it. */
  onClass: 'bg-t-accent' | 'bg-t-warm'
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 items-center transition-colors ${
        checked ? onClass : 'bg-t-surface/15'
      }`}
    >
      <span
        className={`inline-block size-4 transform bg-t-surface transition-transform ${
          checked ? 'translate-x-[22px]' : 'translate-x-[4px]'
        }`}
      />
    </button>
  )
}

function OptionText({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="font-mono text-sm text-t-surface">{title}</p>
      <p className="font-mono text-[0.65rem] text-t-surface/40">{children}</p>
    </div>
  )
}

/** A titled on/off option followed by a divider. */
function SwitchOption({
  title,
  description,
  checked,
  onToggle,
  onClass,
}: {
  title: string
  description: string
  checked: boolean
  onToggle: () => void
  onClass: 'bg-t-accent' | 'bg-t-warm'
}) {
  return (
    <>
      <div className="flex items-center justify-between">
        <OptionText title={title}>{description}</OptionText>
        <Switch checked={checked} onToggle={onToggle} onClass={onClass} />
      </div>
      <Divider />
    </>
  )
}

function StatusChoice({
  value,
  current,
  onSelect,
}: {
  value: PublishOptions['status']
  current: PublishOptions['status']
  onSelect: (status: PublishOptions['status']) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      className={`border px-3 py-1.5 font-mono text-[0.68rem] transition-colors ${
        current === value
          ? 'border-t-accent bg-t-accent/10 text-t-accent'
          : 'border-t-surface/15 text-t-surface/40 hover:border-t-surface/30'
      }`}
    >
      {value === 'draft' ? 'draft' : 'published'}
    </button>
  )
}

function SegmentPicker({
  segments,
  segmentError,
  onRetry,
  selectedId,
  onSelect,
}: {
  segments: Segment[] | null
  segmentError: string
  onRetry: () => void
  selectedId: string
  onSelect: (id: string) => void
}) {
  if (segments === null && segmentError === '') {
    return <p className="font-mono text-xs text-t-surface/40">loading segments...</p>
  }
  if (segmentError !== '') {
    return (
      <div className="flex items-center gap-3">
        <p className="font-mono text-xs text-t-accent-alt">{segmentError}</p>
        <button
          type="button"
          onClick={onRetry}
          className="font-mono text-xs text-t-accent transition-colors hover:text-t-surface"
        >
          retry
        </button>
      </div>
    )
  }
  if (segments !== null && segments.length === 0) {
    return <p className="font-mono text-xs text-t-surface/40">no newsletter segments available.</p>
  }
  return (
    <div className="grid gap-2">
      {segments?.map((seg) => (
        <button
          key={seg.id}
          type="button"
          onClick={() => onSelect(seg.id)}
          className={`border px-3 py-2 text-left font-mono text-xs transition-colors ${
            selectedId === seg.id
              ? 'border-t-accent bg-t-accent/15 text-t-surface'
              : 'border-t-surface/15 text-t-surface/50 hover:border-t-surface/30'
          }`}
        >
          {seg.name}
        </button>
      ))}
    </div>
  )
}

const CONFIRM_LABELS = {
  published: { edit: 'update & publish', create: 'publish' },
  draft: { edit: 'save draft', create: 'save as draft' },
} as const

function initialOptions(defaults: Props['defaults']): PublishOptions {
  return {
    status: defaults?.status ?? 'draft',
    broadcast: defaults?.broadcast ?? false,
    broadcastSegmentId: defaults?.broadcastSegmentId ?? '',
    postToMeetup: defaults?.postToMeetup ?? false,
    featured: defaults?.featured ?? false,
  }
}

function ModalHeader({ type, isEdit }: Pick<Props, 'type' | 'isEdit'>) {
  return (
    <div className="mb-6">
      <div className="mb-2 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span> publish --{type}
      </div>
      <h2 className="font-mono text-xl font-bold text-t-surface">
        {isEdit ? 'Update' : 'Save'} {type}
        <span className="text-t-accent">.</span>
      </h2>
    </div>
  )
}

function BroadcastOption({
  options,
  onChange,
}: {
  options: PublishOptions
  onChange: (patch: Partial<PublishOptions>) => void
}) {
  const { segments, segmentError, clearSegmentError } = useSegments(options.broadcast)

  return (
    <div>
      <div className="flex items-center justify-between">
        <OptionText title="Broadcast">Send an email announcement to subscribers</OptionText>
        <Switch
          checked={options.broadcast}
          onToggle={() => onChange({ broadcast: !options.broadcast })}
          onClass="bg-t-accent"
        />
      </div>

      {options.broadcast && (
        <div className="mt-3 ml-1">
          <SegmentPicker
            segments={segments}
            segmentError={segmentError}
            onRetry={clearSegmentError}
            selectedId={options.broadcastSegmentId}
            onSelect={(id) => onChange({ broadcastSegmentId: id })}
          />
        </div>
      )}
    </div>
  )
}

function ModalActions({
  options,
  saving,
  isEdit,
  onConfirm,
  onClose,
}: Pick<Props, 'saving' | 'isEdit' | 'onConfirm' | 'onClose'> & { options: PublishOptions }) {
  return (
    <div className="mt-8 flex gap-3">
      <button
        type="button"
        onClick={() => onConfirm(options)}
        disabled={saving || (options.broadcast && options.broadcastSegmentId === '')}
        className="flex-1 bg-t-accent py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all hover:bg-t-surface hover:text-t-dark disabled:pointer-events-none disabled:opacity-40"
      >
        {saving ? 'saving...' : CONFIRM_LABELS[options.status][isEdit ? 'edit' : 'create']}
      </button>
      <button
        type="button"
        onClick={onClose}
        disabled={saving}
        className="bg-t-surface/10 px-6 py-3 font-mono text-[0.78rem] text-t-surface lowercase transition-all hover:bg-t-surface/20 disabled:opacity-40"
      >
        cancel
      </button>
    </div>
  )
}

function PublishModalContent({
  onClose,
  onConfirm,
  saving,
  type,
  isEdit,
  alreadyOnMeetup = false,
  defaults,
}: Omit<Props, 'open'>) {
  const [options, setOptions] = useState(() => initialOptions(defaults))
  const change = (patch: Partial<PublishOptions>) => setOptions((o) => ({ ...o, ...patch }))

  const showMeetup = type === 'event' && config.meetup !== undefined && !alreadyOnMeetup
  const showFeatured = type === 'post'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={saving ? undefined : onClose}
      />

      {/* Modal */}
      <div className="relative mx-4 w-full max-w-[480px] border border-t-surface/20 bg-t-dark p-6">
        <ModalHeader type={type} isEdit={isEdit} />

        {/* Options */}
        <div className="space-y-5">
          {/* Status */}
          <div className="flex items-center justify-between">
            <OptionText title="Status">
              {options.status === 'published'
                ? 'Visible to everyone on the site'
                : 'Only visible to admins'}
            </OptionText>
            <div className="flex items-center gap-2">
              <StatusChoice
                value="draft"
                current={options.status}
                onSelect={(status) => change({ status })}
              />
              <StatusChoice
                value="published"
                current={options.status}
                onSelect={(status) => change({ status })}
              />
            </div>
          </div>

          <Divider />

          {showFeatured && (
            <SwitchOption
              title="Featured"
              description="Pin to the top of the blog"
              checked={options.featured}
              onToggle={() => change({ featured: !options.featured })}
              onClass="bg-t-warm"
            />
          )}

          {showMeetup && (
            <SwitchOption
              title="Post to Meetup"
              description="Create this event on meetup.com"
              checked={options.postToMeetup}
              onToggle={() => change({ postToMeetup: !options.postToMeetup })}
              onClass="bg-t-accent"
            />
          )}

          <BroadcastOption options={options} onChange={change} />
        </div>

        <ModalActions
          options={options}
          saving={saving}
          isEdit={isEdit}
          onConfirm={onConfirm}
          onClose={onClose}
        />
      </div>
    </div>
  )
}
