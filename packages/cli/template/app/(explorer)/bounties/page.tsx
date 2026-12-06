import Link from 'next/link'
import { genMetadata } from '@/lib/og'
import { hasText } from '@/lib/text'
import { getBoard, type BoardBounty } from '@/lib/portal/bounties'
import config from '@/site.config'
import { TRACKS, formatSats, trackLabel } from '@/lib/portal/config'
import { Back, ExplorerBody, TitleRow } from '@/components/portal/explorer-ui'
import { BountyFilter } from '@/components/portal/bounty-filter'
import { requirePortal } from '@/lib/portal/enabled'

export const revalidate = 30

export const metadata = genMetadata({
  title: `All Bounties | ${config.org.name}`,
  description: `Every ${config.org.shortName} bounty: what it pays, how many spots are open, and how often it has been paid.`,
  path: '/bounties',
})

const FILTERS: Record<string, { label: string; title: string; keep: (b: BoardBounty) => boolean }> =
  {
    open: { label: 'open', title: 'open bounties', keep: (b) => b.board_status === 'Open' },
    held: { label: 'held', title: 'bounties with held claims', keep: (b) => b.claimed > 0 },
    review: { label: 'in review', title: 'bounties in review', keep: (b) => b.in_review > 0 },
    paid: { label: 'paid', title: 'bounties paid out', keep: (b) => b.paid > 0 },
  }

const count = (n: number, cls: string) => (
  <span className={n !== 0 ? cls : 'text-t-surface/30'}>{n !== 0 ? n : '–'}</span>
)

function boardHref(st?: string, tr?: string) {
  const q = new URLSearchParams({
    ...(hasText(st) ? { status: st } : {}),
    ...(hasText(tr) ? { track: tr } : {}),
  }).toString()
  return q !== '' ? `/bounties?${q}` : '/bounties'
}

/** Open spots: closed, unlimited, or how many are left. */
function spotsCell(b: BoardBounty) {
  if (b.status === 'closed') return <span className="text-t-surface/30">closed</span>
  if (b.spots === null) return '∞'
  return Math.max(0, b.spots - b.taken)
}

function BountyRow({ b }: { b: BoardBounty }) {
  return (
    <tr className="relative border-t border-t-surface/10 transition-colors hover:bg-t-surface/5">
      <td className="py-3 pr-3">
        <Link href={`/bounties/${b.slug}`} className="after:absolute after:inset-0">
          {b.title}
        </Link>
        <span className="block text-[0.68rem] text-t-surface/45 md:hidden">
          {trackLabel(b.track).toLowerCase()}
        </span>
      </td>
      <td className="hidden py-3 pr-4 text-t-surface/55 md:table-cell">
        {trackLabel(b.track).toLowerCase()}
      </td>
      <td className="py-3 pl-3 text-right whitespace-nowrap">
        {b.award_is_max ? '≤' : ''}
        {formatSats(b.award_sats)}
      </td>
      <td className="py-3 pl-3 text-right">{spotsCell(b)}</td>
      <td className="hidden py-3 text-right md:table-cell">{count(b.claimed, 'text-t-accent')}</td>
      <td className="hidden py-3 text-right md:table-cell">{count(b.in_review, 'text-t-warm')}</td>
      <td className="py-3 pl-3 text-right">{count(b.paid, 'text-t-highlight')}</td>
      <td className="hidden py-3 text-right md:table-cell">
        {b.paid_sats !== 0 ? formatSats(b.paid_sats) : <span className="text-t-surface/30">–</span>}
      </td>
    </tr>
  )
}

export default async function BountiesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; track?: string }>
}) {
  requirePortal()
  const { status, track } = await searchParams
  const board = await getBoard()
  const filter = hasText(status) ? FILTERS[status] : undefined
  const rows = board.filter(
    (b) => (!filter || filter.keep(b)) && (!hasText(track) || b.track === track),
  )
  const statusOptions = [
    { label: 'any status', href: boardHref(undefined, track), on: !filter },
    ...Object.entries(FILTERS).map(([id, f]) => ({
      label: f.label,
      href: boardHref(id, track),
      on: status === id,
    })),
  ]
  const trackOptions = [
    { label: 'all tracks', href: boardHref(status), on: !hasText(track) },
    ...TRACKS.map((t) => ({
      label: t.label,
      href: boardHref(status, t.id),
      on: track === t.id,
    })),
  ]
  const applied = [
    ...(filter ? [filter.label] : []),
    ...(hasText(track) ? [trackLabel(track).toLowerCase()] : []),
  ]

  return (
    <>
      <ExplorerBody>
        <Back />
        <TitleRow title={filter?.title ?? 'all bounties'} />

        <div className="mb-4 flex items-center justify-between gap-3">
          <span className="font-mono text-[0.74rem] text-t-surface/55">
            {rows.length} {rows.length === 1 ? 'bounty' : 'bounties'}
          </span>
          <BountyFilter status={statusOptions} track={trackOptions} applied={applied} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-mono text-[0.78rem] md:min-w-[720px]">
            <thead>
              <tr className="text-left text-[0.64rem] tracking-[0.1em] text-t-surface/55 uppercase">
                <th className="pb-2 font-medium">bounty</th>
                <th className="hidden pb-2 font-medium md:table-cell">track</th>
                <th className="pb-2 pl-3 text-right font-medium">award</th>
                <th className="pb-2 pl-3 text-right font-medium">
                  <span className="md:hidden">spots</span>
                  <span className="hidden md:inline">open spots</span>
                </th>
                <th className="hidden pb-2 text-right font-medium md:table-cell">held</th>
                <th className="hidden pb-2 text-right font-medium md:table-cell">in review</th>
                <th className="pb-2 pl-3 text-right font-medium">paid</th>
                <th className="hidden pb-2 text-right font-medium md:table-cell">sats paid</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <BountyRow key={b.id} b={b} />
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="py-6 font-mono text-sm text-t-surface/55">Nothing here right now.</p>
          )}
        </div>
      </ExplorerBody>
    </>
  )
}
