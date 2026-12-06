import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { getOwnClaim, type ClaimWithBounty, type ProofFile } from '@/lib/portal/claims'
import { getAttempts, settleClaim, type Attempt } from '@/lib/portal/payout'
import { getClaimant } from '@/lib/portal/nostr-session'
import { SignInButton } from '@/components/portal/nostr-sign-in'
import { shortId } from '@/lib/portal/explorer'
import { hasText } from '@/lib/text'
import {
  CLAIM_STATUS_LABELS,
  DESTINATION_EDITABLE,
  PROOF_EDITABLE,
  REVIEW_DAYS,
  awardLabel,
  formatSats,
  trackLabel,
} from '@/lib/portal/config'
import { DestinationForm } from '@/components/portal/destination-form'
import { AddProofForm } from '@/components/portal/add-proof-form'
import { Flow } from '@/components/portal/flow'
import {
  Box,
  Details,
  ExplorerBody,
  Heading,
  StatusBadge,
  TitleRow,
  dateLabel,
  fundingFor,
} from '@/components/portal/explorer-ui'
import type { BlockKind } from '@/lib/portal/explorer'
import { requirePortal } from '@/lib/portal/enabled'
import config from '@/site.config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: `Your claim | ${config.org.name}`,
  referrer: 'no-referrer',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

const KIND: Partial<Record<string, BlockKind>> = {
  claimed: 'held',
  in_review: 'review',
  needs_info: 'held',
  approved: 'review',
  paying: 'review',
  paid: 'paid',
}

/** The "claimed / held until / answer by / paid / status" row: where the claim is in its life. */
function progressRow(claim: ClaimWithBounty): [string, string] {
  if (claim.status === 'claimed') return ['held until', dateLabel(claim.hold_expires_at)]
  if (claim.status === 'needs_info') return ['answer by', dateLabel(claim.hold_expires_at)]
  if (claim.status === 'paid') return ['paid', dateLabel(claim.paid_at)]
  return [
    'status',
    claim.status === 'in_review'
      ? `a node lead reviews within ${REVIEW_DAYS} days`
      : CLAIM_STATUS_LABELS[claim.status].toLowerCase(),
  ]
}

function StatusLine({ claim, kind }: { claim: ClaimWithBounty; kind: BlockKind | undefined }) {
  const label = CLAIM_STATUS_LABELS[claim.status].toLowerCase()
  return kind !== undefined ? (
    <StatusBadge kind={kind}>{label}</StatusBadge>
  ) : (
    <span className="font-mono text-sm text-t-surface/55">{label}</span>
  )
}

function ClaimDetails({ claim, award }: { claim: ClaimWithBounty; award: number }) {
  return (
    <Details
      left={[
        [
          'claim',
          <span key="c" className="text-t-highlight">
            {shortId(claim.id)}
          </span>,
        ],
        [
          'bounty',
          <Link
            key="b"
            href={`/bounties/${claim.bounty_slug}`}
            className="text-t-highlight hover:text-t-surface"
          >
            {claim.bounty_title}
          </Link>,
        ],
        [
          'award',
          awardLabel({
            award_sats: award,
            award_is_max: claim.bounty_award_is_max && (claim.award_sats ?? 0) === 0,
          }),
        ],
        ['track', trackLabel(claim.bounty_track).toLowerCase()],
      ]}
      right={[
        ['claimed', dateLabel(claim.created_at)],
        progressRow(claim),
        ['ledger', claim.show_on_ledger ? `as ${claim.name}` : 'anonymous'],
      ]}
    />
  )
}

function YourSats({ claim, award }: { claim: ClaimWithBounty; award: number }) {
  return (
    <>
      <Heading>your sats</Heading>
      <Box className="py-4 font-mono text-[0.82rem] text-t-surface/80">
        {claim.status === 'paying'
          ? `${formatSats(award)} sats are on their way to ${claim.payout_destination_label ?? 'your wallet'}.`
          : `Approved for ${formatSats(award)} sats, not paid yet. ${claim.review_note ?? 'Check where your sats go below.'}`}
      </Box>
    </>
  )
}

function PaidDetails({ paidBy }: { paidBy: Attempt }) {
  const rows: [string, ReactNode][] = [
    ['sent', `${formatSats(paidBy.award_sats)} sats`],
    ['to', paidBy.destination_label],
  ]
  if (paidBy.target.rail === 'bolt11') {
    rows.push([
      'payment hash',
      <span key="h" className="break-all">
        {paidBy.target.hash}
      </span>,
    ])
  }
  if (hasText(paidBy.preimage)) {
    rows.push([
      'preimage',
      <span key="p" className="break-all">
        {paidBy.preimage}
      </span>,
    ])
  }
  return (
    <>
      <Heading>paid</Heading>
      <Box className="py-4">
        <Details left={rows} />
      </Box>
    </>
  )
}

