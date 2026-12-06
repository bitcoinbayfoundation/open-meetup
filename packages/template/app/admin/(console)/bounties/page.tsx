import Link from 'next/link'
import { requireAdmin } from '@/lib/require-admin'
import { getAllBounties } from '@/lib/portal/bounties'
import { getClaimCounts, listClaims } from '@/lib/portal/claims'
import {
  awardLabel,
  CLAIM_STATUS_LABELS,
  trackLabel,
  type ClaimStatus,
  OWED,
} from '@/lib/portal/config'
import { ageLabel, PageShell, SectionHeading, StatusPill, ghostButton, primaryButton } from './ui'
import { shortNpub } from '@/lib/portal/npub'
import { hasText } from '@/lib/text'
import { requirePortal } from '@/lib/portal/enabled'

const FILTERS: { id: string; label: string; statuses: ClaimStatus[] }[] = [
  { id: 'owed', label: 'owed', statuses: OWED },
  { id: 'in_review', label: 'in review', statuses: ['in_review'] },
  { id: 'needs_info', label: 'needs info', statuses: ['needs_info'] },
  { id: 'claimed', label: 'claimed', statuses: ['claimed'] },
  { id: 'paid', label: 'paid', statuses: ['paid'] },
  { id: 'closed', label: 'closed / expired', statuses: ['closed', 'expired'] },
]

type ClaimItem = Awaited<ReturnType<typeof listClaims>>[number]
type BountyItem = Awaited<ReturnType<typeof getAllBounties>>[number]

const rowClass =
  'flex flex-wrap items-center gap-4 border border-t-surface/20 p-4 transition-colors hover:border-t-surface/30'

function FilterTabs({
  active,
  counts,
}: {
  active: (typeof FILTERS)[number]
  counts: Record<ClaimStatus, number>
}) {
  const countFor = (f: (typeof FILTERS)[number]) => f.statuses.reduce((n, s) => n + counts[s], 0)
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {FILTERS.map((f) => (
        <Link
          key={f.id}
          href={f.id === FILTERS[0].id ? '/admin/bounties' : `/admin/bounties?filter=${f.id}`}
          className={`border px-3 py-1 font-mono text-[0.68rem] lowercase transition-colors ${
            f.id === active.id
              ? 'border-t-accent text-t-accent'
              : 'border-t-surface/20 text-t-surface/55 hover:border-t-surface/40'
          }`}
        >
          {f.label} <span className="text-t-surface/40">{countFor(f)}</span>
        </Link>
      ))}
    </div>
  )
}

function ClaimRow({ c }: { c: ClaimItem }) {
  return (
    <div className={rowClass}>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-3">
          <h3 className="truncate font-mono font-bold text-t-surface">{c.bounty_title}</h3>
          <StatusPill status={c.status} label={CLAIM_STATUS_LABELS[c.status].toLowerCase()} />
        </div>
        <p className="truncate font-mono text-[0.65rem] text-t-surface/55">
          {[
            `${c.name} (${shortNpub(c.pubkey)})`,
            hasText(c.merchant) ? `merchant: ${c.merchant.split('\n')[0]}` : null,
            trackLabel(c.bounty_track).toLowerCase(),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <span
        className="shrink-0 font-mono text-[0.65rem] text-t-surface/55"
        title="Time since submitted"
      >
        {ageLabel(c.submitted_at ?? c.created_at)} old
      </span>
      <Link href={`/admin/bounties/claims/${c.id}`} className={`${ghostButton} shrink-0`}>
        review
      </Link>
    </div>
  )
}

function BountyRow({ b }: { b: BountyItem }) {
  return (
    <div className={rowClass}>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-3">
          <h3 className="truncate font-mono font-bold text-t-surface">{b.title}</h3>
          <StatusPill status={b.status} />
        </div>
        <p className="truncate font-mono text-[0.65rem] text-t-surface/55">
          {[
            trackLabel(b.track).toLowerCase(),
            awardLabel(b),
            b.spots === null
              ? `${b.taken - b.paid} active, unlimited spots`
              : `${b.taken} / ${b.spots} spots taken`,
            b.in_review > 0 ? `${b.in_review} in review` : null,
            `${b.paid} paid`,
            hasText(b.funded_by) ? `funded by ${b.funded_by}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {b.status === 'open' && (
          <Link
            href={`/bounties/${b.slug}`}
            target="_blank"
            className="font-mono text-[0.68rem] text-t-surface/55 lowercase transition-colors hover:text-t-accent"
          >
            view
          </Link>
        )}
        <Link href={`/admin/bounties/${b.id}/edit`} className={ghostButton}>
          edit
        </Link>
      </div>
    </div>
  )
}

export default async function AdminBountiesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  requirePortal()
  await requireAdmin()
  const { filter } = await searchParams
  const active = FILTERS.find((f) => f.id === filter) ?? FILTERS[0]

  const [counts, claims, bounties] = await Promise.all([
    getClaimCounts(),
    listClaims({ statuses: active.statuses }),
    getAllBounties(),
  ])

  return (
    <PageShell
      prompt="ls ./bounties"
      title="bounties"
      section="claims"
      actions={
        <Link href="/admin/bounties/new" className={`${primaryButton} shrink-0`}>
          new bounty
        </Link>
      }
    >
      <section className="mb-16">
        <SectionHeading aside={`${counts.in_review} waiting for review`}>claims</SectionHeading>
        <FilterTabs active={active} counts={counts} />
        {claims.length === 0 ? (
          <p className="font-mono text-[0.7rem] text-t-surface/45">no claims here.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {claims.map((c) => (
              <ClaimRow key={c.id} c={c} />
            ))}
          </div>
        )}
      </section>

      <section id="bounties" className="scroll-mt-32">
        <SectionHeading aside={`${bounties.length} total`}>bounty list</SectionHeading>
        {bounties.length === 0 ? (
          <p className="font-mono text-[0.7rem] text-t-surface/45">no bounties yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {bounties.map((b) => (
              <BountyRow key={b.id} b={b} />
            ))}
          </div>
        )}
      </section>
    </PageShell>
  )
}
