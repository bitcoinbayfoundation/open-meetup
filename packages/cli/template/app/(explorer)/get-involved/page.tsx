import Link from 'next/link'
import type { ReactNode } from 'react'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { hasText } from '@/lib/text'
import { getExplorer, type Explorer, type FeedRow } from '@/lib/portal/explorer'
import { formatSats } from '@/lib/portal/config'
import { Pool } from '@/components/portal/pool'
import { Box, ExplorerBody, Heading } from '@/components/portal/explorer-ui'
import { ButtonLink } from '@/components/kit'
import { requirePortal } from '@/lib/portal/enabled'

export const revalidate = 30

export const metadata = genMetadata({
  title: `Get Involved | ${config.org.name}`,
  description: `Pick a bounty, do the work, send proof, get paid in Bitcoin. Every paid bounty is a block on ${config.org.shortName}'s public chain.`,
  path: '/get-involved',
})

/**
 * The board: the live state of the bounties under the chain. Numbers first,
 * then the pool, the latest claims, the quarter and who's most active. What
 * the program is and how to join live on their own pages, reached from the
 * "get involved" menu.
 */

const KIND_TEXT: Record<FeedRow['kind'], string> = {
  held: 'text-t-accent',
  review: 'text-t-warm',
  paid: 'text-t-highlight',
}
const KIND_LABEL: Record<FeedRow['kind'], string> = {
  held: 'held',
  review: 'in review',
  paid: 'paid',
}

/** 555,000 -> "555k", 1,250,000 -> "1.25M": a tile's number at a glance. */
function compactSats(sats: number): string {
  if (sats >= 1_000_000) return `${Number((sats / 1_000_000).toFixed(2))}M`
  if (sats >= 10_000) return `${Math.round(sats / 1000)}k`
  return formatSats(sats)
}

function Tile({
  label,
  value,
  unit,
  href,
}: {
  label: string
  value: string | number
  unit?: string
  href?: string
}) {
  const body: ReactNode = (
    <>
      <span className="block font-mono text-[0.8rem] text-t-surface/55">{label}</span>
      <span className="mt-2.5 block font-mono text-[2.1rem] leading-none font-bold tracking-[-0.03em] text-t-surface">
        {value}
        {hasText(unit) && (
          <span className="ml-1.5 text-[0.95rem] font-medium tracking-normal text-t-surface/55">
            {unit}
          </span>
        )}
      </span>
    </>
  )
  // Two to a row on a phone (the last one wide), five in a row from sm up; the 1px gaps are the dividers
  const cell =
    'block bg-[color-mix(in_srgb,var(--theme-primary)_24%,var(--theme-dark))] px-5 py-5 last:col-span-2 sm:px-6 sm:py-6 sm:last:col-span-1'
  return hasText(href) ? (
    <Link href={href} className={`${cell} transition-colors hover:bg-t-surface/[0.04]`}>
      {body}
    </Link>
  ) : (
    <div className={cell}>{body}</div>
  )
}

