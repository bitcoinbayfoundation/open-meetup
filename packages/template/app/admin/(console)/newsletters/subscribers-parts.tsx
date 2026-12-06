'use client'

import type { SubmitEvent } from 'react'
import type { Segment } from './subscribers-data'
import type { useAddContactForm } from './subscribers-state'

const fieldClass =
  'border border-t-surface/25 bg-t-surface/8 px-3 py-2 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/55 focus:border-t-accent focus:outline-none'

export function Header({
  contacts,
  subscribed,
  showSegments,
  onToggleSegments,
  showAdd,
  onToggleAdd,
}: {
  contacts: number
  subscribed: number
  showSegments: boolean
  onToggleSegments: () => void
  showAdd: boolean
  onToggleAdd: () => void
}) {
  return (
    <div className="mb-8 flex items-start justify-between">
      <div className="flex items-center gap-4 font-mono text-sm text-t-surface/50">
        <span>{contacts} contacts</span>
        <span className="text-t-surface/20">·</span>
        <span className="text-green-400/60">{subscribed} subscribed</span>
        <span className="text-t-surface/20">·</span>
        <span className="text-t-surface/40">{contacts - subscribed} unsubscribed</span>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSegments}
          className="border border-t-surface/30 px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface/70 lowercase transition-all duration-200 hover:border-t-accent hover:text-t-accent"
        >
          {showSegments ? 'hide segments' : 'segments'}
        </button>
        <button
          onClick={onToggleAdd}
          className="bg-t-accent px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
        >
          {showAdd ? 'cancel' : 'add contact'}
        </button>
      </div>
    </div>
  )
}

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="mb-6 border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
      <p className="font-mono text-sm text-t-accent-alt">{message}</p>
      <button
        onClick={onDismiss}
        className="mt-1 font-mono text-[0.6rem] text-t-accent-alt/60 hover:text-t-accent-alt"
      >
        dismiss
      </button>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="border border-t-surface/20 px-5 py-3">
      <p className="mb-1 font-mono text-[0.6rem] text-t-surface/55">{label}</p>
      <p className={`font-mono text-xl font-bold ${tone}`}>{value}</p>
    </div>
  )
}

export function Stats({
  contacts,
  subscribed,
  segments,
}: {
  contacts: number
  subscribed: number
  segments: number
}) {
  return (
    <div className="mb-8 flex gap-6">
      <Stat label="total" value={contacts} tone="text-t-surface" />
      <Stat label="subscribed" value={subscribed} tone="text-t-accent" />
      <Stat label="unsubscribed" value={contacts - subscribed} tone="text-t-surface/55" />
      <Stat label="segments" value={segments} tone="text-t-surface/55" />
    </div>
  )
}

