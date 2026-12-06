import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { requireAdmin } from '@/lib/require-admin'
import { hasText } from '@/lib/text'
import { hasContent } from '@/components/portal/content'
import { isUuid } from '@/lib/bounty-api'
import {
  getClaimById,
  getClaimantHistory,
  getClaimEvents,
  getMerchantMatches,
  type ClaimEvent,
  type ClaimWithBounty,
  type ProofFile,
} from '@/lib/portal/claims'
import {
  awardLabel,
  CLAIM_STATUS_LABELS,
  formatSats,
  PAYOUT_ABSENT_AFTER_S,
  trackLabel,
  trackVerifier,
  type ClaimStatus,
} from '@/lib/portal/config'
import { npubOf, shortNpub } from '@/lib/portal/npub'
import { getAttempts, settleClaim, type Attempt } from '@/lib/portal/payout'
import { formatDateTime, ageLabel } from '../../ui'
import ReviewPanel from './review-panel'
import { requirePortal } from '@/lib/portal/enabled'

function isHttp(url: string): boolean {
  try {
    const p = new URL(url).protocol
    return p === 'https:' || p === 'http:'
  } catch {
    return false
  }
}

/* ── the claim's road to paid, drawn as the explorer draws blocks ── */

const STAGES = [
  { label: 'claimed', at: ['claimed'] },
  { label: 'in review', at: ['in_review', 'needs_info'] },
  { label: 'paying', at: ['approved', 'paying'] },
  { label: 'paid', at: ['paid'] },
] as const

const STAGE_NOTE: Partial<Record<ClaimStatus, string>> = {
  needs_info: 'waiting on the claimant',
  approved: 'approved, not paid yet',
  closed: 'closed',
  expired: 'hold expired with no proof',
}

function stageClass(here: boolean, done: boolean): string {
  if (here) return 'bg-t-accent font-semibold text-t-dark'
  if (done) return 'bg-t-primary text-t-surface/85'
  return 'border border-dashed border-t-surface/15 text-t-surface/35'
}

function Track({ status }: { status: ClaimStatus }) {
  const stopped = status === 'closed' || status === 'expired'
  const current = STAGES.findIndex((s) => (s.at as readonly string[]).includes(status))
  return (
    <div className="mb-8">
      <ol className="grid grid-cols-4 gap-1.5" aria-label="claim progress">
        {STAGES.map((s, i) => {
          const done = !stopped && i < current
          const here = !stopped && i === current
          return (
            <li
              key={s.label}
              aria-current={here ? 'step' : undefined}
              className={`flex h-11 items-center justify-between px-3 font-mono text-[0.7rem] lowercase ${stageClass(here, done)}`}
            >
              <span>{s.label}</span>
              {done && <span aria-hidden>✓</span>}
            </li>
          )
        })}
      </ol>
      {hasText(STAGE_NOTE[status]) && (
        <p
          className={`mt-2 font-mono text-[0.7rem] ${stopped ? 'text-t-surface/50' : 'text-t-warm'}`}
        >
          {stopped ? '■ ' : '● '}
          {STAGE_NOTE[status]}
        </p>
      )}
    </div>
  )
}

function Block({
  title,
  aside,
  children,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="border border-t-surface/12 bg-t-dark-alt/60">
      <header className="flex items-baseline justify-between gap-3 border-b border-t-surface/10 px-5 py-3">
        <h2 className="font-mono text-[0.78rem] font-semibold tracking-[0.02em] text-t-surface lowercase">
          {title}
        </h2>
        {hasContent(aside) && (
          <span className="font-mono text-[0.65rem] text-t-surface/45">{aside}</span>
        )}
      </header>
      <div className="px-5 py-4">{children}</div>
    </section>
  )
}

const isImage = (f: ProofFile) => f.type.startsWith('image/')

