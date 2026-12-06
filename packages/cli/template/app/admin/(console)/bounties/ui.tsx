import { SITE_TIMEZONE } from '@/lib/datetime'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { hasContent } from '@/components/portal/content'

/** Shared look for the /admin/bounties pages. No hooks, so server and client components can both import it. */

export const inputClass =
  'w-full bg-t-surface/5 border border-t-surface/15 px-4 py-3 text-t-surface placeholder:text-t-surface/40 font-mono text-sm focus:border-t-accent focus:outline-none transition-colors'

export const labelClass = 'block font-mono text-[0.65rem] lowercase text-t-surface/55 mb-1.5'

export const primaryButton =
  'font-mono text-[0.78rem] font-semibold lowercase tracking-[0.06em] bg-t-accent text-t-surface px-8 py-3 hover:bg-t-surface hover:text-t-dark transition-all duration-200 disabled:opacity-50 cursor-pointer'

export const ghostButton =
  'font-mono text-[0.68rem] lowercase border border-t-surface/25 text-t-surface/65 px-3 py-1.5 hover:border-t-accent/40 hover:text-t-accent transition-colors disabled:opacity-50 cursor-pointer'

export const dangerButton =
  'font-mono text-[0.68rem] lowercase border border-t-accent-alt/30 text-t-accent-alt/70 px-3 py-1.5 hover:border-t-accent-alt hover:text-t-accent-alt hover:bg-t-accent-alt/10 transition-colors disabled:opacity-50 cursor-pointer'

const SECTIONS = [
  { id: 'claims', label: 'claims', href: '/admin/bounties' },
  { id: 'bounties', label: 'bounties', href: '/admin/bounties#bounties' },
  { id: 'ledger', label: 'ledger', href: '/admin/bounties/ledger' },
  { id: 'requests', label: 'requests', href: '/admin/bounties/requests' },
] as const

export type Section = (typeof SECTIONS)[number]['id']

export function SubNav({ active }: { active: Section }) {
  return (
    <nav
      aria-label="Bounties sections"
      className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[0.72rem] lowercase"
    >
      {SECTIONS.map((s, i) => (
        <span key={s.id} className="flex items-center gap-3">
          {i > 0 && <span className="text-t-surface/30">·</span>}
          <Link
            href={s.href}
            className={
              active === s.id
                ? 'text-t-accent'
                : 'text-t-surface/65 transition-colors hover:text-t-surface'
            }
          >
            {s.label}
          </Link>
        </span>
      ))}
    </nav>
  )
}

export function PageShell({
  prompt,
  title,
  section,
  width = 'max-w-[1400px]',
  actions,
  children,
}: {
  prompt: string
  title: string
  section?: Section
  width?: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="scanlines flex-1 bg-t-dark text-t-surface">
      <div className={`mx-auto ${width} px-6 py-8 lg:px-12 lg:py-10`}>
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">{prompt}</span>
        </div>
        <div className="mb-6 flex items-start justify-between gap-4">
          <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
            {title}
            <span className="glow text-t-accent">.</span>
          </h1>
          {actions}
        </div>
        {section != null && <SubNav active={section} />}
        {children}
      </div>
    </main>
  )
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="mb-6 border border-t-accent-alt/40 bg-t-accent-alt/10 p-4">
      <p className="font-mono text-sm text-t-accent-alt">{children}</p>
    </div>
  )
}

export function SectionHeading({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-t-surface/15 pb-3">
      <h2 className="font-mono font-bold text-t-surface lowercase">{children}</h2>
      {hasContent(aside) && (
        <span className="font-mono text-[0.65rem] text-t-surface/55">{aside}</span>
      )}
    </div>
  )
}

/* ── Formatting ── */

/** Anything `new Date()` takes: pg hands back a Date or an ISO string. */
type DateInput = string | number | Date

/** pg returns Date objects for timestamptz at runtime; normalise to an ISO string. */
export function iso(v: DateInput): string {
  return new Date(v).toISOString()
}

export function formatDateTime(v: DateInput): string {
  return new Date(v).toLocaleString('en-US', {
    timeZone: SITE_TIMEZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function formatDate(v: DateInput): string {
  return new Date(v).toLocaleDateString('en-US', {
    timeZone: SITE_TIMEZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** "3d", "5h", "12m" */
export function ageLabel(v: DateInput): string {
  const ms = Date.now() - new Date(v).getTime()
  const mins = Math.max(0, Math.floor(ms / 60000))
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 48) return `${hours}h`
  return `${Math.floor(hours / 24)}d`
}

const STATUS_STYLES: Record<string, string> = {
  claimed: 'border-t-highlight/50 text-t-highlight',
  in_review: 'border-t-accent/60 text-t-accent',
  needs_info: 'border-t-warm/60 text-t-warm',
  paid: 'border-green-400/50 text-green-400',
  closed: 'border-t-surface/30 text-t-surface/55',
  expired: 'border-t-surface/30 text-t-surface/55',
  draft: 'border-t-warm/60 text-t-warm',
  open: 'border-green-400/50 text-green-400',
}

export function StatusPill({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={`inline-block shrink-0 border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${
        STATUS_STYLES[status] ?? 'border-t-surface/30 text-t-surface/55'
      }`}
    >
      {label ?? status.replace('_', ' ')}
    </span>
  )
}
