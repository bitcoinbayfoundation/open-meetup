'use client'

import { useState } from 'react'
import { formatSats } from '@/lib/portal/config'
import { hasText } from '@/lib/text'
import { inputClass } from '../../ui'
import type { ActionBody } from './review-actions'
import { codeOk, type PanelProps, type PayDraft, type Payment } from './review-state'

/** Sends one reviewer action; true when it went through. */
export type Act = (body: ActionBody, success: string) => Promise<boolean>

export const quiet =
  'font-mono text-[0.68rem] lowercase text-t-surface/60 hover:text-t-accent disabled:opacity-40 cursor-pointer'

function CodeInput({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (v: string) => void
  label: string
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[0.62rem] text-t-surface/55 lowercase">
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="000000"
        aria-label={label}
        className="w-full border border-t-surface/20 bg-t-dark px-4 py-3 text-center font-mono text-[1.4rem] tracking-[0.5em] text-t-surface placeholder:text-t-surface/15 focus:border-t-accent focus:outline-none"
      />
    </label>
  )
}

export function PayForm({
  p,
  draft,
  totp,
  onTotp,
  awardReason,
  onAwardReason,
  busy,
  act,
}: {
  p: PanelProps
  draft: PayDraft
  totp: string
  onTotp: (v: string) => void
  awardReason: string
  onAwardReason: (v: string) => void
  busy: boolean
  act: Act
}) {
  const { satsNum, satsProblem, satsValid, offAmount, payReady } = draft

  async function pay() {
    const destination = p.destinationLabel
    if (!payReady || !hasText(destination)) return
    if (
      !confirm(
        `Pay ${formatSats(satsNum)} sats to ${destination}?\n\nThe node sends it now. It can't be undone.`,
      )
    )
      return
    const body: ActionBody = {
      action: 'pay',
      award_sats: satsNum,
      destination_rev: p.destinationRev,
      totp: totp.trim(),
      ...(offAmount ? { note: awardReason.trim() } : {}),
    }
    onTotp('')
    if (await act(body, 'Paid.')) onAwardReason('')
  }

  return (
    <div className="flex flex-col gap-3">
      {p.status === 'approved' && hasText(p.payment?.error) && (
        <p className="font-mono text-[0.68rem] text-t-warm">Last try: {p.payment.error}</p>
      )}
      {satsProblem !== null && (
        <p className="font-mono text-[0.7rem] text-t-accent-alt">{satsProblem}</p>
      )}
      {!hasText(p.destinationLabel) && (
        <p className="font-mono text-[0.7rem] text-t-warm">
          Can&apos;t pay yet: the claimant hasn&apos;t added where the sats go. Ask for info to tell
          them, or reach them another way.
        </p>
      )}
      {offAmount && satsValid && (
        <input
          value={awardReason}
          onChange={(e) => onAwardReason(e.target.value)}
          maxLength={500}
          placeholder={`why ${formatSats(satsNum)}, not ${formatSats(p.bountyAward)}`}
          aria-label="Reason for a different amount"
          className={inputClass}
        />
      )}
      <CodeInput value={totp} onChange={onTotp} label="your authenticator code" />
      <button
        type="button"
        onClick={() => void pay()}
        disabled={busy || !payReady}
        className="cursor-pointer bg-t-accent py-3.5 font-mono text-[0.85rem] font-semibold text-t-dark lowercase transition hover:brightness-110 disabled:opacity-40"
      >
        {payLabel(busy, satsValid, satsNum)}
      </button>
      <p className="font-mono text-[0.62rem] leading-relaxed text-t-surface/40">
        The node sends it at once. Each code pays one claim.
      </p>
    </div>
  )
}

function payLabel(busy: boolean, satsValid: boolean, satsNum: number): string {
  if (busy) return 'paying…'
  return satsValid ? `approve and pay ${formatSats(satsNum)} sats` : 'approve and pay'
}

/** A note to the claimant (ask for info, or the reason for closing) and the button that sends it. */
export function NoteForm({
  value,
  onChange,
  placeholder,
  label,
  buttonLabel,
  buttonClass,
  busy,
  onSend,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  label: string
  buttonLabel: string
  buttonClass: string
  busy: boolean
  onSend: () => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={4}
        maxLength={2000}
        placeholder={placeholder}
        aria-label={label}
        className={`${inputClass} resize-y`}
      />
      <button
        type="button"
        disabled={busy || value.trim() === ''}
        onClick={onSend}
        className={buttonClass}
      >
        {buttonLabel}
      </button>
    </div>
  )
}

