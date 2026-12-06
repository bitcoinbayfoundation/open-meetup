'use client'

import { useState, type ReactNode } from 'react'
import { TREASURY, formatSats } from '@/lib/portal/config'
import { hasText } from '@/lib/text'
import { useClaimActions, type Notice } from './review-actions'
import { NoteForm, type Act, PanelFooter, PayForm, PayingBox } from './review-forms'
import { capabilities, payDraft, tabsFor, type PanelProps, type Tab } from './review-state'

const NOTICE_STYLE: Record<Notice['kind'], string> = {
  ok: 'border-green-400/40 bg-green-400/10 text-green-400',
  warn: 'border-t-warm/50 bg-t-warm/10 text-t-warm',
  error: 'border-t-accent-alt/50 bg-t-accent-alt/10 text-t-accent-alt',
}

function Leg({
  label,
  value,
  tone = 'text-t-surface',
}: {
  label: string
  value: ReactNode
  tone?: string
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="shrink-0 font-mono text-[0.62rem] text-t-surface/45 lowercase">{label}</span>
      <span className={`min-w-0 text-right font-mono text-[0.75rem] break-all ${tone}`}>
        {value}
      </span>
    </div>
  )
}

/** The amount in play: editable while paying, plain text otherwise. */
function AmountLine({
  p,
  editable,
  sats,
  onSats,
}: {
  p: PanelProps
  editable: boolean
  sats: string
  onSats: (v: string) => void
}) {
  const typed = Number(sats)
  return (
    <div className="my-2 flex items-end gap-2 border-y border-dashed border-t-surface/15 py-3">
      {editable ? (
        <input
          type="number"
          min={1}
          max={p.awardIsMax ? p.bountyAward : undefined}
          step={1}
          value={sats}
          onChange={(e) => onSats(e.target.value)}
          aria-label="Award in sats"
          className="w-full min-w-0 [appearance:textfield] bg-transparent font-mono text-[2.1rem] leading-none font-semibold tracking-[-0.03em] text-t-accent focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
        />
      ) : (
        <span className="font-mono text-[2.1rem] leading-none font-semibold tracking-[-0.03em] text-t-surface">
          {formatSats(typed !== 0 && !Number.isNaN(typed) ? typed : p.defaultSats)}
        </span>
      )}
      <span className="pb-1 font-mono text-[0.75rem] text-t-surface/55">sats</span>
    </div>
  )
}

function destinationText(p: PanelProps): string {
  if (p.destinationLabel !== null) return p.destinationLabel
  return p.status === 'paid' ? 'paid' : 'not set yet: the claimant adds it on their claim page'
}

/** The payout as a transaction: treasury, the award, the claimant's destination. */
function Transaction({
  p,
  editable,
  sats,
  onSats,
}: {
  p: PanelProps
  editable: boolean
  sats: string
  onSats: (v: string) => void
}) {
  return (
    <div className="border-b border-t-surface/10 px-5 py-4">
      <Leg label="from" value={TREASURY.toLowerCase()} tone="text-t-surface/75" />
      <AmountLine p={p} editable={editable} sats={sats} onSats={onSats} />
      <Leg
        label="to"
        value={destinationText(p)}
        tone={hasText(p.destinationLabel) ? 'text-t-surface' : 'text-t-warm'}
      />
      <p className="mt-1 font-mono text-[0.62rem] text-t-surface/40">
        {p.awardIsMax
          ? `up to ${formatSats(p.bountyAward)} sats`
          : `bounty pays ${formatSats(p.bountyAward)} sats`}
      </p>
    </div>
  )
}

function tabClass(selected: boolean, id: Tab): string {
  if (!selected) return 'text-t-surface/60 hover:text-t-surface'
  return id === 'close' ? 'bg-t-accent-alt text-t-surface' : 'bg-t-surface text-t-dark'
}

