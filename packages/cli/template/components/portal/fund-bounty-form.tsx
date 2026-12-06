'use client'

import { useState, type ReactNode } from 'react'
import { z } from 'zod'
import { FUND_AMOUNTS } from '@/lib/portal/config'
import config from '@/site.config'
import { hasText } from '@/lib/text'
import { Button, ButtonLink, fieldClass, labelClass } from '@/components/kit'
import { errorBoxClass } from './styles'

type Mode = 'open' | 'new'

const box = 'bg-[color-mix(in_srgb,var(--theme-primary)_24%,var(--theme-dark))] p-6 sm:p-8'

/** /api/bounties/fund answers with the Zaprite checkout, or why not. */
const FundReply = z.object({ checkoutUrl: z.string().optional(), error: z.string().optional() })

const MODES = [
  ['open', 'An open bounty'],
  ['new', 'Name your own'],
] as const

const OPEN_ROWS: [string, ReactNode][] = [
  ['you fund', 'One open bounty you pick.'],
  ['you pay with', 'Bitcoin or a card, through Zaprite.'],
  ['you get', 'Your name on the flow of every payout it funds, on the public chain.'],
]

const NEW_ROWS: [string, ReactNode][] = [
  [
    'what happens',
    'A Node Lead reads your idea, sets the award and the proof it needs, and posts it on the board with your name on it.',
  ],
  ["if it can't run", "We'll email you to work out a close match."],
  ['you pay with', 'Bitcoin or a card, through Zaprite.'],
]

const PAY_NOTE: Record<Mode, string> = {
  open: "You'll pay with bitcoin or a card on Zaprite.",
  new: "You'll pay on Zaprite, which asks for your email so we can reach you.",
}

/** The dollars chosen: a preset, or what's typed (maybe half typed). */
function dollars(preset: number | null, custom: string): number | null {
  return preset ?? (custom !== '' ? Number(custom) : null)
}

/** The amount as the labels show it: none for no amount, 0 or a half-typed one. */
function shownDollars(amount: number | null): number | null {
  return amount !== null && amount !== 0 && !Number.isNaN(amount) ? amount : null
}

/** The bounty picked first: the one the page was opened for, if it's open, or the first. */
function startSlug(bounties: { slug: string }[], initialSlug: string | undefined): string {
  return bounties.find((b) => b.slug === initialSlug)?.slug ?? bounties.at(0)?.slug ?? ''
}

function fundLabel(shown: number | null): string {
  return `Fund this bounty${shown !== null ? `: $${shown}` : ''}`
}

