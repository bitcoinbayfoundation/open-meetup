'use client'

import type { NewsletterEvent } from '@/lib/newsletters'
import { hasText } from '@/lib/text'
import type { Draft, EventRow, SetDraft, useSend } from './editor-hooks'

export type Tab = 'edit' | 'preview'
export const TABS: readonly Tab[] = ['edit', 'preview']

const labelClass = 'mb-2 block font-mono text-[0.65rem] tracking-wider text-t-surface/50 uppercase'

function saveLabel(saving: boolean, saved: boolean): string {
  if (saving) return 'saving...'
  return saved ? 'saved' : 'save'
}

export function EditorHeader({
  title,
  slug,
  status,
  saving,
  saved,
  onSave,
  onSend,
}: {
  title: string
  slug: string
  status: 'draft' | 'sent'
  saving: boolean
  saved: boolean
  onSave: () => void
  onSend: () => void
}) {
  const isSent = status === 'sent'
  return (
    <div className="mb-8 flex items-center justify-between">
      <div>
        <div className="mb-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span> edit newsletters/
          {slug}
        </div>
        <div className="flex items-center gap-3">
          <h1 className="font-mono text-2xl font-bold text-t-surface">
            {hasText(title) ? title : 'Untitled'}
            <span className="text-t-accent">.</span>
          </h1>
          <span
            className={`border px-2 py-0.5 font-mono text-[0.6rem] ${
              isSent
                ? 'border-green-400/30 text-green-400/80'
                : 'border-t-accent/30 text-t-accent/80'
            }`}
          >
            {status}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {!isSent && (
          <>
            <button
              onClick={onSave}
              disabled={saving}
              className="bg-t-surface/10 px-5 py-2.5 font-mono text-[0.72rem] font-semibold text-t-surface lowercase transition-all hover:bg-t-surface/20 disabled:opacity-40"
            >
              {saveLabel(saving, saved)}
            </button>
            <button
              onClick={onSend}
              className="bg-t-accent px-5 py-2.5 font-mono text-[0.72rem] font-semibold text-t-surface lowercase transition-all hover:bg-t-surface hover:text-t-dark"
            >
              send
            </button>
          </>
        )}
      </div>
    </div>
  )
}

/** Error / success messages */
export function Messages({
  error,
  broadcastId,
}: {
  error: string
  broadcastId: string | undefined
}) {
  return (
    <>
      {error !== '' && (
        <div className="mb-6 border border-t-accent-alt/40 bg-t-accent-alt/10 px-4 py-3 font-mono text-sm text-t-accent-alt">
          {error}
        </div>
      )}
      {broadcastId !== undefined && (
        <div className="mb-6 border border-green-400/40 bg-green-400/10 px-4 py-3 font-mono text-sm text-green-400">
          Broadcast sent (id: {broadcastId})
        </div>
      )}
    </>
  )
}