function LeadImage({ file }: { file: ProofFile }) {
  return (
    <a
      href={file.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group block border border-t-surface/15 bg-t-dark"
      title={file.name}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={file.url} alt={file.name} className="max-h-[460px] w-full object-contain" />
      <span className="block border-t border-t-surface/10 px-3 py-1.5 font-mono text-[0.65rem] text-t-surface/50 group-hover:text-t-accent">
        {file.name} · open full size ↗
      </span>
    </a>
  )
}

function Thumbnails({ files }: { files: ProofFile[] }) {
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
      {files.map((f) => (
        <a
          key={f.url}
          href={f.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block aspect-square border border-t-surface/15 hover:border-t-accent/60"
          title={f.name}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f.url} alt={f.name} className="size-full object-cover" />
        </a>
      ))}
    </div>
  )
}

function ProofLinks({ files, links }: { files: ProofFile[]; links: string[] }) {
  const items = [
    ...files.map((f) => ({ href: f.url, label: f.name !== '' ? f.name : f.url })),
    ...links.map((l) => ({ href: l, label: l })),
  ]
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((l) => (
        <li key={l.href} className="font-mono text-[0.75rem] break-all">
          {isHttp(l.href) ? (
            <a
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-t-highlight hover:text-t-accent"
            >
              ↗ {l.label}
            </a>
          ) : (
            <span className="text-t-surface/70">{l.label}</span>
          )}
        </li>
      ))}
    </ul>
  )
}

function Proof({ claim }: { claim: ClaimWithBounty }) {
  const images = claim.proof_files.filter((f) => isImage(f) && isHttp(f.url))
  const files = claim.proof_files.filter((f) => !isImage(f) && isHttp(f.url))
  const links = claim.proof_links
  const count = claim.proof_files.length + links.length
  if (count === 0) {
    return (
      <Block title="proof">
        <p className="font-mono text-[0.75rem] text-t-surface/55">
          {claim.status === 'claimed'
            ? `Nothing yet. The hold ends ${formatDateTime(claim.hold_expires_at)}.`
            : 'Nothing attached.'}
        </p>
      </Block>
    )
  }
  const lead = images.at(0)
  const rest = images.slice(1)
  return (
    <Block title="proof" aside={`${count} item${count === 1 ? '' : 's'}`}>
      <div className="flex flex-col gap-4">
        {lead !== undefined && <LeadImage file={lead} />}
        {rest.length > 0 && <Thumbnails files={rest} />}
        {(files.length > 0 || links.length > 0) && <ProofLinks files={files} links={links} />}
      </div>
    </Block>
  )
}

function OtherClaim({ c }: { c: ClaimWithBounty }) {
  return (
    <li>
      <Link
        href={`/admin/bounties/claims/${c.id}`}
        className="grid grid-cols-[1fr_auto] gap-x-3 py-1.5 font-mono text-[0.72rem] hover:text-t-accent"
      >
        <span className="truncate text-t-surface/85">{c.bounty_title}</span>
        <span className="text-t-surface/50">{CLAIM_STATUS_LABELS[c.status].toLowerCase()}</span>
      </Link>
    </li>
  )
}

function eventTone(action: string): string {
  if (action === 'dm_failed' || action === 'pay_failed') return 'font-semibold text-t-accent-alt'
  if (action === 'paid') return 'font-semibold text-t-accent'
  return 'text-t-surface'
}

function TimelineEvent({ e }: { e: ClaimEvent }) {
  const bad = e.action === 'dm_failed' || e.action === 'pay_failed'
  return (
    <li
      className={`grid grid-cols-[88px_1fr] gap-x-3 border-t border-t-surface/8 py-2 first:border-t-0 ${e.actor === 'system' && !bad ? 'opacity-60' : ''}`}
    >
      <time
        className="font-mono text-[0.65rem] text-t-surface/45"
        dateTime={e.created_at}
        title={formatDateTime(e.created_at)}
      >
        {ageLabel(e.created_at)} ago
      </time>
      <div className="min-w-0">
        <p className="font-mono text-[0.72rem]">
          <span className={eventTone(e.action)}>{e.action.replace(/_/g, ' ')}</span>
          <span className="text-t-surface/45"> · {e.actor}</span>
        </p>
        {hasText(e.note) && (
          <p className="mt-0.5 font-mono text-[0.68rem] break-words whitespace-pre-wrap text-t-surface/60">
            {e.note}
          </p>
        )}
      </div>
    </li>
  )
}

