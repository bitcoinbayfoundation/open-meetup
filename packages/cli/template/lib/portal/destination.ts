import 'server-only'

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { nip04, nip44 } from 'nostr-tools'
import { finalizeEvent, verifyEvent, type Event } from 'nostr-tools/pure'
import { hexToBytes } from 'nostr-tools/utils'
import { z } from 'zod'
import { publicFetch } from '@/lib/outbound'
import { queryRelay, relayRequest } from '@/lib/nostr-relay'
import { decodeInvoice, decodeOffer, isInvalidArgument, type Target } from '@/lib/ldk'
import config from '@/site.config'
import { formatSats } from './config'

/**
 * Where a claimant's sats go. They paste one string; we read its kind and,
 * when it's time to pay, ask it for something LDK Server can pay:
 * - a Lightning address (name@domain): an invoice by LNURL-pay (LUD-16/06);
 * - an NWC connection (nostr+walletconnect://…): an invoice by `make_invoice`
 *   (NIP-47). Only receive-only connections are accepted;
 * - a BOLT12 offer (lno1…): paid as it is.
 * BIP-353 (₿name@domain) is not supported yet: those claimants paste their offer.
 *
 * Every destination is sealed at rest (AES-256-GCM, the claim id bound in),
 * so a database read never carries a usable NWC secret. The plaintext of an
 * NWC connection never leaves this file.
 */

const DestinationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('lnaddress'), address: z.string() }),
  z.object({ kind: z.literal('nwc'), uri: z.string() }),
  z.object({ kind: z.literal('bolt12'), offer: z.string() }),
])

export type Destination = z.infer<typeof DestinationSchema>

export type Checked<T = object> = ({ ok: true } & T) | { ok: false; error: string }

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error })

const network = () => (process.env.LIGHTNING_NETWORK === 'regtest' ? 'regtest' : 'bitcoin')

/** NWC methods a receive-only connection may list. Anything else (any way to pay) is refused. */
const RECEIVE_ONLY = new Set([
  'get_info',
  'make_invoice',
  'lookup_invoice',
  'list_transactions',
  'get_balance',
  'notifications',
])

/* ── reading what was pasted ── */

export function parseDestination(pasted: string): Checked<{ destination: Destination }> {
  const raw = pasted.trim().replace(/^lightning:/i, '')
  if (raw === '') return fail('Paste a Lightning address, an NWC connection, or a BOLT12 offer.')
  if (raw.startsWith('₿'))
    return fail(
      "That's a BIP-353 address, which we can't pay yet. Paste your wallet's BOLT12 offer (lno1…) instead.",
    )
  if (/^lno1[0-9a-z]+$/i.test(raw))
    return { ok: true, destination: { kind: 'bolt12', offer: raw.toLowerCase() } }
  if (/^nostr\+walletconnect:\/\//i.test(raw)) {
    return nwcParts(raw)
      ? { ok: true, destination: { kind: 'nwc', uri: raw } }
      : fail('That NWC connection is missing its wallet key, relay, or secret.')
  }
  const m = raw.match(/^([a-z0-9._+-]+)@([a-z0-9.-]+\.[a-z]{2,}|localhost|127\.0\.0\.1)(:\d+)?$/i)
  // m[3] is the port: only a regtest address may name one
  if (m !== null && (network() === 'regtest' || m.at(3) === undefined))
    return { ok: true, destination: { kind: 'lnaddress', address: raw.toLowerCase() } }
  if (/^ln(bc|tb|bcrt)\d*[a-z0-9]*1/i.test(raw))
    return fail(
      "That's a one-time invoice. Paste something we can ask for a fresh invoice: a Lightning address, an NWC connection, or a BOLT12 offer.",
    )
  return fail(
    'Paste a Lightning address (you@wallet.com), an NWC connection, or a BOLT12 offer (lno1…).',
  )
}

/** Safe to show and log: never carries a secret. */
export function describeDestination(d: Destination): string {
  switch (d.kind) {
    case 'lnaddress':
      return d.address
    case 'bolt12':
      return `BOLT12 offer ${d.offer.slice(0, 12)}…${d.offer.slice(-6)}`
    case 'nwc': {
      const parts = nwcParts(d.uri)
      return `NWC wallet ${parts?.walletPubkey.slice(0, 8) ?? '?'}… on ${parts ? new URL(parts.relays[0]).host : '?'}`
    }
  }
}

/* ── at rest ── */

const destinationKey = process.env.PAYOUT_DESTINATION_KEY?.trim() ?? ''

/** Payout destinations are sealed with PAYOUT_DESTINATION_KEY, 64 hex characters. */
export const isDestinationKeyConfigured = /^[0-9a-f]{64}$/i.test(destinationKey)