/** Asks for a Zaprite checkout and goes there, or throws with why not. */
async function goToCheckout(body: object): Promise<void> {
  const res = await fetch('/api/bounties/fund', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const reply = FundReply.safeParse(await res.json().catch(() => null))
  const data = reply.success ? reply.data : {}
  if (!res.ok || !hasText(data.checkoutUrl))
    throw new Error(hasText(data.error) ? data.error : 'Something went wrong. Try again.')
  window.location.href = data.checkoutUrl
}

/**
 * Funding: back an open bounty, or name a new one. The form on the left,
 * and on the right what the chain will show, as it changes. Paying happens
 * on Zaprite; a named bounty reaches the team with the paid order.
 */
export function FundBountyForm({
  bounties,
  initialSlug,
}: {
  bounties: { slug: string; title: string }[]
  initialSlug?: string
}) {
  const [mode, setMode] = useState<Mode>(bounties.length > 0 ? 'open' : 'new')
  const [slug, setSlug] = useState(() => startSlug(bounties, initialSlug))
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [preset, setPreset] = useState<number | null>(FUND_AMOUNTS[1] ?? null)
  const [custom, setCustom] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const amount = dollars(preset, custom)
  const shown = shownDollars(amount)
  const open = mode === 'open'
  const named = open ? bounties.find((b) => b.slug === slug)?.title : title.trim()
  const chosen = open ? slug !== '' : title.trim().length > 0
  const ready = amount !== null && amount >= 1 && chosen

  async function submit() {
    setLoading(true)
    setError('')
    try {
      await goToCheckout(
        open ? { slug, amount } : { title: title.trim(), details: details.trim(), amount },
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
      setLoading(false)
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className={box}>
        <ModeSwitch mode={mode} onMode={setMode} noOpen={bounties.length === 0} />

        {open ? (
          <BountySelect bounties={bounties} slug={slug} onSlug={setSlug} />
        ) : (
          <NewBountyFields
            title={title}
            onTitle={setTitle}
            details={details}
            onDetails={setDetails}
          />
        )}

        <AmountField
          preset={preset}
          custom={custom}
          onPreset={(a) => {
            setPreset(a)
            setCustom('')
          }}
          onCustom={(v) => {
            setCustom(v)
            setPreset(null)
          }}
        />

        {error !== '' && (
          <div className={`${errorBoxClass} mt-5`} role="alert">
            <p className="font-mono text-sm text-t-accent-alt">{error}</p>
          </div>
        )}

        <Button
          variant="primary"
          block
          className="mt-7"
          disabled={loading || !ready}
          onClick={() => void submit()}
        >
          {loading ? 'Opening checkout…' : fundLabel(shown)}
        </Button>
        <p className="mt-3.5 text-center font-mono text-[0.78rem] text-t-surface/50">
          {PAY_NOTE[mode]}
        </p>
      </div>

      <ChainPreview mode={mode} named={named} shown={shown} />
    </div>
  )
}

function BountySelect({
  bounties,
  slug,
  onSlug,
}: {
  bounties: { slug: string; title: string }[]
  slug: string
  onSlug: (slug: string) => void
}) {
  return (
    <label className="block">
      <span className={labelClass}>bounty</span>
      <select value={slug} onChange={(e) => onSlug(e.target.value)} className={fieldClass}>
        {bounties.map((b) => (
          <option key={b.slug} value={b.slug}>
            {b.title}
          </option>
        ))}
      </select>
    </label>
  )
}

function ModeSwitch({
  mode,
  onMode,
  noOpen,
}: {
  mode: Mode
  onMode: (mode: Mode) => void
  /** no open bounty to back */
  noOpen: boolean
}) {
  return (
    <div
      role="radiogroup"
      aria-label="What to fund"
      className="mb-7 grid grid-cols-2 border-[1.5px] border-t-surface/25"
    >
      {MODES.map(([m, label]) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={mode === m}
          disabled={m === 'open' && noOpen}
          onClick={() => onMode(m)}
          className={`h-12 cursor-pointer font-mono text-[0.9rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            mode === m ? 'bg-t-surface text-t-dark' : 'text-t-surface/65 hover:text-t-surface'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function NewBountyFields({
  title,
  onTitle,
  details,
  onDetails,
}: {
  title: string
  onTitle: (title: string) => void
  details: string
  onDetails: (details: string) => void
}) {
  return (
    <>
      <label className="block">
        <span className={labelClass}>what should get done?</span>
        <input
          value={title}
          onChange={(e) => onTitle(e.target.value)}
          maxLength={120}
          placeholder="Get the corner cafe to accept bitcoin"
          className={fieldClass}
        />
      </label>
      <label className="mt-5 block">
        <span className={labelClass}>any details (optional)</span>
        <textarea
          value={details}
          onChange={(e) => onDetails(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="Who to talk to, what counts as done…"
          className={`${fieldClass} resize-y`}
        />
      </label>
    </>
  )
}

function AmountField({
  preset,
  custom,
  onPreset,
  onCustom,
}: {
  preset: number | null
  custom: string
  onPreset: (amount: number) => void
  onCustom: (value: string) => void
}) {
  return (
    <div className="mt-6">
      <span className={labelClass}>amount</span>
      <div className="grid grid-cols-4 gap-2">
        {FUND_AMOUNTS.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={preset === a}
            onClick={() => onPreset(a)}
            className={`cursor-pointer border-[1.5px] py-3 font-mono text-[1rem] font-semibold transition-colors ${
              preset === a
                ? 'border-t-accent bg-t-accent/10 text-t-accent'
                : 'border-t-surface/25 text-t-surface hover:border-t-surface/60'
            }`}
          >
            ${a}
          </button>
        ))}
      </div>
      <div className="relative mt-2">
        <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-mono text-t-surface/50">
          $
        </span>
        <input
          inputMode="decimal"
          value={custom}
          onChange={(e) => onCustom(e.target.value.replace(/[^\d.]/g, ''))}
          placeholder="custom amount"
          aria-label="Custom amount in dollars"
          className={`${fieldClass} pl-9`}
        />
      </div>
    </div>
  )
}

/** What the chain will show for this funding, as the form changes. */
function ChainPreview({
  mode,
  named,
  shown,
}: {
  mode: Mode
  named: string | undefined
  shown: number | null
}) {
  const rows = mode === 'open' ? OPEN_ROWS : NEW_ROWS
  const fallbackName = mode === 'open' ? 'the bounty' : 'your bounty'
  return (
    <div className={box}>
      <p className="mb-5 font-mono text-[0.8rem] text-t-surface/55">what the chain will show</p>
      <div className="relative h-8 bg-t-accent">
        <span
          aria-hidden
          className="absolute inset-x-2 top-1/2 border-t-2 border-dotted border-t-dark/45"
        />
      </div>
      <div className="mt-3 flex justify-between gap-6 font-mono">
        <div>
          <b className="block text-[0.95rem]">your name</b>
          <span className="text-[0.8rem] text-t-surface/55">
            patron{shown !== null ? ` · $${shown}` : ''}
          </span>
        </div>
        <div className="min-w-0 text-right">
          <b className="block text-[0.95rem] break-words lowercase">
            ⚡ {hasText(named) ? named : fallbackName}
          </b>
          <span className="text-[0.8rem] text-t-surface/55">
            {mode === 'open' ? 'each payout it funds' : 'when someone does it'}
          </span>
        </div>
      </div>
      <dl className="mt-7">
        {rows.map(([k, v]) => (
          <div
            key={k}
            className="grid gap-1 border-t border-t-surface/[0.08] py-3.5 sm:grid-cols-[9.5rem_1fr] sm:gap-4"
          >
            <dt className="font-mono text-[0.82rem] text-t-surface/55">{k}</dt>
            <dd className="font-sans text-[1rem] leading-relaxed">{v}</dd>
          </div>
        ))}
      </dl>
      {config.donations.enabled && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4 border-t border-t-surface/[0.08] pt-5">
          <span className="font-sans text-[1rem] text-t-surface/70">
            Give monthly to keep the board funded.
          </span>
          <ButtonLink href="/donate" variant="secondary" size="sm">
            Become a Patron
          </ButtonLink>
        </div>
      )}
    </div>
  )
}
