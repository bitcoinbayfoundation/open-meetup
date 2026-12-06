'use client'
import { SITE_TIMEZONE } from '@/lib/datetime'

import { useEffect, useEffectEvent, useState, type SubmitEvent } from 'react'
import Link from 'next/link'
import { z } from 'zod'
import { readApiError, readJson } from '@/lib/json'
import type { ProofFile } from '@/lib/portal/claims'
import { hasText } from '@/lib/text'
import { ProofUploader } from './proof-uploader'
import { SignInButton } from './nostr-sign-in'
import { PAYOUT_HINT } from './destination-form'
import { nip19 } from 'nostr-tools'
import { SimplePool } from 'nostr-tools/pool'
import { HOLD_DAYS, NOSTR_CONNECT_RELAYS, REVIEW_DAYS } from '@/lib/portal/config'
import s from './explorer.module.css'

interface Props {
  slug: string
  asksMerchant: boolean
  asksAmount: boolean
  /** what the bounty wants a photo of */
  proofHint?: string
}

type Done = { id: string; status: string; holdUntil: string | null; duplicate: boolean }
type Session = { npub: string | null; dmFrom: string | null } | null

/** GET /api/claimant/session: the npub when signed in, and the npub our DMs come from. */
const SessionReply = z.object({
  npub: z.string().optional(),
  dm_from: z.string().nullable().optional(),
})

/** POST /api/bounties/claims: the claim filed, or the open one already there. */
const ClaimReply = z.object({
  id: z.string(),
  status: z.string(),
  hold_expires_at: z.string().nullable().optional(),
  duplicate: z.boolean().optional(),
})

/** The kind 0 fields we read: who they are and where they get paid. */
const ProfileMeta = z.object({
  display_name: z.unknown().optional(),
  name: z.unknown().optional(),
  lud16: z.unknown().optional(),
})

const text = (v: unknown): string => (typeof v === 'string' ? v : '')

function formatHold(iso: string | null): string {
  if (!hasText(iso)) return ''
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: SITE_TIMEZONE,
  })
}

async function fetchSession(): Promise<NonNullable<Session>> {
  const res = await fetch('/api/claimant/session', { cache: 'no-store' })
  const reply = SessionReply.safeParse(await res.json().catch(() => ({})))
  const data = reply.success ? reply.data : {}
  return { npub: res.ok ? (data.npub ?? null) : null, dmFrom: data.dm_from ?? null }
}

/** Their nostr profile may already say who they are and where they get paid. */
async function readProfile(npub: string): Promise<{ name?: string; lud16?: string }> {
  const decoded = nip19.decode(npub)
  if (decoded.type !== 'npub') return {}
  const pool = new SimplePool()
  try {
    const profile = await pool.get(
      [...NOSTR_CONNECT_RELAYS, 'wss://purplepag.es'],
      { kinds: [0], authors: [decoded.data] },
      { maxWait: 2500 },
    )
    const parsed = ProfileMeta.safeParse(profile ? JSON.parse(profile.content) : {})
    const meta = parsed.success ? parsed.data : {}
    const display = text(meta.display_name)
    const shown = display !== '' ? display : text(meta.name)
    const lud16 = text(meta.lud16)
    return {
      name: shown !== '' ? shown.slice(0, 120) : undefined,
      lud16: lud16 !== '' ? lud16 : undefined,
    }
  } catch {
    // no profile, or unreadable: they type it
    return {}
  } finally {
    pool.destroy()
  }
}

const LABEL =
  'flex flex-col gap-1.5 font-mono text-[0.66rem] uppercase tracking-[0.1em] text-t-surface/55'

/**
 * Who is claiming: the session, and the name and payout their nostr profile
 * fills in when they haven't typed one.
 */
function useClaimant() {
  const [session, setSession] = useState<Session>(null)
  const [name, setName] = useState('')
  const [payout, setPayout] = useState('')
  const [payoutFromProfile, setPayoutFromProfile] = useState(false)

  async function applySession(next: NonNullable<Session>) {
    setSession(next)
    if (!hasText(next.npub)) return
    // Fill only what they haven't typed
    const profile = await readProfile(next.npub)
    if (hasText(profile.lud16)) {
      const lud16 = profile.lud16
      setPayout((v) => {
        if (v !== '') return v
        setPayoutFromProfile(true)
        return lud16
      })
    }
    if (hasText(profile.name)) {
      const shown = profile.name
      setName((v) => (v !== '' ? v : shown))
    }
  }

  const loadSession = () => fetchSession().then(applySession)

  const applyFirstSession = useEffectEvent((next: NonNullable<Session>) => applySession(next))
  useEffect(() => {
    void fetchSession().then((next) => applyFirstSession(next))
  }, [])

  const typePayout = (value: string) => {
    setPayout(value)
    setPayoutFromProfile(false)
  }

  return { session, loadSession, name, setName, payout, typePayout, payoutFromProfile }
}

