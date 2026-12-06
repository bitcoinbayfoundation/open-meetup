'use client'

import { useState, type ReactNode, type SubmitEvent } from 'react'
import { useRouter } from 'next/navigation'
import { TRACKS, formatSats, trackLabel } from '@/lib/portal/config'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'
import {
  dangerButton,
  ErrorBox,
  ghostButton,
  inputClass,
  labelClass,
  primaryButton,
  SectionHeading,
} from '../ui'
import type { BadgeDue, PayoutTotal } from '@/lib/portal/ledger'

interface Entry {
  id: string
  date: string
  contributor: string
  description: string
  track: string | null
  sats: number | null
  kind: 'time' | 'treasure'
}
interface Supporter {
  id: string
  display_name: string
  monthly_usd: number
}
type Total = PayoutTotal

type EntryKind = Entry['kind']
const isEntryKind = (v: string): v is EntryKind => v === 'time' || v === 'treasure'

/** Sends one request; true when it went through. `key` names the control that shows as busy. */
type Call = (key: string, url: string, init: RequestInit) => Promise<boolean>

const today = () => new Date().toISOString().slice(0, 10)

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

function useLedgerCall() {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')

  const call: Call = async (key, url, init) => {
    setBusy(key)
    setError('')
    try {
      const res = await fetch(url, init)
      if (!res.ok) {
        setError(await readApiError(res, 'Request failed.'))
        return false
      }
      router.refresh()
      return true
    } catch {
      setError('Network error. Nothing was saved.')
      return false
    } finally {
      setBusy(null)
    }
  }

  return { busy, error, call }
}

const noteClass = 'mb-5 max-w-2xl font-mono text-[0.68rem] text-t-surface/55'
const emptyClass = 'font-mono text-[0.7rem] text-t-surface/45'
const rowClass = 'flex flex-wrap items-center gap-4 border border-t-surface/15 p-3'

function Field({ span, label, children }: { span: string; label: string; children: ReactNode }) {
  return (
    <label className={span}>
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  )
}

function KindSelect({ value, onChange }: { value: EntryKind; onChange: (k: EntryKind) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => {
        if (isEntryKind(e.target.value)) onChange(e.target.value)
      }}
      className={inputClass}
    >
      <option value="time">time</option>
      <option value="treasure">treasure</option>
    </select>
  )
}

