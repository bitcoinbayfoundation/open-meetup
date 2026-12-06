import { SITE_TIMEZONE } from '@/lib/datetime'
import type { ReactNode } from 'react'
import Link from 'next/link'
import type { BlockKind, Explorer } from '@/lib/portal/explorer'
import { TREASURY, formatSats } from '@/lib/portal/config'
import config from '@/site.config'
import { hasText } from '@/lib/text'
import { Chain } from './chain'
import { hasContent } from './content'
import s from './explorer.module.css'

/** The chain: the top of every explorer page, like mempool's blocks strip. */
export function ExplorerTop({ explorer }: { explorer: Explorer }) {
  return (
    <>
      <div className="pt-24 lg:pt-32">
        <h1 className="sr-only">{config.org.shortName} bounties</h1>
      </div>
      <Chain pending={explorer.pending} chain={explorer.chain} />
    </>
  )
}

/** Below the chain: the page body, at the explorer's width. */
export function ExplorerBody({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-[1180px] px-4 pt-8 pb-24 sm:px-10">{children}</div>
}

export function Back() {
  return (
    <Link
      href="/get-involved"
      className="mb-4 inline-block font-mono text-[0.74rem] text-t-surface/55 transition-colors hover:text-t-accent"
    >
      ← bounties
    </Link>
  )
}

const BADGE: Record<BlockKind, string> = {
  open: 'bg-[color-mix(in_srgb,var(--theme-surface)_13%,var(--theme-primary))] text-t-surface',
  held: 'bg-t-accent text-t-dark',
  review: 'bg-t-warm text-t-dark',
  paid: 'bg-t-highlight text-t-surface',
}

export function StatusBadge({ kind, children }: { kind: BlockKind; children: ReactNode }) {
  return (
    <span
      className={`px-3 py-1.5 font-mono text-[0.74rem] font-semibold whitespace-nowrap ${BADGE[kind]}`}
    >
      {children}
    </span>
  )
}

/** The page's name and, on the right, its status: the first line of a transaction page. */
export function TitleRow({ title, badge }: { title: string; badge?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <h2 className="font-mono text-[1.7rem] leading-tight font-semibold tracking-[-0.02em] text-t-surface lowercase">
        {title}
      </h2>
      {hasContent(badge) && <span className="ml-auto">{badge}</span>}
    </div>
  )
}

export function Heading({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mt-9 mb-3 flex items-baseline justify-between gap-3">
      <h3 className="font-mono text-[1.1rem] font-semibold text-t-surface lowercase">{children}</h3>
      {hasContent(aside) && (
        <span className="font-mono text-[0.72rem] text-t-surface/55">{aside}</span>
      )}
    </div>
  )
}

export function Box({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`${s.box} ${className}`}>{children}</div>
}

type Row = [label: string, value: ReactNode]

/**
 * Label/value rows, like mempool's transaction details: two columns on a wide
 * screen; one on a phone, label left and value right. `stacked` rows hold
 * prose, so on a phone the value goes under its label instead.
 */
export function Details({
  left,
  right,
  stacked,
}: {
  left: Row[]
  right?: Row[]
  stacked?: boolean
}) {
  const list = (rows: Row[], continues: boolean) => (
    <dl className={continues ? 'border-t border-t-surface/10 md:border-t-0' : ''}>
      {rows.map(([k, v], i) => (
        <div
          key={k}
          className={`py-3 ${i > 0 ? 'border-t border-t-surface/10' : ''} ${
            stacked
              ? 'flex flex-col gap-1.5 sm:grid sm:grid-cols-[9rem_1fr] sm:gap-4'
              : 'grid grid-cols-[auto_1fr] gap-4 sm:grid-cols-[9rem_1fr]'
          }`}
        >
          <dt className="font-mono text-[0.78rem] text-t-surface/55">{k}</dt>
          <dd
            className={`min-w-0 font-mono text-[0.82rem] break-words text-t-surface ${stacked ? '' : 'text-right sm:text-left'}`}
          >
            {v}
          </dd>
        </div>
      ))}
    </dl>
  )
  return (
    <Box>
      <div className={`grid gap-x-10 ${right ? 'md:grid-cols-2' : ''}`}>
        {list(left, false)}
        {right && list(right, true)}
      </div>
    </Box>
  )
}

export interface IoLine {
  label: ReactNode
  note?: string
  sats: number
}

/** Inputs on the left, outputs on the right, the total under them: mempool's transaction box. */
export function InputsOutputs({
  head,
  inputs,
  outputs,
  ledger,
  foot,
}: {
  head?: ReactNode
  inputs: IoLine[]
  outputs: IoLine[]
  ledger: string
  foot: ReactNode
}) {
  const line = (l: IoLine, dot: string, mark: string, key: number) => (
    <div
      key={key}
      className={`${s.row} grid grid-cols-[22px_1fr_auto] items-center gap-3 px-3 py-2 font-mono text-[0.8rem]`}
    >
      <span className={`grid size-[18px] place-items-center text-[11px] font-bold ${dot}`}>
        {mark}
      </span>
      <span className="truncate">
        {l.label}
        {hasText(l.note) ? <span className="text-t-surface/50"> · {l.note}</span> : null}
      </span>
      <span>{formatSats(l.sats)}</span>
    </div>
  )
  return (
    <Box>
      {hasContent(head) && (
        <div className="flex justify-between pt-3 font-mono text-[0.76rem] text-t-surface/55">
          {head}
        </div>
      )}
      <div className="grid items-start gap-2 py-3 md:grid-cols-[1fr_40px_1fr]">
        <div className="grid gap-1.5">
          {inputs.map((l, i) => line(l, 'bg-t-accent text-t-dark', '→', i))}
        </div>
        <div
          className="grid rotate-90 place-items-center pt-1 text-xl text-t-accent md:rotate-0"
          aria-hidden="true"
        >
          ➜
        </div>
        <div className="grid gap-1.5">
          {outputs.map((l, i) => line(l, 'bg-t-accent text-t-dark', '⚡', i))}
          <div
            className={`${s.row} grid grid-cols-[22px_1fr_auto] items-center gap-3 px-3 py-2 font-mono text-[0.8rem] text-t-surface/55`}
          >
            <span className="grid size-[18px] place-items-center bg-t-surface/10 text-[11px]">
              ≡
            </span>
            <span className="truncate">ledger: {ledger}</span>
            <span>0</span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-3 pb-3 font-mono text-[0.86rem] font-semibold">
        {foot}
      </div>
    </Box>
  )
}

/** The sats behind a bounty: a named patron when one funded it, otherwise the treasury. */
export function fundingFor(fundedBy: string | null, sats: number) {
  return [
    hasText(fundedBy)
      ? { label: fundedBy.toLowerCase(), note: 'patron', sats }
      : { label: TREASURY.toLowerCase(), sats },
  ]
}

export function heightLabel(height: number | null): string {
  return height !== null && height !== 0 ? `#${String(height).padStart(4, '0')}` : ''
}

export function dateLabel(iso: string | null): string {
  if (!hasText(iso)) return '–'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: SITE_TIMEZONE,
  })
}