/** Files the claim; throws with why not. */
async function fileClaim(body: object): Promise<Done> {
  const res = await fetch('/api/bounties/claims', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(await readApiError(res, 'Something went wrong. Try again.'))
  const data = await readJson(res, ClaimReply)
  return {
    id: data.id,
    status: data.status,
    holdUntil: data.hold_expires_at ?? null,
    duplicate: data.duplicate === true,
  }
}

function submitLabel(loading: boolean, busy: boolean, hasProof: boolean): string {
  if (loading) return 'sending…'
  if (busy) return 'uploading…'
  return hasProof ? 'claim and send proof' : 'claim it'
}

export function ClaimForm({ slug, asksMerchant, asksAmount, proofHint }: Props) {
  const claimant = useClaimant()
  const { session, name, payout } = claimant
  const [merchant, setMerchant] = useState('')
  const [amount, setAmount] = useState('')
  const [files, setFiles] = useState<ProofFile[]>([])
  const [links, setLinks] = useState('')
  const [notes, setNotes] = useState('')
  const [showOnLedger, setShowOnLedger] = useState(true)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Done | null>(null)

  const hasProof = files.length > 0 || links.trim().length > 0

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      setDone(
        await fileClaim({
          slug,
          name,
          merchant,
          payout,
          amount_requested: amount,
          proof_links: links,
          proof_files: files,
          notes,
          show_on_ledger: showOnLedger,
        }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setLoading(false)
    }
  }

  if (done) return <ClaimDone done={done} />
  if (!session) return <p className="font-mono text-sm text-t-surface/55">…</p>
  if (!hasText(session.npub))
    return <SignInToClaim onSignedIn={() => void claimant.loadSession()} />

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-5">
      <ClaimingAs npub={session.npub} dmFrom={session.dmFrom} />

      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <label className={LABEL}>
          name
          <input
            required
            maxLength={120}
            value={name}
            onChange={(e) => claimant.setName(e.target.value)}
            className={s.field}
            autoComplete="name"
            placeholder="how you'll show on the ledger"
          />
        </label>
        {asksMerchant && <MerchantField value={merchant} onChange={setMerchant} />}
        {asksAmount && <AmountField value={amount} onChange={setAmount} />}
      </div>

      <PayoutField
        value={payout}
        onChange={claimant.typePayout}
        fromProfile={claimant.payoutFromProfile}
      />

      <ProofFields
        slug={slug}
        hint={proofHint}
        files={files}
        onFiles={setFiles}
        onBusy={setBusy}
        disabled={loading}
        links={links}
        onLinks={setLinks}
      />

      <LedgerFields
        notes={notes}
        onNotes={setNotes}
        showOnLedger={showOnLedger}
        onShowOnLedger={setShowOnLedger}
      />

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
        {submitLabel(loading, busy, hasProof)}
      </button>
    </form>
  )
}

const DONE_TITLE = {
  duplicate: 'You already have an open claim on this bounty.',
  review: 'Claimed, and your proof is in.',
}

const DONE_NEXT = {
  duplicate:
    'Nothing you entered here was saved. Add proof or change where your sats go from your claim page.',
  review: `A Node Lead will review it within ${REVIEW_DAYS} days. We'll DM you on nostr when it moves.`,
  held: 'Send proof from your claim page any time before the hold ends.',
}

function doneKind(done: Done): keyof typeof DONE_NEXT {
  if (done.duplicate) return 'duplicate'
  return done.status === 'in_review' ? 'review' : 'held'
}

function ClaimDone({ done }: { done: Done }) {
  const kind = doneKind(done)
  return (
    <div className="flex flex-col gap-4 py-2" role="status">
      <p className="font-mono text-[0.95rem] text-t-surface">
        {kind === 'held' ? `It's yours until ${formatHold(done.holdUntil)}.` : DONE_TITLE[kind]}
      </p>
      <p className="font-mono text-sm leading-relaxed text-t-surface/70">{DONE_NEXT[kind]}</p>
      <Link
        href={`/claims/${done.id}`}
        className="font-mono text-[0.8rem] text-t-highlight hover:text-t-surface"
      >
        your claim →
      </Link>
    </div>
  )
}