function sealKey(): Buffer {
  if (!isDestinationKeyConfigured)
    throw new Error('PAYOUT_DESTINATION_KEY (64 hex characters) is required')
  return Buffer.from(destinationKey, 'hex')
}

export function sealDestination(d: Destination, claimId: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', sealKey(), iv)
  cipher.setAAD(Buffer.from(claimId))
  const body = Buffer.concat([cipher.update(JSON.stringify(d), 'utf8'), cipher.final()])
  return ['v1', iv, body, cipher.getAuthTag()]
    .map((p) => (typeof p === 'string' ? p : p.toString('base64url')))
    .join('.')
}

export function openDestination(sealed: string, claimId: string): Destination {
  const [v, iv, body, tag] = sealed.split('.')
  if (v !== 'v1') throw new Error('unknown destination seal')
  const decipher = createDecipheriv('aes-256-gcm', sealKey(), Buffer.from(iv, 'base64url'))
  decipher.setAAD(Buffer.from(claimId))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  const opened: unknown = JSON.parse(
    Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString(
      'utf8',
    ),
  )
  return DestinationSchema.parse(opened)
}

/** What a remote server or wallet said, as text, for a message to the claimant. */
function said(value: unknown, fallback: string): string {
  if (value === undefined || value === null) return fallback
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

/* ── Lightning address: LNURL-pay ── */

/** The fields of an LNURL-pay answer we read (LUD-06): the pay request, its invoice, or an error. */
const LnurlBody = z.object({
  status: z.unknown().optional(),
  reason: z.unknown().optional(),
  tag: z.unknown().optional(),
  callback: z.unknown().optional(),
  minSendable: z.unknown().optional(),
  maxSendable: z.unknown().optional(),
  metadata: z.unknown().optional(),
  pr: z.unknown().optional(),
})
type LnurlBody = z.infer<typeof LnurlBody>

/** An LNURL answer that isn't a JSON object reads as having none of the fields. */
function lnurlBody(text: string): LnurlBody {
  const parsed = LnurlBody.safeParse(JSON.parse(text))
  return parsed.success ? parsed.data : {}
}

interface PayRequest {
  callback: string
  minSendable: number
  maxSendable: number
  /** the raw metadata string; its sha256 is the invoice's description hash */
  metadata: string
}

async function payRequest(address: string): Promise<Checked<{ params: PayRequest }>> {
  const [name, domain] = address.split('@')
  const scheme =
    network() === 'regtest' && /^(localhost|127\.0\.0\.1)(:|$)/.test(domain) ? 'http' : 'https'
  let json: LnurlBody
  try {
    const res = await publicFetch(
      `${scheme}://${domain}/.well-known/lnurlp/${encodeURIComponent(name)}`,
    )
    if (res.status === 404)
      return fail(
        `${address} has no Lightning address server. If your wallet gave you a BOLT12 offer (lno1…), paste that.`,
      )
    json = lnurlBody(res.text)
  } catch {
    return fail(`Couldn't reach ${domain} to check ${address}. Check it and try again.`)
  }
  if (json.status === 'ERROR')
    return fail(`${domain} says: ${said(json.reason, 'error').slice(0, 120)}`)
  const { callback, minSendable, maxSendable, metadata } = json
  if (
    json.tag !== 'payRequest' ||
    typeof callback !== 'string' ||
    typeof metadata !== 'string' ||
    typeof minSendable !== 'number' ||
    typeof maxSendable !== 'number'
  ) {
    return fail(`${address} isn't a Lightning address we can pay.`)
  }
  return { ok: true, params: { callback, minSendable, maxSendable, metadata } }
}

/* ── NWC (NIP-47) ── */

function nwcParts(uri: string): { walletPubkey: string; relays: string[]; secret: string } | null {
  try {
    const url = new URL(uri.replace(/^nostr\+walletconnect:\/\//i, 'https://'))
    const walletPubkey = url.hostname.toLowerCase()
    const relays = url.searchParams.getAll('relay')
    const secret = url.searchParams.get('secret') ?? ''
    if (
      !/^[0-9a-f]{64}$/.test(walletPubkey) ||
      relays.length === 0 ||
      !/^[0-9a-f]{64}$/i.test(secret)
    )
      return null
    return { walletPubkey, relays, secret: secret.toLowerCase() }
  } catch {
    return null
  }
}

/** What we ask an NWC wallet: get_info takes nothing, make_invoice an amount and a description. */
type NwcParams = { amount?: number; description?: string }

/** The fields of an NWC (NIP-47) result we read: get_info's methods, make_invoice's invoice. */
const NwcResult = z.looseObject({
  methods: z.unknown().optional(),
  invoice: z.unknown().optional(),
})

const NwcReply = z.object({
  error: z.looseObject({ message: z.unknown().optional() }).nullish(),
  result: NwcResult.nullish(),
})

/** One NWC call over the connection's first relay. The reply must be signed by the wallet. */
async function nwc(
  uri: string,
  method: string,
  params: NwcParams,
): Promise<Checked<{ result: z.infer<typeof NwcResult> }>> {
  const parts = nwcParts(uri)
  if (!parts) return fail('That NWC connection is missing its wallet key, relay, or secret.')
  const key = hexToBytes(parts.secret)
  const relay = parts.relays[0]

  // The wallet says which encryption it speaks in its info event (kind 13194)
  const info = (
    await queryRelay(relay, { kinds: [13194], authors: [parts.walletPubkey], limit: 1 })
  ).find((e) => e.pubkey === parts.walletPubkey && verifyEvent(e))
  if (!info)
    return fail(
      "Couldn't reach your wallet over NWC. Check that the wallet is online and the connection is current.",
    )
  const schemes = (info.tags.find((t) => t[0] === 'encryption')?.[1] ?? 'nip04').split(' ')
  const useNip44 = schemes.includes('nip44_v2')
  const plaintext = JSON.stringify({ method, params })
  const content = useNip44
    ? nip44.encrypt(plaintext, nip44.getConversationKey(key, parts.walletPubkey))
    : nip04.encrypt(key, parts.walletPubkey, plaintext)
  const request = finalizeEvent(
    {
      kind: 23194,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['p', parts.walletPubkey], ...(useNip44 ? [['encryption', 'nip44_v2']] : [])],
      content,
    },
    key,
  )

  const reply: Event | null = await relayRequest(relay, request, {
    kinds: [23195],
    authors: [parts.walletPubkey],
    '#e': [request.id],
  })
  if (!reply || reply.pubkey !== parts.walletPubkey || !verifyEvent(reply))
    return fail("Your wallet didn't answer over NWC. Check that it's online.")
  let body: z.infer<typeof NwcReply>
  try {
    const text = useNip44
      ? nip44.decrypt(reply.content, nip44.getConversationKey(key, parts.walletPubkey))
      : nip04.decrypt(key, parts.walletPubkey, reply.content)
    body = NwcReply.parse(JSON.parse(text))
  } catch {
    return fail("Your wallet's NWC answer couldn't be read.")
  }
  if (body.error)
    return fail(`Your wallet says: ${said(body.error.message, 'error').slice(0, 120)}`)
  if (!body.result) return fail("Your wallet's NWC answer was empty.")
  return { ok: true, result: body.result }
}

/** The connection's own methods (get_info), not the wallet's public list: a wallet can do more than one connection may. */
async function checkReceiveOnly(uri: string): Promise<Checked> {
  const info = await nwc(uri, 'get_info', {})
  if (!info.ok) return info
  const { methods } = info.result
  if (!Array.isArray(methods) || !methods.includes('make_invoice'))
    return fail("That NWC connection can't make invoices. Make one with “receive” permission.")
  const listed: unknown[] = methods
  const extra = listed.filter((m) => typeof m !== 'string' || !RECEIVE_ONLY.has(m))
  if (extra.length > 0)
    return fail(
      `That NWC connection can spend (${extra.slice(0, 3).join(', ')}). Make a receive-only connection.`,
    )
  return { ok: true }
}

/* ── invoices and offers, checked with LDK's own decoders ── */

/** A BOLT11 invoice is payable only if it asks for exactly `sats`, on our network, with time to spare. */
async function checkInvoice(
  invoice: string,
  sats: number,
  descriptionHash?: string,
): Promise<Checked<{ target: Target }>> {
  let d
  try {
    d = await decodeInvoice(invoice)
  } catch (err) {
    // Only the node saying "malformed" is the wallet's fault; anything else is ours, and the caller hears it as an error
    if (isInvalidArgument(err)) return fail("The wallet sent an invoice we couldn't read.")
    throw err
  }
  if (d.amountMsat !== BigInt(sats) * BigInt(1000))
    return fail(`The wallet asked for a different amount than ${formatSats(sats)} sats.`)
  // LDK names networks in lowercase: "bitcoin", "regtest"
  if (d.currency !== network()) return fail('The wallet sent an invoice for another network.')
  if (d.expired || d.expiresAt < Date.now() / 1000 + 60)
    return fail('The wallet sent an invoice that expires too soon.')
  if (descriptionHash !== undefined && d.descriptionHash !== descriptionHash)
    return fail("The wallet's invoice doesn't match its Lightning address (description hash).")
  return { ok: true, target: { rail: 'bolt11', invoice, hash: d.hash } }
}

async function checkOffer(offer: string, sats: number | null): Promise<Checked> {
  let d
  try {
    d = await decodeOffer(offer)
  } catch (err) {
    if (isInvalidArgument(err)) return fail("That BOLT12 offer couldn't be read.")
    throw err
  }
  if (d.expired) return fail('That BOLT12 offer has expired. Paste a current one.')
  // An offer that names no chain is for bitcoin
  if (!(d.chains.length > 0 ? d.chains : ['bitcoin']).includes(network()))
    return fail('That BOLT12 offer is for another network.')
  if (d.foreignCurrency)
    return fail('That BOLT12 offer is priced in another currency. Paste one without an amount.')
  if (!d.singleItem) return fail('That BOLT12 offer sells quantities. Paste a plain receive offer.')
  if (d.amountMsat !== null && (sats === null || d.amountMsat !== BigInt(sats) * BigInt(1000))) {
    return fail(
      "That BOLT12 offer asks for a set amount that isn't this award. Paste one without an amount.",
    )
  }
  return { ok: true }
}

/* ── the two questions the rest of the site asks ── */

/** What a claim may pay: exactly `sats`, or anything up to it. */
export interface Award {
  sats: number
  isMax: boolean
}

/**
 * When pasted: can we pay this award? Talks to the destination (LNURL
 * server, NWC wallet) or decodes it (offer), but pays nothing.
 */
export async function checkDestination(d: Destination, award: Award): Promise<Checked> {
  switch (d.kind) {
    case 'lnaddress': {
      const pr = await payRequest(d.address)
      if (!pr.ok) return pr
      const { minSendable, maxSendable } = pr.params
      // We pay whole sats. An exact award must be in the address's range; an
      // "up to" award needs some whole-sat amount from 1 to the cap in it.
      const fits = award.isMax
        ? Math.max(1, Math.ceil(minSendable / 1000)) <=
          Math.min(award.sats, Math.floor(maxSendable / 1000))
        : minSendable <= award.sats * 1000 && award.sats * 1000 <= maxSendable
      return fits
        ? { ok: true }
        : fail(`${d.address} can't receive ${formatSats(award.sats)} sats.`)
    }
    case 'nwc':
      return checkReceiveOnly(d.uri)
    case 'bolt12':
      // A fixed-amount offer can only pay an exact award of that amount
      return checkOffer(d.offer, award.isMax ? null : award.sats)
  }
}

/** When paying: something LDK can pay that sends exactly `sats` to this destination. */
export async function resolveTarget(
  d: Destination,
  sats: number,
): Promise<Checked<{ target: Target }>> {
  switch (d.kind) {
    case 'lnaddress': {
      const pr = await payRequest(d.address)
      if (!pr.ok) return pr
      const msat = sats * 1000
      if (msat < pr.params.minSendable || msat > pr.params.maxSendable)
        return fail(`${d.address} won't take ${formatSats(sats)} sats right now.`)
      let res: LnurlBody
      try {
        const url = new URL(pr.params.callback)
        url.searchParams.set('amount', String(msat))
        res = lnurlBody((await publicFetch(url.toString())).text)
      } catch {
        return fail(`Couldn't get an invoice from ${d.address.split('@')[1]}.`)
      }
      if (res.status === 'ERROR' || typeof res.pr !== 'string')
        return fail(
          `${d.address.split('@')[1]} says: ${said(res.reason, 'no invoice').slice(0, 120)}`,
        )
      return checkInvoice(
        res.pr,
        sats,
        createHash('sha256').update(pr.params.metadata, 'utf8').digest('hex'),
      )
    }
    case 'nwc': {
      const ok = await checkReceiveOnly(d.uri)
      if (!ok.ok) return ok
      const made = await nwc(d.uri, 'make_invoice', {
        amount: sats * 1000,
        description: `${config.org.shortName} bounty`,
      })
      if (!made.ok) return made
      if (typeof made.result.invoice !== 'string')
        return fail("Your wallet didn't send an invoice.")
      return checkInvoice(made.result.invoice, sats)
    }
    case 'bolt12': {
      const ok = await checkOffer(d.offer, sats)
      if (!ok.ok) return ok
      return { ok: true, target: { rail: 'bolt12', offer: d.offer } }
    }
  }
}

/**
 * What the claim form and the claim page call with what was pasted: read it,
 * check it can take the award (exact, or up to a cap), and seal it to the claim.
 */
export async function prepareDestination(
  pasted: string,
  claimId: string,
  award: Award,
): Promise<Checked<{ sealed: string; label: string }>> {
  const parsed = parseDestination(pasted)
  if (!parsed.ok) return parsed
  const checked = await checkDestination(parsed.destination, award)
  if (!checked.ok) return checked
  return {
    ok: true,
    sealed: sealDestination(parsed.destination, claimId),
    label: describeDestination(parsed.destination),
  }
}
