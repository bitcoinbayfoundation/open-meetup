import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { genMetadata } from '@/lib/og'
import { getPublicBountyBySlug, type BoardBounty } from '@/lib/portal/bounties'
import { getBountyClaims, type Block } from '@/lib/portal/explorer'
import config from '@/site.config'
import {
  REVIEW_DAYS,
  TREASURY,
  awardLabel,
  formatSats,
  trackLabel,
  trackVerifier,
} from '@/lib/portal/config'
import { ClaimForm } from '@/components/portal/claim-form'
import { ButtonLink } from '@/components/kit'
import { Flow } from '@/components/portal/flow'
import {
  Back,
  Box,
  Details,
  ExplorerBody,
  Heading,
  StatusBadge,
  TitleRow,
  fundingFor,
  heightLabel,
} from '@/components/portal/explorer-ui'
import { requirePortal } from '@/lib/portal/enabled'

export const revalidate = 30

// No pages at build time: each bounty renders on first visit, then is cached.
export async function generateStaticParams() {
  return []
}

export async function generateMetadata(ctx: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  requirePortal()
  const { slug } = await ctx.params
  const bounty = await getPublicBountyBySlug(slug)
  if (!bounty) return {}
  return genMetadata({
    title: `${bounty.title} | ${config.org.name} Bounties`,
    description: `${bounty.title}: ${awardLabel(bounty)}. ${bounty.description}`.slice(0, 200),
    path: `/bounties/${slug}`,
  })
}

const BLOCKED: Record<string, string> = {
  Claimed: 'Every spot on this bounty is held right now. If a hold ends, it reopens on its own.',
  'In review': 'Every spot on this bounty is in review.',
  Paid: 'This bounty has been paid out.',
  Closed: 'This bounty is closed.',
}

function statusBadge(bounty: BoardBounty, open: boolean): string {
  if (!open) return bounty.board_status.toLowerCase()
  if (bounty.spots === null) return 'open · repeatable'
  return `open · ${Math.max(bounty.spots - bounty.taken, 0)} of ${bounty.spots} spots`
}

/** The status cell of a claim row: its words and colour. */
function claimStatus(c: Block): { text: string; color: string } {
  if (c.kind === 'paid') return { text: `paid ${heightLabel(c.height)}`, color: 'text-t-highlight' }
  if (c.kind === 'review') return { text: 'in review', color: 'text-t-warm' }
  return { text: 'held', color: 'text-t-accent' }
}

function ClaimIt({ bounty, open }: { bounty: BoardBounty; open: boolean }) {
  return (
    <>
      <Heading>claim it</Heading>
      <Box className="py-5">
        <div id="claim" className="scroll-mt-32">
          {open ? (
            <ClaimForm
              slug={bounty.slug}
              asksMerchant={bounty.asks_merchant}
              asksAmount={bounty.asks_amount}
              proofHint={bounty.proof}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="font-mono text-sm text-t-surface/70">
                {BLOCKED[bounty.board_status] ?? 'This bounty is not open.'}
              </p>
              <ButtonLink href="/bounties" variant="secondary" size="sm">
                Other bounties
              </ButtonLink>
            </div>
          )}
        </div>
      </Box>
    </>
  )
}

function ClaimsTable({ claims }: { claims: Block[] }) {
  if (claims.length === 0) return null
  return (
    <>
      <Heading aside={`${claims.length} total`}>claims on this bounty</Heading>
      <table className="w-full border-collapse font-mono text-[0.78rem]">
        <thead>
          <tr className="text-left text-[0.64rem] tracking-[0.1em] text-t-surface/55 uppercase">
            <th className="hidden pb-2 font-medium sm:table-cell">claim</th>
            <th className="pb-2 font-medium">contributor</th>
            <th className="pb-2 text-right font-medium">sats</th>
            <th className="pb-2 text-right font-medium">status</th>
          </tr>
        </thead>
        <tbody>
          {claims.map((c) => (
            <tr
              key={c.id}
              className="relative border-t border-t-surface/10 transition-colors hover:bg-t-surface/5"
            >
              <td className="hidden py-2.5 pr-3 sm:table-cell">
                <span className="text-t-highlight">{c.label}</span>
              </td>
              <td className="max-w-0 truncate py-2.5 pr-3">
                {/* the whole row is the link; on a phone the claim id column is gone, so it lives here */}
                <Link href={c.href} className="after:absolute after:inset-0">
                  {c.who ?? <span className="text-t-surface/45">anonymous</span>}
                </Link>
              </td>
              <td className="py-2.5 text-right whitespace-nowrap">{formatSats(c.sats)}</td>
              <td className={`py-2.5 pl-3 text-right whitespace-nowrap ${claimStatus(c).color}`}>
                {claimStatus(c).text}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

export default async function BountyPage(props: { params: Promise<{ slug: string }> }) {
  requirePortal()
  const { slug } = await props.params
  const [bounty, claims] = await Promise.all([getPublicBountyBySlug(slug), getBountyClaims(slug)])
  if (!bounty) notFound()

  const open = bounty.board_status === 'Open'
  const badge = statusBadge(bounty, open)

  return (
    <>
      <ExplorerBody>
        <Back />
        <TitleRow
          title={bounty.title}
          badge={<StatusBadge kind={open ? 'open' : 'paid'}>{badge}</StatusBadge>}
        />

        <Details
          left={[
            ['award', awardLabel(bounty)],
            ['track', trackLabel(bounty.track).toLowerCase()],
            ['funded by', bounty.funded_by ?? TREASURY.toLowerCase()],
          ]}
          right={[
            ['pays', `about ${REVIEW_DAYS} days after proof`],
            [
              'verified by',
              <Link
                key="v"
                href="/get-involved/node-leads"
                className="underline decoration-t-surface/30 underline-offset-4 hover:text-t-accent"
              >
                {trackVerifier(bounty.track).toLowerCase()}
              </Link>,
            ],
            ['paid so far', `${bounty.paid} times · ${formatSats(bounty.paid_sats)} sats`],
          ]}
        />

        <Heading>flow</Heading>
        <Box>
          <Flow
            inputs={fundingFor(bounty.funded_by, bounty.award_sats)}
            outputs={[
              { label: '⚡ you', sats: bounty.award_sats },
              { label: 'ledger entry', sats: 0 },
            ]}
            live={open}
            label={`${awardLabel(bounty)} from ${bounty.funded_by ?? `the ${TREASURY}`} to you`}
          />
        </Box>
        {open && (
          <div className="mt-3 flex flex-wrap items-center justify-end gap-4">
            <span className="font-mono text-[0.8rem] text-t-surface/55">
              Want your name where the sats come from?
            </span>
            <ButtonLink
              href={`/get-involved/fund?bounty=${bounty.slug}`}
              variant="secondary"
              size="sm"
            >
              Fund this bounty
            </ButtonLink>
          </div>
        )}

        <Heading>the job</Heading>
        <Details
          stacked
          left={[
            [
              'do',
              <span key="d" className="font-sans text-[0.92rem]">
                {bounty.description}
              </span>,
            ],
            [
              'proof',
              <span key="p" className="font-sans text-[0.92rem]">
                {bounty.proof}
              </span>,
            ],
            [
              'rules',
              <span key="r" className="font-sans text-[0.92rem]">
                {bounty.rules}
              </span>,
            ],
          ]}
        />

        <ClaimIt bounty={bounty} open={open} />

        <ClaimsTable claims={claims} />
      </ExplorerBody>
    </>
  )
}
