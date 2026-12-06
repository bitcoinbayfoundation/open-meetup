import { genMetadata } from '@/lib/og'
import {
  getLedger,
  getLedgerTotals,
  getQuarterLeaders,
  getTopSupporters,
  type LedgerRow,
  type QuarterLeader,
  type Supporter,
} from '@/lib/portal/ledger'
import { quarterLabel } from '@/lib/portal/db-utils'
import { TRACKS, formatSats, trackLabel } from '@/lib/portal/config'
import {
  Card,
  EmptyState,
  PageHeader,
  PortalPage,
  SectionTitle,
  TableWrap,
  tdClass,
  thClass,
} from '@/components/portal/ui'
import { requirePortal } from '@/lib/portal/enabled'
import config from '@/site.config'

export const revalidate = 60

export const metadata = genMetadata({
  title: `The Ledger | ${config.org.name}`,
  description: `Every verified contribution to ${config.org.shortName}, in the open. Time and treasure, side by side.`,
  path: '/ledger',
})

function formatDay(date: string): string {
  const d = new Date(`${date.slice(0, 10)}T12:00:00Z`)
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function LedgerTable({ ledger }: { ledger: LedgerRow[] }) {
  return (
    <section className="mb-20">
      {ledger.length === 0 ? (
        <EmptyState>The ledger starts with the first paid bounty. It could be yours.</EmptyState>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={thClass}>Date</th>
              <th className={thClass}>Contributor</th>
              <th className={thClass}>What</th>
              <th className={thClass}>Track</th>
              <th className={`${thClass} text-right`}>Sats</th>
            </tr>
          </thead>
          <tbody>
            {ledger.map((r) => (
              <tr key={`${r.source}-${r.id}`}>
                <td className={`${tdClass} whitespace-nowrap`}>{formatDay(r.date)}</td>
                <td className={tdClass}>{r.contributor}</td>
                <td className={tdClass}>{r.what}</td>
                <td className={`${tdClass} whitespace-nowrap`}>
                  {r.track !== null ? trackLabel(r.track) : '-'}
                </td>
                <td className={`${tdClass} text-right whitespace-nowrap text-t-accent`}>
                  {r.sats !== null ? formatSats(r.sats) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </section>
  )
}

function QuarterLeaders({
  byTrack,
}: {
  byTrack: { id: string; label: string; leaders: QuarterLeader[] }[]
}) {
  return (
    <section className="mb-20">
      <SectionTitle sub="Top contributors by track. Resets every quarter so a new name can take it.">
        {`this_quarter (${quarterLabel()})`}
      </SectionTitle>
      {byTrack.length === 0 ? (
        <EmptyState>No paid bounties yet this quarter. The board is wide open.</EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {byTrack.map((g) => (
            <Card key={g.id}>
              <h3 className="mb-4 font-mono text-lg font-semibold text-t-surface">{g.label}</h3>
              <ol className="flex flex-col gap-3">
                {g.leaders.map((l, i) => (
                  <li
                    key={`${l.contributor}-${l.bounties}-${l.sats}`}
                    className="flex items-baseline justify-between gap-4 font-mono text-sm"
                  >
                    <span className="text-t-surface/90">
                      <span className="mr-2 text-t-accent">{i + 1}.</span>
                      {l.contributor}
                    </span>
                    <span className="text-xs whitespace-nowrap text-t-surface/60">
                      {l.bounties} {l.bounties === 1 ? 'bounty' : 'bounties'} · {formatSats(l.sats)}{' '}
                      sats
                    </span>
                  </li>
                ))}
              </ol>
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}

function TopSupporters({ supporters }: { supporters: Supporter[] }) {
  return (
    <section>
      <SectionTitle sub="Our top five monthly supporters, by choice. Use your name, a handle, or stay off the board entirely. Thank you.">
        top_supporters
      </SectionTitle>
      {supporters.length === 0 ? (
        <EmptyState>Supporters who opt in appear here.</EmptyState>
      ) : (
        <Card>
          <ol className="flex flex-col gap-3">
            {supporters.map((s, i) => (
              <li key={s.id} className="font-mono text-sm text-t-surface/90">
                <span className="mr-2 text-t-accent">{i + 1}.</span>
                {s.display_name}
              </li>
            ))}
          </ol>
        </Card>
      )}
      <p className="mt-4 font-mono text-xs text-t-surface/60">
        Opt-in only. Want to be listed? Reply to any newsletter.
      </p>
    </section>
  )
}

export default async function LedgerPage() {
  requirePortal()
  const [ledger, totals, leaders, supporters] = await Promise.all([
    getLedger(),
    getLedgerTotals(),
    getQuarterLeaders(),
    getTopSupporters(),
  ])

  const byTrack = TRACKS.map((t) => ({
    id: t.id,
    label: t.label,
    leaders: leaders.filter((l) => l.track === t.id),
  })).filter((g) => g.leaders.length > 0)

  return (
    <PortalPage>
      <PageHeader script="ledger" title="The ledger">
        <p>
          Every verified contribution to {config.org.shortName}, in the open. Time and treasure,
          side by side.
        </p>
      </PageHeader>

      {ledger.length > 0 && (
        <div className="mb-10 grid gap-4 sm:grid-cols-3">
          {[
            ['Paid bounties', formatSats(totals.paid_bounties)],
            ['Sats paid', formatSats(totals.sats_paid)],
            ['Contributors', formatSats(totals.contributors)],
          ].map(([label, value]) => (
            <Card key={label}>
              <p className="font-mono text-[0.65rem] tracking-widest text-t-surface/60 uppercase">
                {label}
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-t-accent">{value}</p>
            </Card>
          ))}
        </div>
      )}

      <LedgerTable ledger={ledger} />

      <QuarterLeaders byTrack={byTrack} />

      <TopSupporters supporters={supporters} />
    </PortalPage>
  )
}