function TabBar({
  tabs,
  tab,
  onTab,
}: {
  tabs: { id: Tab; label: string }[]
  tab: Tab
  onTab: (t: Tab) => void
}) {
  return (
    <div
      role="tablist"
      className="mb-4 grid border border-t-surface/15"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={tab === t.id}
          onClick={() => onTab(t.id)}
          className={`cursor-pointer py-2 font-mono text-[0.7rem] lowercase transition-colors ${tabClass(tab === t.id, t.id)}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

/** What the reviewer has typed so far. Kept here so it survives switching tabs. */
function useDrafts(defaultSats: number) {
  const [sats, setSats] = useState(String(defaultSats))
  const [totp, setTotp] = useState('')
  const [awardReason, setAwardReason] = useState('')
  const [infoNote, setInfoNote] = useState('')
  const [closeNote, setCloseNote] = useState('')
  return {
    sats,
    setSats,
    totp,
    setTotp,
    awardReason,
    setAwardReason,
    infoNote,
    setInfoNote,
    closeNote,
    setCloseNote,
  }
}

type Drafts = ReturnType<typeof useDrafts>

/** The form for the selected tab. */
function TabBody({
  p,
  tab,
  drafts,
  busy,
  act,
}: {
  p: PanelProps
  tab: Tab
  drafts: Drafts
  busy: boolean
  act: Act
}) {
  const { canPay, canClose, isOpen } = capabilities(p)
  if (tab === 'pay' && canPay) {
    return (
      <PayForm
        p={p}
        draft={payDraft(p, drafts.sats, drafts.totp, drafts.awardReason)}
        totp={drafts.totp}
        onTotp={drafts.setTotp}
        awardReason={drafts.awardReason}
        onAwardReason={drafts.setAwardReason}
        busy={busy}
        act={act}
      />
    )
  }
  if (tab === 'ask' && isOpen) {
    return (
      <NoteForm
        value={drafts.infoNote}
        onChange={drafts.setInfoNote}
        placeholder="What do you need? They get this as a nostr DM."
        label="What you need from the claimant"
        buttonLabel="send to claimant"
        buttonClass="cursor-pointer border border-t-surface/40 py-2.5 font-mono text-[0.78rem] text-t-surface lowercase hover:border-t-surface disabled:opacity-40"
        busy={busy}
        onSend={() => {
          void act({ action: 'request_info', note: drafts.infoNote }, 'Asked the claimant.').then(
            (ok) => {
              if (ok) drafts.setInfoNote('')
            },
          )
        }}
      />
    )
  }
  if (tab === 'close' && canClose) {
    return (
      <NoteForm
        value={drafts.closeNote}
        onChange={drafts.setCloseNote}
        placeholder="Why can't this be paid? They get this as a nostr DM."
        label="Reason for closing"
        buttonLabel="close claim"
        buttonClass="cursor-pointer border border-t-accent-alt/60 py-2.5 font-mono text-[0.78rem] text-t-accent-alt lowercase hover:bg-t-accent-alt/10 disabled:opacity-40"
        busy={busy}
        onSend={() => {
          if (!confirm('Close this claim and DM the reason to the claimant?')) return
          void act({ action: 'close', note: drafts.closeNote }, 'Claim closed.').then((ok) => {
            if (ok) drafts.setCloseNote('')
          })
        }}
      />
    )
  }
  return null
}

/**
 * The decision: what this claim is worth and where it goes, drawn as a
 * transaction (treasury -> award -> destination), then one form at a time:
 * pay, ask the claimant for more, or close.
 */
export default function ReviewPanel(p: PanelProps) {
  const { busy, notice, onLedger, act, hideFromLedger } = useClaimActions(
    p.claimId,
    p.recipient,
    p.showOnLedger,
  )
  const { canPay, canRelease, canStartReview, canResend } = capabilities(p)
  const tabs = tabsFor(p)
  const [tab, setTab] = useState<Tab>(tabs[0]?.id ?? 'pay')
  const drafts = useDrafts(p.defaultSats)

  return (
    <section className="border border-t-accent/40 bg-t-dark-alt" aria-label="decision">
      <header className="flex items-center justify-between border-b border-t-surface/10 px-5 py-3">
        <h2 className="font-mono text-[0.78rem] font-semibold text-t-surface lowercase">
          decision
        </h2>
        <span className="font-mono text-[0.65rem] text-t-surface/50 lowercase">
          {p.status.replace('_', ' ')}
        </span>
      </header>

      <Transaction
        p={p}
        editable={canPay && tab === 'pay'}
        sats={drafts.sats}
        onSats={drafts.setSats}
      />

      {notice !== null && (
        <div
          role={notice.kind === 'ok' ? 'status' : 'alert'}
          className={`mx-5 mt-4 border px-3 py-2 font-mono text-[0.72rem] ${NOTICE_STYLE[notice.kind]}`}
        >
          {notice.text}
        </div>
      )}

      {p.status === 'paying' && p.payment !== null && (
        <PayingBox payment={p.payment} canRelease={canRelease} busy={busy} act={act} />
      )}

      {tabs.length > 0 && (
        <div className="px-5 py-4">
          {tabs.length > 1 && <TabBar tabs={tabs} tab={tab} onTab={setTab} />}
          <TabBody p={p} tab={tab} drafts={drafts} busy={busy} act={act} />
        </div>
      )}

      <PanelFooter
        p={p}
        busy={busy}
        act={act}
        canStartReview={canStartReview}
        canResend={canResend}
        onLedger={onLedger}
        onHide={() => void hideFromLedger()}
      />
    </section>
  )
}
