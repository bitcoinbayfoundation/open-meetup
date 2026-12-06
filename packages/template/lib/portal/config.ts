import { z } from 'zod'
import raw from '@/content/portal.json'
import config from '@/site.config'

/**
 * Get Involved portal: tracks, statuses, badges, and the numbers pages and
 * DMs read. What belongs to the organization (tracks, badges, amounts, extra
 * questions) lives in content/portal.json; a malformed file throws here, which
 * fails the build. How claims move stays in code.
 */

const PortalContent = z.object({
  /**
   * The board's filters. A track with a blurb is a program track, shown on the
   * Node Leads page; one without (reimbursements) only sorts bounties.
   */
  tracks: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z0-9-]+$/),
        label: z.string(),
        blurb: z.string().optional(),
        /** the Node Lead's name; null while the track needs one */
        lead: z.string().nullable().default(null),
      }),
    )
    .min(1),
  /** Who checks claims on a track with no Node Lead, e.g. "the organizers". */
  reviewers: z.string(),
  /** Sats a Node Lead may spend each quarter; null hides the budget. */
  nodeLeadBudgetSats: z.number().int().positive().nullable(),
  badges: z.array(
    z.object({
      id: z.string().regex(/^[a-z0-9-]+$/),
      name: z.string(),
      body: z.string(),
      /** Computed from paid claims, counting only `bounties` (slugs) when given. Without it, granted by hand. */
      earnedBy: z
        .object({
          paidClaims: z.number().int().positive(),
          bounties: z.array(z.string()).optional(),
        })
        .optional(),
    }),
  ),
  /** The request-a-meetup choices. "Something else" is always added. */
  meetupTopics: z.array(z.string()),
  /** Fund a bounty: Zaprite checkout amounts in USD. */
  fundAmountsUsd: z.array(z.number().int().positive()).min(1),
  /** Hard ceiling on any single award, checked before anything is paid. */
  maxAwardSats: z.number().int().positive(),
  /** Questions added to the how-it-works page. */
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
})

const content = PortalContent.parse(raw)

export const TRACKS = content.tracks

/** Program tracks: the ones a Node Lead runs. */
export const PROGRAM_TRACKS = TRACKS.filter((t) => t.blurb !== undefined)

/** One of the ids in content/portal.json `tracks`. */
export type TrackId = string

export const TRACK_IDS = TRACKS.map((t) => t.id)

export function isTrackId(value: unknown): value is TrackId {
  return TRACK_IDS.some((t) => t === value)
}

export function trackLabel(id: string): string {
  return TRACKS.find((t) => t.id === id)?.label ?? id
}

/** Who verifies a track's claims: its Node Lead, or the reviewers while it has none. */
export function trackVerifier(id: string): string {
  const track = TRACKS.find((t) => t.id === id)
  return track?.lead != null ? `${track.label} Node Lead` : content.reviewers
}

export const NODE_LEAD_BUDGET_SATS = content.nodeLeadBudgetSats

/** Where a bounty's sats come from when no patron funded it. */
export const TREASURY = `${config.org.shortName} treasury`

/** Claimants sign in here with a NIP-98 event (lib/portal/nostr-session.ts). */
export const CLAIMANT_SESSION_PATH = '/api/claimant/session'

/**
 * Relays a remote signer (NIP-46) meets us on. A sign-in needs only one of
 * them to carry each message, so keep several: on 2026-12-04 relay.nsec.app
 * was down and every sign-in hung on damus alone.
 */
export const NOSTR_CONNECT_RELAYS = [
  'wss://relay.primal.net',
  'wss://relay.damus.io',
  'wss://nos.lol',
] as const

export const HOLD_DAYS = 30

export const MAX_AWARD_SATS = content.maxAwardSats
export const REVIEW_DAYS = 7

/**
 * A payment attempt the node has no record of, this long after it started,
 * can be released by an admin (lib/portal/payout.ts). It must outlast
 * everything that can still put the payment on the node: the pay route's
 * maxDuration (PAY_MAX_DURATION_S), the 120 s a request token lives (60 s of
 * clock skew either way), and the node's own handling.
 */
