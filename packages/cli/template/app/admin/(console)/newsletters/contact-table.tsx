'use client'

import { hasText } from '@/lib/text'
import type { Contact, MemberMap, Segment } from './subscribers-data'
import type { useInlineEdit } from './subscribers-state'

function displayName(contact: Contact): string {
  const name = [contact.first_name, contact.last_name].filter(hasText).join(' ')
  return name === '' ? '—' : name
}

function NameEditor({ edit }: { edit: ReturnType<typeof useInlineEdit> }) {
  const inputClass =
    'w-20 border border-t-surface/15 bg-t-surface/5 px-2 py-0.5 font-mono text-[0.7rem] text-t-surface focus:border-t-accent focus:outline-none'
  return (
    <div className="flex gap-1.5">
      <input
        type="text"
        value={edit.first}
        onChange={(e) => edit.setFirst(e.target.value)}
        placeholder="first"
        className={inputClass}
        autoFocus
      />
      <input
        type="text"
        value={edit.last}
        onChange={(e) => edit.setLast(e.target.value)}
        placeholder="last"
        className={inputClass}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void edit.save()
        }}
      />
      <button
        onClick={() => void edit.save()}
        disabled={edit.saving}
        className="font-mono text-[0.6rem] text-t-accent transition-colors hover:text-t-surface"
      >
        {edit.saving ? '...' : 'save'}
      </button>
      <button
        onClick={edit.cancel}
        className="font-mono text-[0.6rem] text-t-surface/40 transition-colors hover:text-t-surface"
      >
        cancel
      </button>
    </div>
  )
}

function ContactRow({
  contact,
  selected,
  segmentNames,
  edit,
  onToggle,
  onRemove,
}: {
  contact: Contact
  selected: boolean
  segmentNames: string | null
  edit: ReturnType<typeof useInlineEdit>
  onToggle: (shiftKey: boolean) => void
  onRemove: () => void
}) {
  return (
    <div
      className={`grid grid-cols-12 items-center gap-4 border-b border-t-surface/10 px-5 py-3 transition-colors last:border-0 ${
        selected ? 'bg-t-accent/5' : 'hover:bg-t-surface/5'
      }`}
    >
      <span className="col-span-1">
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onToggle(e.nativeEvent instanceof MouseEvent && e.nativeEvent.shiftKey)}
          className="cursor-pointer accent-t-accent"
        />
      </span>
      <span className="col-span-3 truncate font-mono text-[0.75rem] text-t-surface">
        {contact.email}
      </span>

      {/* Name: inline editing */}
      <span className="col-span-3">
        {edit.editingId === contact.id ? (
          <NameEditor edit={edit} />
        ) : (
          <button
            onClick={() => edit.start(contact)}
            className="truncate text-left font-mono text-[0.75rem] text-t-surface/70 transition-colors hover:text-t-accent"
            title="Click to edit"
          >
            {displayName(contact)}
          </button>
        )}
      </span>

      <span className="col-span-2">
        <span
          className={`border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${
            contact.unsubscribed
              ? 'border-t-surface/20 text-t-surface/55'
              : 'border-t-accent/40 text-t-accent'
          }`}
        >
          {contact.unsubscribed ? 'unsubscribed' : 'subscribed'}
        </span>
      </span>
      <span className="col-span-1 font-mono text-[0.65rem] text-t-surface/55">
        {new Date(contact.created_at).toLocaleDateString()}
      </span>
      <span className="col-span-2 flex items-center justify-end gap-2">
        {/* Segment badges */}
        {segmentNames !== null && (
          <span className="max-w-[80px] truncate font-mono text-[0.5rem] text-t-highlight/70">
            {segmentNames}
          </span>
        )}
        <button
          onClick={onRemove}
          className="cursor-pointer border border-t-accent-alt/30 px-3 py-1 font-mono text-[0.6rem] text-t-accent-alt/70 lowercase transition-colors hover:border-t-accent-alt hover:bg-t-accent-alt/10 hover:text-t-accent-alt"
        >
          remove
        </button>
      </span>
    </div>
  )
}

const headerCell = 'font-mono text-[0.6rem] tracking-wider text-t-surface/65 uppercase'

/** The contact table, or why there is none. */
export function ContactList({
  loading,
  total,
  shown,
  segments,
  memberMap,
  selected,
  edit,
  onSelectAll,
  onToggle,
  onRemove,
}: {
  loading: boolean
  total: number
  shown: Contact[]
  segments: Segment[]
  memberMap: MemberMap
  selected: Set<string>
  edit: ReturnType<typeof useInlineEdit>
  onSelectAll: () => void
  onToggle: (contactId: string, idx: number, shiftKey: boolean) => void
  onRemove: (id: string, email: string) => void
}) {
  if (loading) return <p className="font-mono text-sm text-t-surface/55">loading...</p>
  if (shown.length === 0) {
    return (
      <p className="font-mono text-sm text-t-surface/55">
        {total === 0 ? 'no subscribers yet.' : 'no contacts match your search.'}
      </p>
    )
  }
  return (
    <div className="border border-t-surface/20">
      {/* Header */}
      <div className="grid grid-cols-12 items-center gap-4 border-b border-t-surface/10 bg-t-surface/8 px-5 py-2">
        <span className="col-span-1">
          <input
            type="checkbox"
            checked={selected.size === shown.length && shown.length > 0}
            onChange={onSelectAll}
            className="cursor-pointer accent-t-accent"
          />
        </span>
        <span className={`col-span-3 ${headerCell}`}>email</span>
        <span className={`col-span-3 ${headerCell}`}>name</span>
        <span className={`col-span-2 ${headerCell}`}>status</span>
        <span className={`col-span-1 ${headerCell}`}>joined</span>
        <span className="col-span-2" />
      </div>

      {/* Rows */}
      {shown.map((contact, idx) => (
        <ContactRow
          key={contact.id}
          contact={contact}
          selected={selected.has(contact.id)}
          segmentNames={segmentNamesOf(memberMap[contact.id] ?? [], segments)}
          edit={edit}
          onToggle={(shiftKey) => onToggle(contact.id, idx, shiftKey)}
          onRemove={() => onRemove(contact.id, contact.email)}
        />
      ))}
    </div>
  )
}

/** The names of the segments a contact is in, comma separated; null when it is in none. */
function segmentNamesOf(segmentIds: string[], segments: Segment[]): string | null {
  if (segmentIds.length === 0) return null
  return segmentIds
    .map((sid) => segments.find((s) => s.id === sid)?.name)
    .filter(Boolean)
    .join(', ')
}