function ProofGallery({
  photos,
  others,
}: {
  photos: ProofFile[]
  others: { href: string; label: string }[]
}) {
  return (
    <>
      <Heading aside="only you and the reviewers see these">your proof</Heading>
      {photos.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
          {photos.map((f) => (
            <a
              key={f.url}
              href={f.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block aspect-[4/3] overflow-hidden bg-t-dark-alt"
            >
              <Image
                src={f.url}
                alt={f.name}
                width={150}
                height={113}
                unoptimized
                className="size-full object-cover transition-transform hover:scale-105"
              />
            </a>
          ))}
        </div>
      )}
      {others.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5 font-mono text-[0.8rem]">
          {others.map((o) => (
            <li key={o.href} className="break-all">
              <a
                href={o.href}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-t-highlight hover:text-t-surface"
              >
                {o.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function SignedOut() {
  return (
    <ExplorerBody>
      <TitleRow title="your claim" />
      <Box>
        <SignInButton intro="Sign in with the nostr key you claimed with to see this claim." />
      </Box>
    </ExplorerBody>
  )
}

function WhereYourSatsGo({ claim }: { claim: ClaimWithBounty }) {
  return (
    <>
      <Heading>where your sats go</Heading>
      <Box className="py-4">
        <DestinationForm
          claimId={claim.id}
          rev={claim.payout_destination_rev}
          label={claim.payout_destination_label}
        />
      </Box>
    </>
  )
}

/** The reviewer's note, shown while the claim waits on the claimant or after it closed. */
function ReviewNote({ claim }: { claim: ClaimWithBounty }) {
  const shown =
    (claim.status === 'needs_info' || claim.status === 'closed') && hasText(claim.review_note)
  if (!shown) return null
  return (
    <>
      <Heading>{claim.status === 'needs_info' ? 'one more thing' : 'why it closed'}</Heading>
      <Box className="py-4">
        <p className="font-mono text-[0.85rem] leading-relaxed whitespace-pre-line text-t-surface/85">
          {claim.review_note}
        </p>
      </Box>
    </>
  )
}

function ClaimFlow({ claim, award }: { claim: ClaimWithBounty; award: number }) {
  return (
    <>
      <Heading>flow</Heading>
      <Box>
        <Flow
          inputs={fundingFor(null, award)}
          outputs={[
            { label: '⚡ you', sats: award },
            { label: 'ledger entry', sats: 0 },
          ]}
          live={claim.status !== 'paid'}
          label={`${formatSats(award)} sats to you`}
        />
      </Box>
    </>
  )
}

function SendProof({ claim, hasProof }: { claim: ClaimWithBounty; hasProof: boolean }) {
  return (
    <>
      <Heading>{hasProof ? 'add more proof' : 'send proof'}</Heading>
      <Box className="py-5">
        <AddProofForm claimId={claim.id} />
      </Box>
    </>
  )
}

function Expired({ claim }: { claim: ClaimWithBounty }) {
  return (
    <p className="mt-8 font-mono text-sm text-t-surface/70">
      The hold ended with no proof and the bounty reopened.{' '}
      <Link
        href={`/bounties/${claim.bounty_slug}#claim`}
        className="text-t-highlight hover:text-t-surface"
      >
        Claim it again →
      </Link>
    </p>
  )
}

/** The claim, with a payment in flight settled first: it settles when its owner looks. */
async function settledClaim(id: string, pubkey: string): Promise<ClaimWithBounty> {
  const owned = await getOwnClaim(id, pubkey)
  if (!owned) notFound()
  if (owned.status !== 'paying') return owned
  await settleClaim(owned.id)
  const settled = await getOwnClaim(id, pubkey)
  if (!settled) notFound()
  return settled
}

/** The claimant's own page. Only the pubkey that filed the claim sees it. */
export default async function ClaimStatusPage(props: { params: Promise<{ id: string }> }) {
  requirePortal()
  const { id } = await props.params
  const claimant = await getClaimant()
  if (!claimant) return <SignedOut />
  const claim = await settledClaim(id, claimant.pubkey)
  const paidBy =
    claim.status === 'paid'
      ? (await getAttempts(claim.id)).find((a) => a.state === 'succeeded')
      : undefined

  const kind = KIND[claim.status]
  const award = claim.award_sats ?? claim.bounty_award_sats
  const photos = claim.proof_files.filter((f) => f.type.startsWith('image/'))
  const others = [
    ...claim.proof_files
      .filter((f) => !f.type.startsWith('image/'))
      .map((f) => ({ href: f.url, label: f.name })),
    ...claim.proof_links.map((l) => ({ href: l, label: l })),
  ]
  const hasProof = photos.length + others.length > 0

  return (
    <>
      <ExplorerBody>
        <TitleRow title="your claim" badge={<StatusLine claim={claim} kind={kind} />} />
        <ClaimDetails claim={claim} award={award} />
        {(claim.status === 'approved' || claim.status === 'paying') && (
          <YourSats claim={claim} award={award} />
        )}
        {paidBy && <PaidDetails paidBy={paidBy} />}
        {DESTINATION_EDITABLE.includes(claim.status) && <WhereYourSatsGo claim={claim} />}
        <ReviewNote claim={claim} />
        {kind !== undefined && <ClaimFlow claim={claim} award={award} />}
        {hasProof && <ProofGallery photos={photos} others={others} />}
        {PROOF_EDITABLE.includes(claim.status) && <SendProof claim={claim} hasProof={hasProof} />}
        {claim.status === 'expired' && <Expired claim={claim} />}
      </ExplorerBody>
    </>
  )
}
