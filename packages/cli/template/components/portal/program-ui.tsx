import type { ReactNode } from 'react'
import { hasContent } from './content'
import { Box } from './explorer-ui'

/**
 * The pages about the program (how it works, fund a bounty, Node Leads):
 * the explorer's look without the chain, since they're for reading. A small
 * title row, then sections of boxes.
 */

export function ProgramPage({
  title,
  aside,
  children,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="min-h-screen bg-t-dark pt-28 text-t-surface lg:pt-36">
      <div className="mx-auto max-w-[1180px] px-4 pb-28 sm:px-10">
        <header className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h1 className="font-mono text-[1.8rem] leading-tight font-semibold tracking-[-0.02em] lowercase">
            {title}
          </h1>
          {hasContent(aside) && (
            <p className="font-mono text-[0.85rem] text-t-surface/55">{aside}</p>
          )}
        </header>
        {children}
      </div>
    </main>
  )
}

export function ProgramSection({
  id,
  title,
  aside,
  children,
}: {
  id?: string
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section id={id} className="mt-12 scroll-mt-28">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="font-mono text-[1.15rem] font-semibold lowercase">{title}</h2>
        {hasContent(aside) && <p className="font-mono text-[0.8rem] text-t-surface/55">{aside}</p>}
      </div>
      {children}
    </section>
  )
}

/** Label and prose, a row each: the explorer's details box, for sentences. */
export function ProseRows({ rows }: { rows: [label: ReactNode, value: ReactNode][] }) {
  return (
    <Box className="!px-6 sm:!px-8">
      <dl>
        {rows.map(([k, v], i) => (
          <div
            key={i}
            className="grid gap-1.5 border-t border-t-surface/[0.08] py-4 first:border-t-0 sm:grid-cols-[13rem_1fr] sm:gap-6"
          >
            <dt className="font-mono text-[0.85rem] text-t-surface/55">{k}</dt>
            <dd className="font-sans text-[1.02rem] leading-relaxed text-t-surface/90">{v}</dd>
          </div>
        ))}
      </dl>
    </Box>
  )
}
