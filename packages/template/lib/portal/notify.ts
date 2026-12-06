import { SITE_TIMEZONE } from '@/lib/datetime'
import { nip04, nip17, nip19 } from 'nostr-tools'
import { finalizeEvent, getPublicKey, type Event } from 'nostr-tools/pure'
import { hexToBytes } from 'nostr-tools/utils'
import { getBaseUrl } from '@/lib/get-host'
import { log } from '@/lib/logger'
import { isNotificationsConfigured, sendNotification } from '@/lib/notify'
import { publishToRelay, queryRelay } from '@/lib/nostr-relay'
import type { ClaimRow, ClaimWithBounty } from './claims'
import { HOLD_DAYS, REVIEW_DAYS, awardLabel, formatSats, trackLabel } from './config'
import { hasText } from '@/lib/text'
import config from '@/site.config'

const logger = log('portal/notify')

/* ── Claimant notifications: DMs from the organization's notification key (NIP-17, plus NIP-04 where needed) ── */

/** Where we look for a claimant's DM relays (kind 10050), and where we post when they have none. */
const LOOKUP_RELAYS = ['wss://purplepag.es', 'wss://relay.damus.io', 'wss://nos.lol']
const FALLBACK_RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net']
const MAX_RELAYS = 5

/** NOSTR_DM_RELAYS (comma list) replaces both lists, e.g. a local relay in tests. */
function relayLists(): { lookup: string[]; fallback: string[] } {
  const override = process.env.NOSTR_DM_RELAYS?.split(',')
    .map((r) => r.trim())
    .filter(Boolean)
  return override !== undefined && override.length > 0
    ? { lookup: override, fallback: override }
    : { lookup: LOOKUP_RELAYS, fallback: FALLBACK_RELAYS }
}

/** The notification key (NOSTR_DM_NSEC, nsec1… or hex). Not the organization's main key. */
function senderKey(): Uint8Array | null {
  const raw = process.env.NOSTR_DM_NSEC?.trim()
  if (!hasText(raw)) return null
  try {
    if (raw.startsWith('nsec1')) {
      const decoded = nip19.decode(raw)
      return decoded.type === 'nsec' ? decoded.data : null
    }
    return /^[0-9a-f]{64}$/i.test(raw) ? hexToBytes(raw) : null
  } catch {
    return null
  }
}

/** The npub that DMs claimants, to show on the claim form. Null until the key is set. */
export function senderNpub(): string | null {
  const key = senderKey()
  return key ? nip19.npubEncode(getPublicKey(key)) : null
}

/**
 * Where to send a claimant's DMs, and whether their app reads NIP-17. A DM
 * relay list (kind 10050) is published only by apps that read NIP-17, so with
 * one we use its relays; without one we use the fallback list.
 */
async function dmRelays(pubkey: string): Promise<{ relays: string[]; readsNip17: boolean }> {
  const { lookup, fallback } = relayLists()
  const found = await Promise.all(
    lookup.map((url) => queryRelay(url, { kinds: [10050], authors: [pubkey], limit: 1 })),
  )
  const latest = found
    .flat()
    .filter((e) => e.pubkey === pubkey)
    .toSorted((a, b) => b.created_at - a.created_at)
    .at(0)
  const listed =
    latest?.tags.filter((t) => t[0] === 'relay' && typeof t[1] === 'string').map((t) => t[1]) ?? []
  return {
    relays: (listed.length > 0 ? listed : fallback).slice(0, MAX_RELAYS),
    readsNip17: listed.length > 0,
  }
}

/**
 * The DM as each app can read it: always a NIP-17 gift wrap, plus a NIP-04
 * kind 4 for a claimant without a NIP-17 relay list. Primal reads only NIP-04.
 */
function dmEvents(key: Uint8Array, pubkey: string, text: string, readsNip17: boolean): Event[] {
  const wrap = nip17.wrapEvent(key, { publicKey: pubkey }, text)
  if (readsNip17) return [wrap]
  const legacy = finalizeEvent(
    {
      kind: 4,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['p', pubkey]],
      content: nip04.encrypt(key, pubkey, text),
    },
    key,
  )
  return [wrap, legacy]
}

export type Notified = { ok: true } | { ok: false; reason: string }

/** Sends one DM. Never throws; the caller records the result on the claim. */
async function dm(pubkey: string, text: string): Promise<Notified> {
  const key = senderKey()
  if (!key) return { ok: false, reason: 'no sender key' }
  try {
    const { relays, readsNip17 } = await dmRelays(pubkey)
    const events = dmEvents(key, pubkey, text, readsNip17)
    // Each form must reach some relay, or the claimant's app may never see it
    const reached = await Promise.all(
      events.map(async (e) =>
        (await Promise.all(relays.map((url) => publishToRelay(url, e)))).some(Boolean),
      ),
    )
    if (reached.every(Boolean)) return { ok: true }
    return {
      ok: false,
      reason: `no relay accepted ${reached[0] ? 'the NIP-04 copy' : 'it'} (${relays.length} tried)`,
    }
  } catch (err) {
    logger.error('dm failed', { err })
    return { ok: false, reason: 'send failed' }
  }
}

export const ownClaimUrl = (claimId: string) => `${getBaseUrl()}/claims/${claimId}`

function holdDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: SITE_TIMEZONE,
  })
}

/** What changed on a claim, from the claimant's side. */
export type ClaimNotice =
  | { kind: 'received' }
  | { kind: 'needs_info'; ask: string }
  | { kind: 'closed'; reason: string; bountySlug: string }
  | { kind: 'paid'; awardSats: number; paymentHash: string | null }
  | { kind: 'pay_failed'; reason: string }
  | { kind: 'destination_changed'; label: string }

function message(claim: ClaimRow, bountyTitle: string, notice: ClaimNotice): string {
  const link = ownClaimUrl(claim.id)
  const from = config.org.shortName
  switch (notice.kind) {
    case 'received':
      return claim.status === 'in_review'
        ? `${from}: we got your ${bountyTitle} claim and its proof. A Node Lead reviews it within ${REVIEW_DAYS} days.\n\n${link}`
        : `${from}: ${bountyTitle} is yours until ${holdDate(claim.hold_expires_at)}. Send proof any time before then.\n\n${link}`
    case 'needs_info':
      return `${from}: one more thing on your ${bountyTitle} claim.\n\n${notice.ask}\n\nAdd it by ${holdDate(claim.hold_expires_at)}, or the claim closes: ${link}`
    case 'closed':
      return `${from}: your ${bountyTitle} claim was closed.\n\n${notice.reason}\n\n${getBaseUrl()}/bounties/${notice.bountySlug}`
    case 'destination_changed':
      return `${from}: the payout destination on your ${bountyTitle} claim is now ${notice.label}. If you didn't change it, sign in and change it back.\n\n${link}`
    case 'paid':
      return `${from}: we sent ${formatSats(notice.awardSats)} sats for your ${bountyTitle} claim.${hasText(notice.paymentHash) ? ` Payment hash ${notice.paymentHash}.` : ''} Thank you.\n\n${link}`
    case 'pay_failed':
      return `${from}: your ${bountyTitle} claim is approved, but we couldn't pay it yet.\n\n${notice.reason}\n\n${link}`
  }
}

/** DMs the claimant about their claim. Never throws. */
export function notifyClaimant(
  claim: ClaimRow,
  bountyTitle: string,
  notice: ClaimNotice,
): Promise<Notified> {
  return dm(claim.pubkey, message(claim, bountyTitle, notice))
}

/* ── Staff notifications (lib/notify.ts: Slack or Telegram). Failures are logged, never thrown. ── */

/** Public text in a staff message: no links, no mentions, no formatting tricks. */
function esc(text: string | null | undefined): string {
  return (text ?? '')
    .replace(/[<>@]/g, '')
    .replace(/[*_~`[\]]/g, '')
    .slice(0, 200)
}

/** Sends a staff notification. True when it went out. */
export async function notifyStaff(lines: string[], adminPath: string): Promise<boolean> {
  if (!isNotificationsConfigured) return false
  try {
    await sendNotification([...lines, `${getBaseUrl()}${adminPath}`].join('\n'))
    return true
  } catch (err) {
    logger.error('staff notification failed', { err })
    return false
  }
}

/** What the claimant just did, for the staff channel. */
export type ClaimActivity =
  | 'claimed'
  | 'submitted'
  | 'proof_added'
  | 'note_added'
  | 'destination_changed'

const ACTIVITY: Record<ClaimActivity, string> = {
  claimed: `claimed (${HOLD_DAYS}-day hold)`,
  submitted: 'submitted for review',
  proof_added: 'added proof',
  note_added: 'added a note',
  destination_changed: 'changed where the sats go',
}

export function notifyClaim(claim: ClaimWithBounty, event: ClaimActivity) {
  const verb = ACTIVITY[event]
  return notifyStaff(
    [
      `Bounty ${verb}: ${esc(claim.bounty_title)}`,
      `${trackLabel(claim.bounty_track)} · ${awardLabel({ award_sats: claim.bounty_award_sats, award_is_max: claim.bounty_award_is_max })} · by ${esc(claim.name)}`,
      ...(hasText(claim.merchant) ? [`Merchant: ${esc(claim.merchant)}`] : []),
      // The label never carries a secret (lib/portal/destination.ts)
      ...(event === 'destination_changed'
        ? [
            `Now: ${esc(claim.payout_destination_label)} · claim is ${claim.status.replace('_', ' ')}`,
          ]
        : []),
    ],
    `/admin/bounties/claims/${claim.id}`,
  )
}

export function notifyMeetupRequest(r: { topic: string; location: string | null }) {
  return notifyStaff(
    [
      `Meetup request: ${esc(r.topic)}`,
      ...(hasText(r.location) ? [`Where: ${esc(r.location)}`] : []),
    ],
    `/admin/bounties/requests`,
  )
}

export function notifyVolunteer(v: {
  id: string
  name: string
  main_area: string
  node_lead: string | null
}) {
  return notifyStaff(
    [
      `New volunteer: ${esc(v.name)}`,
      `Main area: ${v.main_area}`,
      ...(hasText(v.node_lead) && v.node_lead !== 'Not right now'
        ? [`Node Lead interest: ${v.node_lead}`]
        : []),
    ],
    `/admin/volunteers/${v.id}`,
  )
}