/** Newest first. System lines (DMs and the like) sit back; people's actions read first. */
function Timeline({ events }: { events: ClaimEvent[] }) {
  return (
    <Block title="timeline" aside={`${events.length} event${events.length === 1 ? '' : 's'}`}>
      {events.length === 0 ? (
        <p className="font-mono text-[0.72rem] text-t-surface/45">No events.</p>
      ) : (
        <ol className="flex flex-col">
          {events.toReversed().map((e) => (
            <TimelineEvent key={e.id} e={e} />
          ))}
        </ol>
      )}
    </Block>
  )
}

function MerchantMatches({ matches }: { matches: ClaimWithBounty[] }) {
  return (
    <section role="alert" className="border-2 border-t-accent-alt bg-t-accent-alt/10 px-5 py-4">
      <p className="mb-1 font-mono text-[0.8rem] font-semibold text-t-accent-alt lowercase">
        this merchant has {matches.length} other claim{matches.length === 1 ? '' : 's'}
      </p>
      <p className="mb-2 font-mono text-[0.7rem] text-t-surface/70">
        Most bounties pay once per merchant. Check these first.
      </p>
      <ul className="divide-y divide-t-surface/10">
        {matches.map((m) => (
          <OtherClaim key={m.id} c={m} />
        ))}
      </ul>
    </section>
  )
}

function Told({ claim }: { claim: ClaimWithBounty }) {
  return (
    <Block title="what they told us">
      <dl className="flex flex-col gap-3">
        {hasText(claim.merchant) && (
          <div>
            <dt className="font-mono text-[0.62rem] text-t-surface/45 lowercase">merchant</dt>
            <dd className="font-sans text-[0.92rem] whitespace-pre-wrap text-t-surface">
              {claim.merchant}
            </dd>
          </div>
        )}
        {hasText(claim.amount_requested) && (
          <div>
            <dt className="font-mono text-[0.62rem] text-t-surface/45 lowercase">receipt total</dt>
            <dd className="font-mono text-[0.92rem] text-t-surface">${claim.amount_requested}</dd>
          </div>
        )}
        {hasText(claim.notes) && (
          <div>
            <dt className="font-mono text-[0.62rem] text-t-surface/45 lowercase">notes</dt>
            <dd className="font-sans text-[0.92rem] leading-relaxed whitespace-pre-wrap text-t-surface/90">
              {claim.notes}
            </dd>
          </div>
        )}
      </dl>
    </Block>
  )
}

/** The latest payment attempt, in the shape the review panel takes. */
function paymentOf(attempts: Attempt[]) {
  const latest = attempts.at(0)
  if (latest === undefined) return null
  return {
    id: latest.id,
    state: latest.state,
    error: latest.error,
    ageS: latest.age_s,
    failedBy: latest.failed_by,
  }
}

function ClaimHeader({ claim }: { claim: ClaimWithBounty }) {
  return (
    <header className="mb-6">
      <p className="mb-2 font-mono text-[0.68rem] text-t-surface/50 lowercase">
        {trackLabel(claim.bounty_track)} ·{' '}
        {awardLabel({
          award_sats: claim.bounty_award_sats,
          award_is_max: claim.bounty_award_is_max,
        })}{' '}
        · verified by {trackVerifier(claim.bounty_track)}
      </p>
      <h1 className="font-mono text-[clamp(1.6rem,3.4vw,2.4rem)] leading-[1.05] font-bold tracking-[-0.03em] text-t-surface lowercase">
        {claim.bounty_title}
        <span className="text-t-surface/35"> by </span>
        {claim.name}
      </h1>
    </header>
  )
}