export const PAY_MAX_DURATION_S = 60
export const PAYOUT_ABSENT_AFTER_S = 600

/**
 * Claim lifecycle. "claimed" is the 30-day hold before proof arrives.
 * "approved": the award is set and nothing is in flight (a payment failed or
 * was released). "paying": a payment is in flight; only the node's answer
 * moves it on.
 */
export const CLAIM_STATUSES = [
  'claimed',
  'in_review',
  'needs_info',
  'approved',
  'paying',
  'paid',
  'closed',
  'expired',
] as const
export type ClaimStatus = (typeof CLAIM_STATUSES)[number]

/* The status sets, named once. SQL takes them as `status = ANY($n)`. */

/** Open, or owed: blocks a second claim by the same person and a second claim on the same merchant. */
export const ACTIVE_CLAIM_STATUSES: ClaimStatus[] = [
  'claimed',
  'in_review',
  'needs_info',
  'approved',
  'paying',
]
/** Takes one of a bounty's spots. */
export const HOLDS_SPOT: ClaimStatus[] = [...ACTIVE_CLAIM_STATUSES, 'paid']
/** A reviewer can still ask for more or move it into review. */
export const OPEN_CLAIM_STATUSES: ClaimStatus[] = ['claimed', 'in_review', 'needs_info']
/** A reviewer can close it. Never while a payment is in flight. */
export const CLOSABLE: ClaimStatus[] = [...OPEN_CLAIM_STATUSES, 'approved']
/** A reviewer can pay it. */
export const PAYABLE: ClaimStatus[] = ['in_review', 'approved']
/** The claimant can still change where the sats go. */
export const DESTINATION_EDITABLE: ClaimStatus[] = [...OPEN_CLAIM_STATUSES, 'approved']
/** The claimant can still add proof. */
export const PROOF_EDITABLE: ClaimStatus[] = OPEN_CLAIM_STATUSES
/** Shown as "in review" on the board and the chain: proof is in, not paid yet. */
export const REVIEWING: ClaimStatus[] = ['in_review', 'needs_info', 'approved', 'paying']
/** Owed: approved and not yet settled. */
export const OWED: ClaimStatus[] = ['approved', 'paying']

export const CLAIM_STATUS_LABELS: Record<ClaimStatus, string> = {
  claimed: 'Claimed',
  in_review: 'In review',
  needs_info: 'Needs info',
  approved: 'Approved',
  paying: 'Paying',
  paid: 'Paid',
  closed: 'Closed',
  expired: 'Expired',
}

/** What the public board shows for a bounty. */
export type BoardStatus = 'Open' | 'Claimed' | 'In review' | 'Paid' | 'Closed'

export const BADGES = content.badges
export type BadgeId = string

/**
 * The badges earned by someone whose paid claims are on these bounties (one
 * slug per claim). Badges with no `earnedBy` are granted by hand.
 */
export function earnedBadges(paidSlugs: readonly string[]): BadgeId[] {
  return BADGES.filter(({ earnedBy }) => {
    if (earnedBy === undefined) return false
    const { paidClaims, bounties } = earnedBy
    const count =
      bounties !== undefined
        ? paidSlugs.filter((s) => bounties.includes(s)).length
        : paidSlugs.length
    return count >= paidClaims
  }).map((b) => b.id)
}

export function badgeName(id: BadgeId): string {
  return BADGES.find((b) => b.id === id)?.name ?? id
}

/** The request-a-meetup choice that asks what, in a text box. */
export const OTHER_TOPIC = 'Something else'
export const MEETUP_TOPICS = [...content.meetupTopics, OTHER_TOPIC]

export const FUND_AMOUNTS = content.fundAmountsUsd

export const EXTRA_FAQS = content.faqs

export function formatSats(sats: number): string {
  return sats.toLocaleString('en-US')
}

/** "50,000 sats" or "up to 250,000 sats" */
export function awardLabel(b: { award_sats: number; award_is_max: boolean }): string {
  return `${b.award_is_max ? 'up to ' : ''}${formatSats(b.award_sats)} sats`
}
