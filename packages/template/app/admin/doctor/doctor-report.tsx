import type { ReactNode } from 'react'
import type { Check, DoctorResult } from '@/lib/doctor'
import { hasText } from '@/lib/text'

const statusIcon = {
  ok: '✓',
  warning: '!',
  error: '✗',
} as const

const statusColor = {
  ok: 'text-green-400 border-green-500/30 bg-green-500/10',
  warning: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  error: 'text-red-400 border-red-500/30 bg-red-500/10',
} as const

const statusBadge = {
  ok: 'border-green-500/30 text-green-400',
  warning: 'border-amber-500/30 text-amber-400',
  error: 'border-red-500/30 text-red-400',
} as const

export default function DoctorReport({ result }: { result: DoctorResult }) {
  const { summary, sections } = result
  return (
    <main className="min-h-screen bg-t-dark px-6 pt-28 pb-24 lg:px-12">
      <div className="mx-auto max-w-[1000px]">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span> ./doctor.sh --diagnose
        </div>
        <h1 className="mb-4 font-mono text-3xl font-bold text-t-surface lowercase">
          doctor<span className="text-t-accent">.</span>
        </h1>
        <p className="mb-8 max-w-[60ch] font-sans text-t-surface/60">
          Site health check. Verifies services, payments, content, brand assets and configuration.
          Each problem links to the guide that fixes it.
        </p>

        <div className="mb-12 grid grid-cols-3 gap-4">
          <div className="border border-green-500/20 bg-green-500/5 p-4">
            <p className="font-mono text-3xl font-bold text-green-400">{summary.ok}</p>
            <p className="mt-1 font-mono text-[0.7rem] text-green-400/70">passing</p>
          </div>
          <div className="border border-amber-500/20 bg-amber-500/5 p-4">
            <p className="font-mono text-3xl font-bold text-amber-400">{summary.warnings}</p>
            <p className="mt-1 font-mono text-[0.7rem] text-amber-400/70">warnings</p>
          </div>
          <div className="border border-red-500/20 bg-red-500/5 p-4">
            <p className="font-mono text-3xl font-bold text-red-400">{summary.errors}</p>
            <p className="mt-1 font-mono text-[0.7rem] text-red-400/70">errors</p>
          </div>
        </div>

        {sections.map((section) => (
          <Section key={section.title} title={section.title} subtitle={section.subtitle}>
            {section.checks.map((check) => (
              <CheckRow key={check.name} check={check} />
            ))}
          </Section>
        ))}
      </div>
    </main>
  )
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <section className="mb-12">
      <div className="mb-6 border-t border-t-surface/10 pt-8">
        <h2 className="font-mono text-lg font-bold text-t-surface lowercase">
          {title}
          <span className="text-t-accent">.</span>
        </h2>
        <p className="mt-1 font-sans text-[0.8rem] text-t-surface/40">{subtitle}</p>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  )
}

function CheckRow({ check }: { check: Check }) {
  return (
    <div className={`border p-4 ${statusColor[check.status]}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 font-mono text-sm font-bold ${statusBadge[check.status]}`}>
          {statusIcon[check.status]}
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-3">
            <p className="font-mono text-[0.85rem] font-semibold text-t-surface">{check.name}</p>
            <span
              className={`border px-1.5 py-0.5 font-mono text-[0.6rem] tracking-wider uppercase ${statusBadge[check.status]}`}
            >
              {check.status}
            </span>
          </div>
          <p className="font-sans text-[0.8rem] leading-relaxed text-t-surface/60">
            {check.description}
          </p>
          {hasText(check.detail) && (
            <p className="mt-1 font-mono text-[0.7rem] text-t-surface/40">{check.detail}</p>
          )}
          {hasText(check.docLink) && (
            <a
              href={check.docLink}
              className="mt-2 inline-block font-mono text-[0.68rem] text-t-accent transition-colors hover:text-t-surface"
            >
              {check.status === 'ok' ? 'read the guide →' : 'view setup guide →'}
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