function ClaimantBlock({
  claim,
  otherHistory,
}: {
  claim: ClaimWithBounty
  otherHistory: ClaimWithBounty[]
}) {
  const paidBefore = otherHistory.filter((h) => h.status === 'paid').length
  const npub = npubOf(claim.pubkey)
  return (
    <Block
      title="claimant"
      aside={
        hasText(claim.submitted_at) ? `proof ${ageLabel(claim.submitted_at)} ago` : 'no proof yet'
      }
    >
      <p className="font-mono text-[0.9rem] text-t-surface">{claim.name}</p>
      <p className="mt-1 font-mono text-[0.65rem] break-all text-t-surface/50" title={npub}>
        {npub}
      </p>
      <p className="mt-3 font-mono text-[0.7rem] text-t-surface/65">
        {otherHistory.length === 0
          ? 'First claim from this key.'
          : `${otherHistory.length} other claim${otherHistory.length === 1 ? '' : 's'}, ${paidBefore} paid.`}
      </p>
      {otherHistory.length > 0 && (
        <ul className="mt-2 divide-y divide-t-surface/10 border-t border-t-surface/10">
          {otherHistory.slice(0, 6).map((h) => (
            <OtherClaim key={h.id} c={h} />
          ))}
        </ul>
      )}
      {hasText(claim.paid_at) && (
        <p className="mt-3 font-mono text-[0.7rem] text-t-surface/60">
          Paid {formatDateTime(claim.paid_at)}
          {claim.award_sats != null && claim.award_sats !== 0
            ? ` · ${formatSats(claim.award_sats)} sats`
            : ''}
        </p>
      )}
    </Block>
  )
}

export default async function ClaimReviewPage(ctx: { params: Promise<{ id: string }> }) {
  requirePortal()
  await requireAdmin()
  const { id } = await ctx.params
  if (!isUuid(id)) notFound()
  // A payment in flight settles when a reviewer looks
  await settleClaim(id)
  const claim = await getClaimById(id)
  if (!claim) notFound()

  const [events, matches, history, attempts] = await Promise.all([
    getClaimEvents(id),
    getMerchantMatches(claim),
    getClaimantHistory(claim.pubkey),
    getAttempts(id),
  ])
  const otherHistory = history.filter((h) => h.id !== claim.id)
  const told = hasText(claim.merchant) || hasText(claim.amount_requested) || hasText(claim.notes)

  return (
    <main className="flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1280px] px-5 py-8 lg:px-10 lg:py-10">
        <div className="mb-6 flex items-center justify-between gap-4 font-mono text-[0.68rem]">
          <Link href="/admin/bounties" className="text-t-surface/55 hover:text-t-accent">
            ← claims queue
          </Link>
          <span className="text-t-surface/40">claim {claim.id.slice(0, 8)}</span>
        </div>

        <ClaimHeader claim={claim} />

        <Track status={claim.status} />

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="order-2 flex flex-col gap-6 lg:order-1">
            {matches.length > 0 && <MerchantMatches matches={matches} />}

            <Proof claim={claim} />

            {told && <Told claim={claim} />}

            <Timeline events={events} />
          </div>

          <aside className="order-1 flex flex-col gap-6 lg:sticky lg:top-24 lg:order-2">
            <ReviewPanel
              claimId={claim.id}
              status={claim.status}
              bountyTitle={claim.bounty_title}
              bountyAward={claim.bounty_award_sats}
              awardIsMax={claim.bounty_award_is_max}
              defaultSats={claim.award_sats ?? claim.bounty_award_sats}
              recipient={`${claim.name} (${shortNpub(claim.pubkey)})`}
              showOnLedger={claim.show_on_ledger}
              destinationLabel={claim.payout_destination_label}
              destinationRev={claim.payout_destination_rev}
              payment={paymentOf(attempts)}
              absentAfterS={PAYOUT_ABSENT_AFTER_S}
            />

            <ClaimantBlock claim={claim} otherHistory={otherHistory} />
          </aside>
        </div>
      </div>
    </main>
  )
}
