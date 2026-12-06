import { SITE_TIMEZONE } from '@/lib/datetime'
import type { ReactNode } from 'react'
import { hasContent } from './content'

/** Page frame: the standard container. The site nav is the only nav. */
export function PortalPage({
  children,
  narrow = false,
}: {
  children: ReactNode
  narrow?: boolean
}) {
  return (
    <main className="min-h-screen bg-t-dark pt-32 pb-24 lg:pt-44">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
        {/* A size container, so PageHeader's title fits a narrow column too */}
        <div className={`@container ${narrow ? 'max-w-[640px]' : ''}`}>{children}</div>
      </div>
    </main>
  )
}

/**
 * `$ ./script.sh` prompt line plus the big lowercase h1 with a glowing dot.
 * The title scales with its column (cqi), so a long word like
 * "reimbursement" fits the narrow claim pages without breaking mid-word.
 */
export function PageHeader({
  script,
  title,
  children,
}: {
  script: string
  title: string
  children?: ReactNode
}) {
  return (
    <header className="mb-12">
      <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span>
        <span className="text-t-surface/70">./{script}.sh</span>
      </div>
      <h1 className="mb-6 font-mono text-[clamp(2.5rem,7.5cqi,6rem)] leading-[0.9] font-bold tracking-[-0.03em] break-words text-t-surface lowercase">
        {title}
        <span className="glow text-t-accent">.</span>
      </h1>
      {hasContent(children) && (
        <div className="max-w-[720px] text-lg leading-relaxed text-t-surface/70">{children}</div>
      )}
    </header>
  )
}

export function SectionTitle({
  id,
  children,
  sub,
}: {
  id?: string
  children: ReactNode
  sub?: ReactNode
}) {
  return (
    <div className="mb-8">
      <h2
        id={id}
        className="scroll-mt-32 font-mono text-xl font-semibold text-t-accent md:text-2xl"
      >
        {children}
      </h2>
      {hasContent(sub) && (
        <p className="mt-3 max-w-[720px] text-sm leading-relaxed text-t-surface/70">{sub}</p>
      )}
    </div>
  )
}

const PILL_TONES: Record<string, string> = {
  Open: 'border-green-500/50 text-green-400',
  Claimed: 'border-t-warm/50 text-t-warm',
  'In review': 'border-t-highlight/60 text-t-highlight',
  'Needs info': 'border-t-accent/60 text-t-accent',
  Paid: 'border-t-surface/40 text-t-surface',
  Closed: 'border-t-surface/20 text-t-surface/50',
  Expired: 'border-t-surface/20 text-t-surface/50',
}

/** Works for board statuses and claim status labels. */
export function StatusPill({ label }: { label: string }) {
  return (
    <span
      className={`inline-block border px-2 py-0.5 font-mono text-[0.65rem] tracking-widest whitespace-nowrap uppercase ${PILL_TONES[label] ?? PILL_TONES.Closed}`}
    >
      {label}
    </span>
  )
}

export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto border border-t-accent/20 bg-t-dark-alt">
      <table className="w-full min-w-[560px] text-left font-mono text-sm">{children}</table>
    </div>
  )
}

export const thClass =
  'px-4 py-3 text-[0.65rem] uppercase tracking-widest text-t-surface/60 font-normal border-b border-t-accent/20'
export const tdClass = 'px-4 py-3 align-top border-b border-t-surface/5 text-t-surface/85'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`border border-t-accent/30 bg-t-dark-alt p-6 ${className}`}>{children}</div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="border border-t-accent/20 bg-t-dark-alt/50 p-6 font-mono text-sm leading-relaxed text-t-surface/70">
      {children}
    </div>
  )
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: SITE_TIMEZONE,
  })
}