/** Segment management panel */
export function SegmentPanel({
  segments,
  counts,
  filterSegment,
  onFilter,
  onDelete,
  newName,
  onNewName,
  onCreate,
}: {
  segments: Segment[]
  counts: Record<string, number>
  filterSegment: string | null
  onFilter: (id: string | null) => void
  onDelete: (id: string, name: string) => void
  newName: string
  onNewName: (v: string) => void
  onCreate: (e: SubmitEvent) => void
}) {
  return (
    <div className="mb-6 border border-t-surface/20 p-5">
      <p className="mb-3 font-mono text-[0.6rem] text-t-surface/55">
        <span className="text-t-accent">$</span> segmentmod --list
      </p>

      {segments.length === 0 ? (
        <p className="mb-4 font-mono text-sm text-t-surface/45">no segments yet.</p>
      ) : (
        <div className="mb-4 flex flex-col gap-2">
          {segments.map((s) => (
            <div
              key={s.id}
              className="flex items-center gap-3 border border-t-surface/10 px-4 py-2"
            >
              <button
                onClick={() => onFilter(filterSegment === s.id ? null : s.id)}
                className={`flex-1 text-left font-mono text-sm transition-colors ${
                  filterSegment === s.id ? 'text-t-accent' : 'text-t-surface hover:text-t-accent'
                }`}
              >
                {s.name}
              </button>
              <span className="font-mono text-[0.6rem] text-t-surface/40">
                {counts[s.id] ?? 0} contact
                {(counts[s.id] ?? 0) !== 1 ? 's' : ''}
              </span>
              <button
                onClick={() => onDelete(s.id, s.name)}
                className="font-mono text-[0.6rem] text-t-accent-alt/60 transition-colors hover:text-t-accent-alt"
              >
                delete
              </button>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={onCreate} className="flex gap-3">
        <input
          type="text"
          value={newName}
          onChange={(e) => onNewName(e.target.value)}
          placeholder="new segment name"
          className="flex-1 border border-t-surface/15 bg-t-surface/5 px-3 py-2 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/40 focus:border-t-accent focus:outline-none"
        />
        <button
          type="submit"
          className="bg-t-accent px-6 py-2 font-mono text-[0.75rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
        >
          create
        </button>
      </form>
    </div>
  )
}

/** Add contact form */
export function AddContactForm({ form }: { form: ReturnType<typeof useAddContactForm> }) {
  return (
    <form onSubmit={(e) => void form.submit(e)} className="mb-6 border border-t-surface/20 p-5">
      <p className="mb-3 font-mono text-[0.6rem] text-t-surface/55">
        <span className="text-t-accent">$</span> useradd --newsletter
      </p>
      <div className="flex flex-wrap gap-3">
        <input
          type="email"
          required
          value={form.email}
          onChange={(e) => form.setEmail(e.target.value)}
          placeholder="email"
          className={`min-w-[200px] flex-1 ${fieldClass}`}
        />
        <input
          type="text"
          value={form.first}
          onChange={(e) => form.setFirst(e.target.value)}
          placeholder="first name"
          className={`w-36 ${fieldClass}`}
        />
        <input
          type="text"
          value={form.last}
          onChange={(e) => form.setLast(e.target.value)}
          placeholder="last name"
          className={`w-36 ${fieldClass}`}
        />
        <button
          type="submit"
          disabled={form.adding}
          className="bg-t-accent px-6 py-2 font-mono text-[0.75rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50"
        >
          {form.adding ? 'adding...' : 'add'}
        </button>
      </div>
    </form>
  )
}

function BulkActions({
  segments,
  value,
  onChange,
  onApply,
  onClear,
}: {
  segments: Segment[]
  value: string
  onChange: (v: string) => void
  onApply: () => void
  onClear: () => void
}) {
  return (
    <div className="ml-auto flex items-center gap-2">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none border border-t-surface/25 bg-t-surface/8 px-3 py-2 font-mono text-[0.68rem] text-t-surface transition-colors focus:border-t-accent focus:outline-none"
      >
        <option value="" className="bg-t-dark">
          bulk actions...
        </option>
        {segments.map((s) => (
          <option key={`add-${s.id}`} value={`add:${s.id}`} className="bg-t-dark">
            add to {s.name}
          </option>
        ))}
        {segments.map((s) => (
          <option key={`rm-${s.id}`} value={`rm:${s.id}`} className="bg-t-dark">
            remove from {s.name}
          </option>
        ))}
        <option value="remove" className="bg-t-dark">
          remove contacts
        </option>
      </select>
      <button
        onClick={onApply}
        disabled={value === ''}
        className="bg-t-accent px-4 py-2 font-mono text-[0.68rem] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50"
      >
        apply
      </button>
      <button
        onClick={onClear}
        className="font-mono text-[0.6rem] text-t-surface/50 transition-colors hover:text-t-surface"
      >
        clear
      </button>
    </div>
  )
}

/** Search + filter + bulk actions bar */
export function FilterBar({
  search,
  onSearch,
  segments,
  filterSegment,
  onFilter,
  shown,
  selectedCount,
  bulkAction,
  onBulkAction,
  onApplyBulk,
  onClearSelection,
}: {
  search: string
  onSearch: (v: string) => void
  segments: Segment[]
  filterSegment: string | null
  onFilter: (id: string | null) => void
  shown: number
  selectedCount: number
  bulkAction: string
  onBulkAction: (v: string) => void
  onApplyBulk: () => void
  onClearSelection: () => void
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <input
        type="text"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        placeholder="search contacts..."
        className="w-64 border border-t-surface/25 bg-t-surface/8 px-3 py-2 font-mono text-[0.75rem] text-t-surface transition-colors placeholder:text-t-surface/55 focus:border-t-accent focus:outline-none"
      />

      {/* Segment filter */}
      {segments.length > 0 && (
        <select
          value={filterSegment ?? ''}
          onChange={(e) => onFilter(e.target.value === '' ? null : e.target.value)}
          className="appearance-none border border-t-surface/25 bg-t-surface/8 px-3 py-2 font-mono text-[0.75rem] text-t-surface transition-colors focus:border-t-accent focus:outline-none"
        >
          <option value="" className="bg-t-dark">
            all segments
          </option>
          {segments.map((s) => (
            <option key={s.id} value={s.id} className="bg-t-dark">
              {s.name}
            </option>
          ))}
        </select>
      )}

      <span className="font-mono text-[0.6rem] text-t-surface/45">
        {shown} contact{shown !== 1 ? 's' : ''}
        {selectedCount > 0 && ` · ${selectedCount} selected`}
      </span>

      {/* Bulk actions */}
      {selectedCount > 0 && (
        <BulkActions
          segments={segments}
          value={bulkAction}
          onChange={onBulkAction}
          onApply={onApplyBulk}
          onClear={onClearSelection}
        />
      )}
    </div>
  )
}