function EntryForm({ busy, call }: { busy: string | null; call: Call }) {
  const [date, setDate] = useState(today())
  const [contributor, setContributor] = useState('')
  const [what, setWhat] = useState('')
  const [track, setTrack] = useState('')
  const [sats, setSats] = useState('')
  const [kind, setKind] = useState<EntryKind>('time')

  async function addEntry(e: SubmitEvent) {
    e.preventDefault()
    const ok = await call(
      'entry',
      '/api/admin/ledger-entries',
      jsonInit('POST', {
        entry_date: date,
        contributor,
        description: what,
        track: track === '' ? null : track,
        sats: sats.trim() === '' ? null : sats,
        kind,
      }),
    )
    if (ok) {
      setContributor('')
      setWhat('')
      setSats('')
    }
  }

  return (
    <form
      onSubmit={(e) => void addEntry(e)}
      className="mb-6 grid gap-4 border border-t-surface/15 p-5 sm:grid-cols-6"
    >
      <Field span="sm:col-span-2" label="date">
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
          className={inputClass}
        />
      </Field>
      <Field span="sm:col-span-4" label="contributor">
        <input
          type="text"
          value={contributor}
          onChange={(e) => setContributor(e.target.value)}
          required
          maxLength={80}
          className={inputClass}
        />
      </Field>
      <Field span="sm:col-span-6" label="what">
        <input
          type="text"
          value={what}
          onChange={(e) => setWhat(e.target.value)}
          required
          maxLength={300}
          className={inputClass}
        />
      </Field>
      <Field span="sm:col-span-2" label="track (optional)">
        <select value={track} onChange={(e) => setTrack(e.target.value)} className={inputClass}>
          <option value="">none</option>
          {TRACKS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      <Field span="sm:col-span-2" label="sats (optional)">
        <input
          type="number"
          min={0}
          step={1}
          value={sats}
          onChange={(e) => setSats(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Field span="sm:col-span-2" label="kind">
        <KindSelect value={kind} onChange={setKind} />
      </Field>
      <div className="sm:col-span-6">
        <button type="submit" disabled={busy === 'entry'} className={primaryButton}>
          {busy === 'entry' ? 'adding...' : 'add entry'}
        </button>
      </div>
    </form>
  )
}

function EntryRow({ en, busy, call }: { en: Entry; busy: string | null; call: Call }) {
  return (
    <div className={rowClass}>
      <div className="min-w-0 flex-1">
        <p className="font-mono text-[0.78rem] text-t-surface/90">
          <span className="font-bold">{en.contributor}</span>: {en.description}
        </p>
        <p className="font-mono text-[0.62rem] text-t-surface/50">
          {[
            en.date,
            en.kind,
            hasText(en.track) ? trackLabel(en.track).toLowerCase() : null,
            en.sats != null ? `${formatSats(en.sats)} sats` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <button
        type="button"
        disabled={busy === en.id}
        onClick={() => {
          if (confirm(`Delete the entry for ${en.contributor}? It leaves the public ledger.`)) {
            void call(en.id, `/api/admin/ledger-entries/${en.id}`, { method: 'DELETE' })
          }
        }}
        className={dangerButton}
      >
        delete
      </button>
    </div>
  )
}

/** Manual ledger entries */
function EntriesSection({
  entries,
  busy,
  call,
}: {
  entries: Entry[]
  busy: string | null
  call: Call
}) {
  return (
    <section>
      <SectionHeading aside={`${entries.length} manual entries`}>
        manual ledger entries
      </SectionHeading>
      <p className={noteClass}>
        Paid claims reach the public ledger on their own. Add an entry here for anything else: Node
        Lead budget spends, funded bounties, time or treasure given outside a bounty.
      </p>
      <EntryForm busy={busy} call={call} />
      {entries.length === 0 ? (
        <p className={emptyClass}>no manual entries yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {entries.map((en) => (
            <EntryRow key={en.id} en={en} busy={busy} call={call} />
          ))}
        </div>
      )}
    </section>
  )
}

function SupporterForm({ busy, call }: { busy: string | null; call: Call }) {
  const [supName, setSupName] = useState('')
  const [supUsd, setSupUsd] = useState('')

  async function addSupporter(e: SubmitEvent) {
    e.preventDefault()
    const ok = await call(
      'sup',
      '/api/admin/supporters',
      jsonInit('POST', { display_name: supName, monthly_usd: supUsd }),
    )
    if (ok) {
      setSupName('')
      setSupUsd('')
    }
  }

  return (
    <form
      onSubmit={(e) => void addSupporter(e)}
      className="mb-6 flex flex-wrap items-end gap-4 border border-t-surface/15 p-5"
    >
      <label className="min-w-[12rem] flex-1">
        <span className={labelClass}>display name</span>
        <input
          type="text"
          value={supName}
          onChange={(e) => setSupName(e.target.value)}
          required
          maxLength={60}
          className={inputClass}
        />
      </label>
      <label className="w-40">
        <span className={labelClass}>monthly usd</span>
        <input
          type="number"
          min={1}
          step={1}
          value={supUsd}
          onChange={(e) => setSupUsd(e.target.value)}
          required
          className={inputClass}
        />
      </label>
      <button type="submit" disabled={busy === 'sup'} className={primaryButton}>
        {busy === 'sup' ? 'adding...' : 'add supporter'}
      </button>
    </form>
  )
}

function SupporterRow({
  s,
  rank,
  busy,
  call,
}: {
  s: Supporter
  rank: number
  busy: string | null
  call: Call
}) {
  return (
    <div className="flex items-center gap-4 border border-t-surface/15 p-3">
      <span className="w-5 font-mono text-[0.65rem] text-t-surface/40">{rank}</span>
      <span className="flex-1 font-mono text-[0.78rem] text-t-surface/90">{s.display_name}</span>
      <span className="font-mono text-[0.72rem] text-t-surface/65">${s.monthly_usd} / month</span>
      <button
        type="button"
        disabled={busy === s.id}
        onClick={() => {
          if (confirm(`Remove ${s.display_name} from the supporter board?`)) {
            void call(s.id, `/api/admin/supporters/${s.id}`, { method: 'DELETE' })
          }
        }}
        className={dangerButton}
      >
        delete
      </button>
    </div>
  )
}

/** Supporter board */
function SupportersSection({
  supporters,
  busy,
  call,
}: {
  supporters: Supporter[]
  busy: string | null
  call: Call
}) {
  return (
    <section>
      <SectionHeading aside={`${supporters.length} listed`}>supporter board</SectionHeading>
      <p className={noteClass}>
        Opt-in only: add a donor only when they asked to be listed. The public board shows the top
        five by monthly amount.
      </p>
      <SupporterForm busy={busy} call={call} />
      {supporters.length === 0 ? (
        <p className={emptyClass}>nobody listed yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {supporters.map((s, i) => (
            <SupporterRow key={s.id} s={s} rank={i + 1} busy={busy} call={call} />
          ))}
        </div>
      )}
    </section>
  )
}

function BadgeRow({ b, busy, call }: { b: BadgeDue; busy: string | null; call: Call }) {
  const key = `${b.npub}:${b.badge}`
  return (
    <div className={rowClass}>
      <div className="min-w-0 flex-1">
        <p className="font-mono text-[0.78rem] text-t-surface/90">
          <span className="font-bold">{b.badge_name}</span> for {b.name}
        </p>
        <p className="font-mono text-[0.62rem] break-all text-t-surface/50">{b.npub}</p>
      </div>
      <button
        type="button"
        disabled={busy === key}
        onClick={() =>
          void call(key, '/api/admin/badges', jsonInit('POST', { npub: b.npub, badge: b.badge }))
        }
        className={ghostButton}
      >
        {busy === key ? '...' : 'mark issued'}
      </button>
    </div>
  )
}

/** Badges due */
function BadgesSection({
  badges,
  busy,
  call,
}: {
  badges: BadgeDue[]
  busy: string | null
  call: Call
}) {
  return (
    <section>
      <SectionHeading aside={`${badges.length} due`}>badges due</SectionHeading>
      <p className={noteClass}>
        Issue it on nostr from the organization's key first, then mark it issued here.
      </p>
      {badges.length === 0 ? (
        <p className={emptyClass}>no badges waiting.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {badges.map((b) => (
            <BadgeRow key={`${b.npub}:${b.badge}`} b={b} busy={busy} call={call} />
          ))}
        </div>
      )}
    </section>
  )
}

/** Year-to-date */
function TotalsSection({ totals, year }: { totals: Total[]; year: number }) {
  return (
    <section>
      <SectionHeading aside={`${year} to date`}>sats paid per person</SectionHeading>
      <p className={noteClass}>
        Bounties are volunteer awards. Ask the CPA before anyone passes the 1099 threshold.
      </p>
      {totals.length === 0 ? (
        <p className={emptyClass}>no payouts this year.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {totals.map((t) => (
            <div key={t.npub} className={rowClass}>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[0.78rem] font-bold text-t-surface/90">{t.name}</p>
                <p className="font-mono text-[0.62rem] break-all text-t-surface/50">{t.npub}</p>
              </div>
              <span className="font-mono text-[0.68rem] text-t-surface/55">
                {t.bounties} bount{t.bounties === 1 ? 'y' : 'ies'}
              </span>
              <span className="font-mono text-[0.78rem] text-t-accent">
                {formatSats(t.sats)} sats
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default function LedgerAdmin({
  entries,
  supporters,
  badges,
  totals,
  year,
}: {
  entries: Entry[]
  supporters: Supporter[]
  badges: BadgeDue[]
  totals: Total[]
  year: number
}) {
  const { busy, error, call } = useLedgerCall()

  return (
    <div className="flex flex-col gap-16">
      {error !== '' && <ErrorBox>{error}</ErrorBox>}
      <EntriesSection entries={entries} busy={busy} call={call} />
      <SupportersSection supporters={supporters} busy={busy} call={call} />
      <BadgesSection badges={badges} busy={busy} call={call} />
      <TotalsSection totals={totals} year={year} />
    </div>
  )
}