function LatestClaims({ feed }: { feed: FeedRow[] }) {
  return (
    <section>
      <Heading aside="newest first">latest claims</Heading>
      <Box>
        {feed.length === 0 ? (
          <p className="py-4 font-mono text-[0.88rem] text-t-surface/60">
            No claims yet. The first one is yours.
          </p>
        ) : (
          <ul>
            {feed.map((r) => (
              <li key={r.id} className="border-t border-t-surface/[0.08] first:border-t-0">
                <Link
                  href={r.href}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-3.5 font-mono text-[0.88rem] transition-colors hover:text-t-accent sm:grid-cols-[7.5rem_1fr_auto_auto]"
                >
                  <span className="hidden text-t-highlight sm:block">{r.shortId}</span>
                  <span className="min-w-0 truncate">{r.title}</span>
                  <span className="text-right text-t-surface/85">{formatSats(r.sats)}</span>
                  <span className={`w-[5.5rem] text-right ${KIND_TEXT[r.kind]}`}>
                    {KIND_LABEL[r.kind]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Box>
      <ButtonLink href="/bounties" variant="secondary" size="sm" className="mt-4">
        All bounties
      </ButtonLink>
    </section>
  )
}

function QuarterProgress({ quarter }: { quarter: Explorer['quarter'] }) {
  return (
    <section>
      <Heading aside={`week ${quarter.week} of ${quarter.weeks}`}>
        {quarter.label.toLowerCase()}
      </Heading>
      <Box className="!py-5">
        <div
          className="grid h-3 gap-1"
          style={{ gridTemplateColumns: `repeat(${quarter.weeks}, 1fr)` }}
          aria-label={`Week ${quarter.week} of ${quarter.weeks}`}
        >
          {Array.from({ length: quarter.weeks }, (_, i) => (
            <i key={i} className={weekColor(i + 1, quarter.week)} />
          ))}
        </div>
        <p className="mt-4 font-mono text-[0.88rem] text-t-surface/65">
          {quarter.paid === 0
            ? 'Nothing paid yet this quarter.'
            : `${quarter.paid} bount${quarter.paid === 1 ? 'y' : 'ies'} paid this quarter, to ${quarter.contributors} contributor${quarter.contributors === 1 ? '' : 's'}.`}
        </p>
      </Box>
    </section>
  )
}

function MostActive({ leaders, top }: { leaders: Explorer['leaders']; top: number }) {
  return (
    <section>
      <Heading aside="this quarter">most active</Heading>
      <Box>
        {leaders.length === 0 ? (
          <p className="py-4 font-mono text-[0.88rem] text-t-surface/60">
            Nobody yet. The first paid bounty puts its contributor here.
          </p>
        ) : (
          <ol>
            {leaders.map((l, i) => (
              <li
                key={l.href}
                className="grid grid-cols-[1.5rem_minmax(0,8rem)_1fr_auto] items-center gap-4 border-t border-t-surface/[0.08] py-3.5 font-mono text-[0.88rem] first:border-t-0"
              >
                <span className="text-t-surface/45">{i + 1}</span>
                <Link href={l.href} className="truncate text-t-highlight hover:text-t-surface">
                  {l.name}
                </Link>
                <span className="h-2 bg-t-surface/[0.08]">
                  <span
                    className="block h-2 bg-gradient-to-r from-t-primary to-t-highlight"
                    style={{ width: `${(l.bounties / top) * 100}%` }}
                  />
                </span>
                <span className="text-right text-t-surface/70">
                  {l.bounties} · {compactSats(l.sats)} sats
                </span>
              </li>
            ))}
          </ol>
        )}
      </Box>
    </section>
  )
}

function Tiles({ explorer, poolSats }: { explorer: Explorer; poolSats: number }) {
  const { quarter, counts } = explorer
  return (
    <Box className="!p-0">
      <div className="grid grid-cols-2 gap-px bg-t-surface/[0.08] sm:grid-cols-5">
        <Tile label="open bounties" value={counts.open} href="/bounties" />
        <Tile label="in the pool" value={compactSats(poolSats)} unit="sats" />
        <Tile label="being checked" value={counts.review} />
        <Tile
          label="paid this quarter"
          value={compactSats(quarter.sats)}
          unit="sats"
          href="/ledger"
        />
        <Tile label="contributors" value={quarter.contributors} href="/ledger" />
      </div>
    </Box>
  )
}

/** One week of the quarter bar: done, this one, or still to come. */
function weekColor(week: number, current: number): string {
  if (week < current) return 'bg-t-highlight'
  if (week === current) return 'bg-t-accent'
  return 'bg-t-surface/10'
}

export default async function GetInvolvedPage() {
  requirePortal()
  const explorer = await getExplorer()
  const { quarter, leaders, feed, pending } = explorer
  const top = Math.max(leaders[0]?.bounties ?? 0, 1)
  const poolSats = pending.reduce((sum, b) => sum + b.sats, 0)

  return (
    <ExplorerBody>
      <Tiles explorer={explorer} poolSats={poolSats} />

      <div className="mt-4 grid items-start gap-x-12 lg:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
        <section>
          <Heading aside="everything not paid yet">the pool</Heading>
          <Pool pending={pending} />
          <div className="mt-3.5 flex flex-wrap gap-5 font-mono text-[0.78rem] text-t-surface/55">
            <span>
              <i className="mr-2 inline-block size-2.5 bg-[color-mix(in_srgb,var(--theme-surface)_13%,var(--theme-primary))]" />
              open
            </span>
            <span>
              <i className="mr-2 inline-block size-2.5 bg-t-accent" />
              held
            </span>
            <span>
              <i className="mr-2 inline-block size-2.5 bg-t-warm" />
              in review
            </span>
          </div>
        </section>

        <div>
          <LatestClaims feed={feed} />

          <QuarterProgress quarter={quarter} />

          <MostActive leaders={leaders} top={top} />
        </div>
      </div>
    </ExplorerBody>
  )
}
