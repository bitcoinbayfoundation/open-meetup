import { genMetadata } from '@/lib/og'
import { hasText } from '@/lib/text'
import config from '@/site.config'
import { requirePortal } from '@/lib/portal/enabled'
import { MONEY, type FiledYear, type YearSoFar } from '@/lib/portal/financials'
import {
  Card,
  PageHeader,
  PortalPage,
  SectionTitle,
  TableWrap,
  tdClass,
  thClass,
} from '@/components/portal/ui'

export const revalidate = 60

export const metadata = genMetadata({
  title: `Where the Money Goes | ${config.org.name}`,
  description:
    'What your support funds: our annual filing, plus unaudited figures after every quarter.',
  path: '/money',
})

const usd = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US')}`

/** "2026-09-30" -> "Sep 30", without a timezone shift. */
function monthDay(iso: string): string {
  const [, m, d] = iso.split('-').map(Number)
  return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${d}`
}

function Tiles({ items }: { items: { label: string; value: number }[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {items.map((t) => (
        <Card key={t.label}>
          <p className="font-mono text-[0.65rem] tracking-widest text-t-surface/60 uppercase">
            {t.label}
          </p>
          <p className="mt-2 font-mono text-3xl font-bold text-t-accent">{usd(t.value)}</p>
        </Card>
      ))}
    </div>
  )
}

function UnfiledYear({ y, note }: { y: YearSoFar; note?: string }) {
  const end = monthDay(y.through)
  return (
    <section className="mb-16">
      <SectionTitle
        sub={`${y.complete ? 'January through December' : `Through ${end}`}. Unaudited, cash basis. Our annual filing replaces these numbers once it is accepted.`}
      >
        {y.complete ? `${y.year} full year` : `${y.year} so far`}
      </SectionTitle>
      <Tiles
        items={[
          { label: 'Revenue', value: y.revenue },
          { label: 'Expenses', value: y.expenses },
          { label: `Net assets on ${end}`, value: y.netAssetsEnd },
        ]}
      />
      {y.quarters.length > 1 && (
        <div className="mt-6">
          <TableWrap>
            <thead>
              <tr>
                <th className={thClass}>Quarter</th>
                <th className={`${thClass} text-right`}>Revenue</th>
                <th className={`${thClass} text-right`}>Expenses</th>
                <th className={`${thClass} text-right`}>Net assets at quarter end</th>
              </tr>
            </thead>
            <tbody>
              {y.quarters.map((q) => (
                <tr key={q.quarter}>
                  <td className={tdClass}>Q{q.quarter}</td>
                  <td className={`${tdClass} text-right`}>{usd(q.revenue)}</td>
                  <td className={`${tdClass} text-right`}>{usd(q.expenses)}</td>
                  <td className={`${tdClass} text-right`}>{usd(q.netAssetsEnd)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </div>
      )}
      {hasText(note) && (
        <p className="mt-6 max-w-[760px] leading-relaxed text-t-surface/80">{note}</p>
      )}
    </section>
  )
}

function FiledYearSection({ filed, note }: { filed: FiledYear; note?: string }) {
  const categories = filed.categories.toSorted((a, b) => b.percent - a.percent)
  return (
    <>
      <section className="mb-16">
        <SectionTitle>{`${filed.year} (from our annual filing)`}</SectionTitle>
        <Tiles
          items={[
            { label: 'Revenue', value: filed.revenue },
            { label: 'Expenses', value: filed.expenses },
            { label: 'Net assets at year end', value: filed.netAssetsEnd },
          ]}
        />
        {hasText(note) && (
          <p className="mt-6 max-w-[760px] leading-relaxed text-t-surface/80">{note}</p>
        )}
      </section>

      {categories.length > 0 && (
        <section className="mb-16">
          <SectionTitle>{`${filed.year} spend by category`}</SectionTitle>
          <Card>
            <ul className="flex flex-col gap-4">
              {categories.map((c) => (
                <li key={c.label}>
                  <div className="mb-1 flex justify-between font-mono text-sm text-t-surface/90">
                    <span>{c.label}</span>
                    <span className="text-t-accent">{c.percent}%</span>
                  </div>
                  <div className="h-2 bg-t-surface/10">
                    <div
                      className="h-2 bg-t-accent"
                      style={{ width: `${Math.min(c.percent, 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </>
  )
}

/** Where the public filing is, once there is one. */
function FilingNote({ filed }: { filed: FiledYear }) {
  if (hasText(filed.filingUrl))
    return (
      <>
        Our {filed.year} Form {filed.form} is public and{' '}
        <a
          href={filed.filingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-t-accent hover:underline"
        >
          linked here
        </a>
        .
      </>
    )
  return `Our ${filed.year} Form ${filed.form} is a public record. We post a copy here once the IRS accepts it.`
}

export default function MoneyPage() {
  requirePortal()
  const { filed, years, notes } = MONEY
  // Years after the filing with a note but no closed quarter yet
  const waiting = Object.keys(notes)
    .map(Number)
    .filter((yr) => (filed === null || yr > filed.year) && !years.some((y) => y.year === yr))
  const blocks = [
    ...years.map((y) => ({ year: y.year, closed: y })),
    ...waiting.map((yr) => ({ year: yr, closed: null })),
  ].toSorted((a, b) => b.year - a.year)

  return (
    <PortalPage>
      <PageHeader script="money" title="Where the money goes">
        <p>You asked what your support funds. Here it is, updated every quarter.</p>
      </PageHeader>

      {filed === null && blocks.length === 0 && (
        <p className="mb-16 max-w-[760px] leading-relaxed text-t-surface/80">
          Nothing is published yet. Figures post here as each quarter&apos;s books close.
        </p>
      )}

      {blocks.map((b) =>
        b.closed ? (
          <UnfiledYear key={b.year} y={b.closed} note={notes[String(b.year)]} />
        ) : (
          <section key={b.year} className="mb-16 max-w-[760px]">
            <SectionTitle sub="Figures post here as each quarter's books close.">
              {String(b.year)}
            </SectionTitle>
            <p className="leading-relaxed text-t-surface/80">{notes[String(b.year)]}</p>
          </section>
        ),
      )}

      {filed !== null && <FiledYearSection filed={filed} note={notes[String(filed.year)]} />}

      <p className="max-w-[760px] font-mono text-sm leading-relaxed text-t-surface/70">
        {config.org.name} is a {config.legal.nonprofitStatus}.{' '}
        {filed !== null && <FilingNote filed={filed} />}
      </p>
    </PortalPage>
  )
}
