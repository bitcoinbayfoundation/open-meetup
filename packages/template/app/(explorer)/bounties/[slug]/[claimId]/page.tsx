import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { genMetadata } from '@/lib/og'
import config from '@/site.config'
import { hasText } from '@/lib/text'
import { getPublicClaim, type PublicClaim } from '@/lib/portal/explorer'
import { formatSats, trackLabel, trackVerifier } from '@/lib/portal/config'
import { Flow } from '@/components/portal/flow'
import {
  Back,
  Box,
  Details,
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

export const revalidate = 30

type Params = { params: Promise<{ slug: string; claimId: string }> }

export async function generateMetadata(ctx: Params): Promise<Metadata> {
  requirePortal()
  const { slug, claimId } = await ctx.params
  const claim = await getPublicClaim(slug, claimId)
  if (!claim) return {}
  return genMetadata({
    title: `${claim.bounty.title} ${claim.kind === 'paid' ? heightLabel(claim.height) : claim.shortId} | ${config.org.name} Bounties`,
    description: `${formatSats(claim.sats)} sats for ${claim.bounty.title}.`,
    path: `/bounties/${slug}/${claimId}`,
  })
}

const STATUS = { held: 'held', review: 'in review', paid: 'paid' } as const

/** The "paid / status" row of the details table: where the claim is in its life. */
function progressRow(claim: PublicClaim): [string, string] {
  if (claim.kind === 'paid') return ['paid', dateLabel(claim.paidAt)]
  if (claim.kind === 'review') return ['status', 'a node lead is checking the proof']
  return ['status', `held until ${dateLabel(claim.holdUntil)}, waiting on proof`]
}

function ClaimFlow({ claim, who }: { claim: PublicClaim; who: string }) {
  return (
    <div className="hidden sm:block">
      <Heading>flow</Heading>
      <Box>
        <Flow
          inputs={fundingFor(claim.bounty.fundedBy, claim.sats)}
          outputs={[
            { label: `⚡ ${who}`, sats: claim.sats },
            { label: 'ledger entry', sats: 0 },
          ]}
          live={claim.kind !== 'paid'}
          label={`${formatSats(claim.sats)} sats to ${who}`}
        />
      </Box>
    </div>
  )
}

function ProofSummary({ claim }: { claim: PublicClaim }) {
  const sent = claim.proofCount > 0
  return (
    <>
      <Heading
        aside={sent ? `${claim.proofCount} item${claim.proofCount === 1 ? '' : 's'}` : undefined}
      >
        proof
      </Heading>
      <p className="font-mono text-[0.8rem] text-t-surface/60">
        {sent
          ? `Sent ${dateLabel(claim.submittedAt)}. Proof is seen by the claimant and the ${trackLabel(claim.bounty.track)} reviewers.`
          : 'No proof sent yet.'}
      </p>
    </>
  )
}

export default async function ClaimPage(props: Params) {
  requirePortal()
  const { slug, claimId } = await props.params
  const claim = await getPublicClaim(slug, claimId)
  if (!claim) notFound()

  const who = claim.who ?? 'anonymous'
  const paid = claim.kind === 'paid'
  const badge = paid ? `paid · ${heightLabel(claim.height)}` : STATUS[claim.kind]
  const ledger = `${claim.bounty.title}${hasText(claim.merchant) ? `: ${claim.merchant}` : ''}`
  const name = hasText(claim.contributorHref) ? (
    <Link href={claim.contributorHref} className="text-t-highlight hover:text-t-surface">
      {who}
    </Link>
  ) : (
    <span className="text-t-surface/55">anonymous</span>
  )

  return (
    <>
      <ExplorerBody>
        <Back />
        <TitleRow title="claim" badge={<StatusBadge kind={claim.kind}>{badge}</StatusBadge>} />

        <Details
          left={[
            [
              'claim',
              <span key="c" className="text-t-highlight">
                {claim.shortId}
              </span>,
            ],
            [
              'bounty',
              <Link
                key="b"
                href={`/bounties/${slug}`}
                className="text-t-highlight hover:text-t-surface"
              >
                {claim.bounty.title}
              </Link>,
            ],
            ['contributor', name],
            ['claimed', dateLabel(claim.claimedAt)],
          ]}
          right={[
            ['award', `${formatSats(claim.sats)} sats`],
            progressRow(claim),
            [paid ? 'verified by' : 'checked by', trackVerifier(claim.bounty.track).toLowerCase()],
          ]}
        />

        {/* on a phone, "inputs & outputs" below tells the same story, so the flow steps aside */}
        <ClaimFlow claim={claim} who={who} />

        <ProofSummary claim={claim} />

        <Heading>inputs &amp; outputs</Heading>
        <InputsOutputs
          head={
            <>
              <span className="text-t-highlight">{claim.shortId}</span>
              <span>{paid ? dateLabel(claim.paidAt) : 'unpaid'}</span>
            </>
          }
          inputs={fundingFor(claim.bounty.fundedBy, claim.sats)}
          outputs={[{ label: `${who} · lightning`, sats: claim.sats }]}
          ledger={ledger}
          foot={
            <>
              <StatusBadge kind={claim.kind}>{badge}</StatusBadge>
              <span>{formatSats(claim.sats)} sats</span>
            </>
          }
        />
      </ExplorerBody>
    </>
  )
}