/** Send confirmation: choose a segment, then confirm. */
export function SendDialog({ title, send }: { title: string; send: ReturnType<typeof useSend> }) {
  return (
    <div className="mb-6 border border-t-accent/40 bg-t-accent/10 px-5 py-4">
      <p className="mb-4 font-mono text-sm text-t-surface">
        Send &ldquo;{title}&rdquo; — select a segment:
      </p>

      {/* Segment selector */}
      <div className="mb-4">
        {send.segments.length === 0 ? (
          <p className="font-mono text-xs text-t-surface/40">Loading segments...</p>
        ) : (
          <div className="grid gap-2">
            {send.segments.map((seg) => (
              <button
                key={seg.id}
                onClick={() => send.selectSegment(seg.id)}
                className={`border px-4 py-3 text-left font-mono text-sm transition-colors ${
                  send.selectedSegment === seg.id
                    ? 'border-t-accent bg-t-accent/15 text-t-surface'
                    : 'border-t-surface/15 text-t-surface/60 hover:border-t-surface/30'
                }`}
              >
                {seg.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => void send.send()}
          disabled={send.sending || send.selectedSegment === ''}
          className="bg-t-accent px-5 py-2 font-mono text-[0.72rem] font-semibold text-t-surface lowercase transition-all hover:bg-t-surface hover:text-t-dark disabled:pointer-events-none disabled:opacity-40"
        >
          {send.sending ? 'sending...' : 'confirm send'}
        </button>
        <button
          onClick={send.cancel}
          className="bg-t-surface/10 px-5 py-2 font-mono text-[0.72rem] text-t-surface lowercase transition-all hover:bg-t-surface/20"
        >
          cancel
        </button>
      </div>
    </div>
  )
}

export function TabBar({
  tab,
  onEdit,
  onPreview,
}: {
  tab: Tab
  onEdit: () => void
  onPreview: () => void
}) {
  return (
    <div className="mb-6 flex gap-1 border-b border-t-surface/10">
      {TABS.map((t) => (
        <button
          key={t}
          onClick={t === 'preview' ? onPreview : onEdit}
          className={`-mb-px border-b-2 px-4 py-2.5 font-mono text-[0.72rem] lowercase transition-colors ${
            tab === t
              ? 'border-t-accent text-t-accent'
              : 'border-transparent text-t-surface/50 hover:text-t-surface'
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  )
}

function EventInput({
  value,
  onChange,
  placeholder,
  span,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  span: string
  disabled: boolean
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className={`${span} border border-t-surface/15 bg-t-surface/5 px-3 py-2 font-mono text-xs text-t-surface focus:border-t-accent focus:outline-none disabled:opacity-50`}
    />
  )
}

function EventLine({
  row,
  disabled,
  onUpdate,
  onRemove,
}: {
  row: EventRow
  disabled: boolean
  onUpdate: (field: keyof NewsletterEvent, value: string) => void
  onRemove: () => void
}) {
  const { event } = row
  return (
    <div className="mb-3 grid grid-cols-12 items-start gap-2">
      <EventInput
        value={event.date}
        onChange={(v) => onUpdate('date', v)}
        placeholder="4/12"
        span="col-span-2"
        disabled={disabled}
      />
      <EventInput
        value={event.name}
        onChange={(v) => onUpdate('name', v)}
        placeholder="Event name"
        span="col-span-3"
        disabled={disabled}
      />
      <EventInput
        value={event.details}
        onChange={(v) => onUpdate('details', v)}
        placeholder="3pm · Venue Name"
        span="col-span-3"
        disabled={disabled}
      />
      <EventInput
        value={event.url ?? ''}
        onChange={(v) => onUpdate('url', v)}
        placeholder="https://..."
        span="col-span-3"
        disabled={disabled}
      />
      {!disabled && (
        <button
          onClick={onRemove}
          className="col-span-1 py-2 text-center font-mono text-xs text-t-accent-alt/60 transition-colors hover:text-t-accent-alt"
        >
          ×
        </button>
      )}
    </div>
  )
}

/** Upcoming events */
function EventsField({
  rows,
  isSent,
  onAdd,
  onUpdate,
  onRemove,
}: {
  rows: EventRow[]
  isSent: boolean
  onAdd: () => void
  onUpdate: (key: string, field: keyof NewsletterEvent, value: string) => void
  onRemove: (key: string) => void
}) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <label className="font-mono text-[0.65rem] tracking-wider text-t-surface/50 uppercase">
          upcoming events
        </label>
        {!isSent && (
          <button
            onClick={onAdd}
            className="font-mono text-[0.65rem] text-t-accent transition-colors hover:text-t-surface"
          >
            + add event
          </button>
        )}
      </div>
      {rows.length === 0 && (
        <p className="font-mono text-xs text-t-surface/30">
          No events added. Click &ldquo;+ add event&rdquo; to include upcoming events.
        </p>
      )}
      {rows.map((row) => (
        <EventLine
          key={row.key}
          row={row}
          disabled={isSent}
          onUpdate={(field, value) => onUpdate(row.key, field, value)}
          onRemove={() => onRemove(row.key)}
        />
      ))}
    </div>
  )
}

/** Promo section */
function PromoField({ draft, set, disabled }: { draft: Draft; set: SetDraft; disabled: boolean }) {
  const inputClass =
    'border border-t-surface/15 bg-t-surface/5 px-3 py-2 font-mono text-xs text-t-surface focus:border-t-accent focus:outline-none disabled:opacity-50'
  return (
    <div>
      <label className="mb-3 block font-mono text-[0.65rem] tracking-wider text-t-surface/50 uppercase">
        promo block (optional)
      </label>
      <div className="space-y-3">
        <textarea
          value={draft.promoText}
          onChange={(e) => set('promoText', e.target.value)}
          disabled={disabled}
          rows={3}
          placeholder="Promo text — discount codes, event highlights, etc."
          className="w-full resize-y border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-xs text-t-surface focus:border-t-accent focus:outline-none disabled:opacity-50"
        />
        <div className="grid grid-cols-2 gap-3">
          <input
            type="text"
            value={draft.promoButtonLabel}
            onChange={(e) => set('promoButtonLabel', e.target.value)}
            disabled={disabled}
            placeholder="button label (e.g. get tickets →)"
            className={inputClass}
          />
          <input
            type="text"
            value={draft.promoButtonUrl}
            onChange={(e) => set('promoButtonUrl', e.target.value)}
            disabled={disabled}
            placeholder="button URL (https://...)"
            className={inputClass}
          />
        </div>
      </div>
    </div>
  )
}

export function EditTab({
  draft,
  set,
  isSent,
  events,
  deleting,
  onDelete,
}: {
  draft: Draft
  set: SetDraft
  isSent: boolean
  events: {
    add: () => void
    update: (key: string, field: keyof NewsletterEvent, value: string) => void
    remove: (key: string) => void
  }
  deleting: boolean
  onDelete: () => void
}) {
  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <label className={labelClass}>title</label>
        <input
          type="text"
          value={draft.title}
          onChange={(e) => set('title', e.target.value)}
          disabled={isSent}
          className="w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface focus:border-t-accent focus:outline-none disabled:opacity-50"
        />
      </div>

      {/* Body */}
      <div>
        <label className={labelClass}>body (markdown)</label>
        <textarea
          value={draft.body}
          onChange={(e) => set('body', e.target.value)}
          disabled={isSent}
          rows={18}
          className="w-full resize-y border border-t-surface/15 bg-t-surface/5 px-4 py-3 font-mono text-sm leading-relaxed text-t-surface focus:border-t-accent focus:outline-none disabled:opacity-50"
        />
      </div>

      <EventsField
        rows={draft.events}
        isSent={isSent}
        onAdd={events.add}
        onUpdate={events.update}
        onRemove={events.remove}
      />

      <PromoField draft={draft} set={set} disabled={isSent} />

      {/* Delete */}
      {!isSent && (
        <div className="border-t border-t-surface/10 pt-6">
          <button
            onClick={onDelete}
            disabled={deleting}
            className="font-mono text-[0.65rem] text-t-accent-alt/60 transition-colors hover:text-t-accent-alt disabled:opacity-40"
          >
            {deleting ? 'deleting...' : 'delete this newsletter'}
          </button>
        </div>
      )}
    </div>
  )
}