function ReleaseBox({ payment, busy, act }: { payment: Payment; busy: boolean; act: Act }) {
  const [releaseNote, setReleaseNote] = useState('')
  const [releaseTotp, setReleaseTotp] = useState('')

  async function release() {
    if (releaseNote.trim() === '' || !codeOk(releaseTotp)) return
    if (!confirm('Release this payment? Only do this after checking the node has no record of it.'))
      return
    const ok = await act(
      {
        action: 'release',
        attempt_id: payment.id,
        note: releaseNote.trim(),
        totp: releaseTotp.trim(),
      },
      'Released.',
    )
    setReleaseTotp('')
    if (ok) setReleaseNote('')
  }

  return (
    <div className="flex flex-col gap-2 border-t border-t-surface/10 pt-3">
      <p className="font-mono text-[0.68rem] leading-relaxed text-t-surface/65">
        The node has no record of this payment. If you checked the node yourself, release it: the
        claim goes back to approved, and this payment is checked again before the next one.
      </p>
      <input
        value={releaseNote}
        onChange={(e) => setReleaseNote(e.target.value)}
        placeholder="what you checked"
        aria-label="What you checked"
        className={inputClass}
      />
      <CodeInput value={releaseTotp} onChange={setReleaseTotp} label="your authenticator code" />
      <button
        type="button"
        disabled={busy || releaseNote.trim() === '' || !codeOk(releaseTotp)}
        onClick={() => void release()}
        className="cursor-pointer border border-t-accent-alt/60 py-2.5 font-mono text-[0.75rem] text-t-accent-alt lowercase hover:bg-t-accent-alt/10 disabled:opacity-40"
      >
        release payment
      </button>
    </div>
  )
}

/** A payment in flight: what the node says, a way to ask again, and (late) a way to release it. */
export function PayingBox({
  payment,
  canRelease,
  busy,
  act,
}: {
  payment: Payment
  canRelease: boolean
  busy: boolean
  act: Act
}) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <p className="font-mono text-[0.75rem] text-t-surface/80">
        {payment.state === 'pending'
          ? 'The node is paying it.'
          : 'Waiting for the node to show the payment.'}{' '}
        Started {Math.max(1, Math.round(payment.ageS / 60))} min ago. Only the node&apos;s answer
        moves this claim on; nothing is resent.
      </p>
      {hasText(payment.error) && (
        <p className="font-mono text-[0.7rem] text-t-warm">{payment.error}</p>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => void act({ action: 'settle' }, 'Checked the node.')}
        className="cursor-pointer border border-t-surface/25 py-2.5 font-mono text-[0.75rem] lowercase hover:border-t-accent hover:text-t-accent disabled:opacity-50"
      >
        check the node now
      </button>
      {canRelease && <ReleaseBox payment={payment} busy={busy} act={act} />}
    </div>
  )
}

function InternalNote({
  note,
  onNote,
  busy,
  act,
  onDone,
}: {
  note: string
  onNote: (v: string) => void
  busy: boolean
  act: Act
  onDone: () => void
}) {
  return (
    <div className="flex gap-2">
      <input
        value={note}
        onChange={(e) => onNote(e.target.value)}
        maxLength={2000}
        placeholder="Only admins see this."
        aria-label="Internal note"
        className={inputClass}
      />
      <button
        type="button"
        disabled={busy || note.trim() === ''}
        onClick={() =>
          void act({ action: 'note', note }, 'Note added.').then((ok) => {
            if (ok) {
              onNote('')
              onDone()
            }
          })
        }
        className="shrink-0 cursor-pointer border border-t-surface/30 px-4 font-mono text-[0.72rem] lowercase hover:border-t-accent hover:text-t-accent disabled:opacity-40"
      >
        add
      </button>
    </div>
  )
}

export function PanelFooter({
  p,
  busy,
  act,
  canStartReview,
  canResend,
  onLedger,
  onHide,
}: {
  p: PanelProps
  busy: boolean
  act: Act
  canStartReview: boolean
  canResend: boolean
  onLedger: boolean
  onHide: () => void
}) {
  const [noting, setNoting] = useState(false)
  const [note, setNote] = useState('')
  return (
    <footer className="flex flex-col gap-3 border-t border-t-surface/10 px-5 py-3">
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {canStartReview && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void act({ action: 'start_review' }, 'Moved to review.')}
            className={quiet}
          >
            move to review
          </button>
        )}
        {canResend && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (confirm(`DM ${p.recipient} where "${p.bountyTitle}" stands now?`))
                void act({ action: 'resend' }, 'Update resent.')
            }}
            className={quiet}
          >
            resend update
          </button>
        )}
        <button type="button" onClick={() => setNoting((v) => !v)} className={quiet}>
          {noting ? 'cancel note' : 'add internal note'}
        </button>
        {onLedger && (
          <button type="button" disabled={busy} onClick={onHide} className={quiet}>
            hide name on ledger
          </button>
        )}
      </div>
      {noting && (
        <InternalNote
          note={note}
          onNote={setNote}
          busy={busy}
          act={act}
          onDone={() => setNoting(false)}
        />
      )}
      <p className="font-mono text-[0.6rem] text-t-surface/40">
        ledger: {onLedger ? 'by name (the claimant opted in)' : 'anonymous'}
      </p>
    </footer>
  )
}