function ClaimingAs({ npub, dmFrom }: { npub: string; dmFrom: string | null }) {
  return (
    <p className="font-mono text-[0.72rem] break-all text-t-surface/55">
      claiming as {npub.slice(0, 16)}…{npub.slice(-6)}
      {hasText(dmFrom)
        ? ` · updates come by DM from ${dmFrom.slice(0, 16)}…${dmFrom.slice(-6)}`
        : ''}
    </p>
  )
}

function SignInToClaim({ onSignedIn }: { onSignedIn: () => void }) {
  return (
    <>
      <SignInButton
        label="sign in with nostr to claim"
        intro="Your npub is who you are here: no account, no email."
        onSignedIn={onSignedIn}
      />
      <p className="mt-4 font-mono text-[0.78rem] text-t-surface/55">
        New to nostr?{' '}
        <Link
          href="/get-involved/how-it-works#get-set-up"
          className="text-t-highlight underline underline-offset-4 hover:text-t-surface"
        >
          Get set up in five minutes
        </Link>
        , then come back.
      </p>
    </>
  )
}

function MerchantField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className={LABEL}>
      merchant
      <input
        required
        maxLength={300}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={s.field}
        placeholder="name and street address"
      />
    </label>
  )
}

function AmountField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className={LABEL}>
      receipt total
      <input
        required
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={s.field}
        placeholder="$ in dollars"
      />
    </label>
  )
}

function PayoutField({
  value,
  onChange,
  fromProfile,
}: {
  value: string
  onChange: (value: string) => void
  fromProfile: boolean
}) {
  return (
    <label className={LABEL}>
      where your sats go
      <input
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={s.field}
        spellCheck={false}
        autoComplete="off"
        placeholder="you@wallet.com, nostr+walletconnect://…, or lno1…"
      />
      <span className="text-[0.68rem] tracking-normal text-t-surface/45 normal-case">
        {fromProfile ? 'From your nostr profile; we check it when you claim. ' : ''}
        {PAYOUT_HINT}
      </span>
    </label>
  )
}

function ProofFields({
  slug,
  hint,
  files,
  onFiles,
  onBusy,
  disabled,
  links,
  onLinks,
}: {
  slug: string
  hint: string | undefined
  files: ProofFile[]
  onFiles: (files: ProofFile[]) => void
  onBusy: (busy: boolean) => void
  disabled: boolean
  links: string
  onLinks: (links: string) => void
}) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className={LABEL}>proof</span>
        <ProofUploader
          target={{ bounty: slug }}
          value={files}
          onChange={onFiles}
          onBusyChange={onBusy}
          disabled={disabled}
          hint={hint}
        />
      </div>
      <label className="flex items-center gap-3 font-mono text-[0.72rem] text-t-surface/55">
        <span className="shrink-0">or paste a link</span>
        <input
          value={links}
          onChange={(e) => onLinks(e.target.value)}
          placeholder="https://"
          className={s.field}
          aria-label="Proof link"
        />
      </label>
      <p className="font-mono text-[0.72rem] text-t-surface/55">
        No proof yet? Claim it now and send proof within {HOLD_DAYS} days.
      </p>
    </>
  )
}

function LedgerFields({
  notes,
  onNotes,
  showOnLedger,
  onShowOnLedger,
}: {
  notes: string
  onNotes: (notes: string) => void
  showOnLedger: boolean
  onShowOnLedger: (show: boolean) => void
}) {
  return (
    <>
      <label className={LABEL}>
        notes (optional)
        <textarea
          rows={2}
          maxLength={4000}
          value={notes}
          onChange={(e) => onNotes(e.target.value)}
          className={`${s.field} resize-none`}
          placeholder="anything the node lead should know"
        />
      </label>

      <label className="flex cursor-pointer items-center gap-3 font-mono text-[0.8rem] text-t-surface/85">
        <input
          type="checkbox"
          checked={showOnLedger}
          onChange={(e) => onShowOnLedger(e.target.checked)}
          className="size-4 accent-t-accent"
        />
        put my name on the ledger (or stay anonymous)
      </label>
    </>
  )
}
