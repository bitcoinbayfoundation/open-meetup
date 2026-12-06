import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { getContributor, type BlockKind, type Contributor } from '@/lib/portal/explorer'
import { formatSats } from '@/lib/portal/config'
import {
  Back,
  Box,
  ExplorerBody,
  Heading,
  InputsOutputs,
  StatusBadge,
  TitleRow,
  dateLabel,
  fundingFor,
  heightLabel,
} from '@/components/portal/explorer-ui'
import { requirePortal } from '@/lib/portal/enabled'

export const revalidate = 60

type Params = { params: Promise<{ id: string }> }

export async function generateMetadata(ctx: Params): Promise<Metadata> {
  requirePortal()
  const { id } = await ctx.params
  const person = await getContributor(id)
  if (!person) return {}
  return genMetadata({
    title: `${person.name} | ${config.org.name} Contributors`,
    description: `${person.paid} bounties paid, ${formatSats(person.sats)} sats earned building ${config.org.shortName}.`,
    path: `/contributors/${id}`,
  })
}

/** Cumulative sats over time, as a step line. */
function Earnings({ history }: { history: Contributor['history'] }) {
  if (history.length === 0) return null
  const max = history[history.length - 1].sats
  const n = history.length + 1
  const y = (v: number) => 140 - (v / max) * 120
  let d = 'M 0 140'
  let prev = 0
  history.forEach((h, i) => {
    const x = ((i + 1) / n) * 1000
    d += ` L ${x} ${y(prev)} L ${x} ${y(h.sats)}`
    prev = h.sats
  })
  d += ` L 1000 ${y(prev)}`
  return (
    <svg
      viewBox="0 0 1000 150"
      preserveAspectRatio="none"
      className="my-2 block h-[150px] w-full"
      role="img"
      aria-label="Sats earned over time"
    >
      <defs>
        <linearGradient id="earned" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--theme-accent)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--theme-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L 1000 150 L 0 150 Z`} fill="url(#earned)" />
      <path
        d={d}
        fill="none"
        stroke="var(--theme-accent)"
        strokeWidth={2.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

/** A claim's status in words. Claims are never "open"; the key is there because blocks can be. */
const STATUS: Record<BlockKind, string> = {
  open: 'open',
  held: 'held',
  review: 'in review',
  paid: 'paid',
}

export default async function ContributorPage(props: Params) {
  requirePortal()
  const { id } = await props.params
  const person = await getContributor(id)
  if (!person) notFound()

  return (
    <>
      <ExplorerBody>
        <Back />
        <TitleRow title={person.name} />

        <Box className="pt-2">
          <div className="grid grid-cols-2 md:grid-cols-4">
            {[
              { value: formatSats(person.sats), label: 'sats earned' },
              { value: person.paid, label: 'bounties paid' },
              { value: person.active, label: 'in progress' },
              { value: dateLabel(person.firstPaidAt), label: 'first bounty' },
            ].map(({ value: v, label: k }) => (
              <div key={k} className="py-3">
                <b className="block font-mono text-[1.35rem] font-semibold">{v}</b>
                <span className="font-mono text-[0.72rem] text-t-surface/55">{k}</span>
              </div>
            ))}
          </div>
          <Earnings history={person.history} />
          <p
            className="pb-4 font-mono text-[0.68rem] break-all text-t-surface/45"
            title="their nostr public key"
          >
            {person.id}
          </p>
          {person.badges.length > 0 && (
            <div className="flex flex-wrap gap-2 pb-4">
              {person.badges.map((b) => (
                <span
                  key={b}
                  className="border border-t-surface/15 px-3 py-1 font-mono text-[0.7rem]"
                >
                  <b className="text-t-accent">◆</b> {b.toLowerCase()}
                </span>
              ))}
            </div>
          )}
        </Box>

        <Heading>
          {person.claims.length} claim{person.claims.length === 1 ? '' : 's'}
        </Heading>
        <div className="grid gap-2.5">
          {person.claims.map((c) => (
            <InputsOutputs
              key={c.id}
              head={
                <>
                  <Link href={c.href} className="text-t-highlight hover:text-t-surface">
                    {c.label}
                  </Link>
                  <span>{c.kind === 'paid' ? dateLabel(c.at) : STATUS[c.kind]}</span>
                </>
              }
              inputs={fundingFor(c.fundedBy, c.sats)}
              outputs={[{ label: `${person.name} · lightning`, sats: c.sats }]}
              ledger={c.title}
              foot={
                <>
                  <StatusBadge kind={c.kind}>
                    {c.kind === 'paid' ? `paid · ${heightLabel(c.height)}` : STATUS[c.kind]}
                  </StatusBadge>
                  <span>{formatSats(c.sats)} sats</span>
                </>
              }
            />
          ))}
        </div>
      </ExplorerBody>
    </>
  )
}
