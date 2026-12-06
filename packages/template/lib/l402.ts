import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { z } from 'zod'
import config from '@/site.config'
import { isLndConfigured } from './lnd'
import { hasText } from './text'

/**
 * L402 (Lightning HTTP 402) helpers for the tip jar at /api/l402.
 *
 * Protocol summary:
 *   1. Client GETs a gated resource with no Authorization header.
 *   2. Server creates a Lightning invoice on our LND node, mints a
 *      stateless HMAC-signed token containing the invoice's payment_hash,
 *      and returns HTTP 402 with header:
 *          WWW-Authenticate: L402 macaroon="<token>", invoice="lnbc..."
 *   3. Client pays the invoice, gets the preimage from their wallet.
 *   4. Client retries with header:
 *          Authorization: L402 <token>:<preimage_hex>
 *   5. Server verifies token signature, verifies sha256(preimage) ==
 *      payment_hash embedded in token, and confirms with LND that the
 *      invoice is actually settled. On success, serve the resource.
 *
 * NOTE: we use an HMAC-signed opaque token rather than a real macaroon
 * library. L402 clients (Aperture etc.) treat the credential as opaque
 * — they just echo it back. This is wire-compatible. If we ever want
 * real caveats (expiry, scope) we can swap in a macaroon impl without
 * changing the client contract.
 */

const SIGNING_SECRET = process.env.L402_SIGNING_SECRET ?? ''

/** The tip jar: turned on in site.config, with an LND node and a secret to sign tokens. */
export const isL402Enabled =
  config.lightning?.l402 === true && isLndConfigured && hasText(SIGNING_SECRET)

export const PRICE_SATS = hasText(process.env.L402_PRICE_SATS)
  ? Number(process.env.L402_PRICE_SATS)
  : 21

// --- Token format --------------------------------------------------------
// token = base64url(payload) + "." + base64url(hmac_sha256(payload))
// payload = JSON.stringify({ ph: <payment_hash_hex>, iat: <unix_seconds> })

const TokenPayload = z.object({
  ph: z.string(), // payment_hash, hex
  iat: z.number(), // issued-at, unix seconds
})
type TokenPayload = z.infer<typeof TokenPayload>

function b64urlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64urlDecode(s: string): Buffer {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4))
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64')
}

function sign(payload: string): string {
  return b64urlEncode(createHmac('sha256', SIGNING_SECRET).update(payload).digest())
}

export function mintToken(paymentHashHex: string): string {
  const payload: TokenPayload = {
    ph: paymentHashHex.toLowerCase(),
    iat: Math.floor(Date.now() / 1000),
  }
  const payloadStr = JSON.stringify(payload)
  const encodedPayload = b64urlEncode(Buffer.from(payloadStr, 'utf8'))
  const sig = sign(payloadStr)
  return `${encodedPayload}.${sig}`
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [encodedPayload, providedSig] = parts
  let payloadStr: string
  try {
    payloadStr = b64urlDecode(encodedPayload).toString('utf8')
  } catch {
    return null
  }

  const expectedSig = sign(payloadStr)
  const provided = Buffer.from(providedSig)
  const expected = Buffer.from(expectedSig)
  if (provided.length !== expected.length) return null
  if (!timingSafeEqual(provided, expected)) return null

  try {
    const parsed = TokenPayload.safeParse(JSON.parse(payloadStr))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

// --- Auth header parsing -------------------------------------------------

export interface ParsedAuth {
  token: string
  preimageHex: string
}

/**
 * Parse:  Authorization: L402 <token>:<preimage_hex>
 * Also tolerates "LSAT " prefix (legacy spelling used by some clients).
 */
export function parseAuthHeader(value: string | null): ParsedAuth | null {
  if (!hasText(value)) return null
  const trimmed = value.trim()
  const match = /^(?:L402|LSAT)\s+(.+):([0-9a-fA-F]+)$/.exec(trimmed)
  if (!match) return null
  return { token: match[1], preimageHex: match[2].toLowerCase() }
}

export function preimageMatchesHash(preimageHex: string, paymentHashHex: string): boolean {
  let preimage: Buffer
  try {
    preimage = Buffer.from(preimageHex, 'hex')
  } catch {
    return false
  }
  if (preimage.length !== 32) return false
  const computed = createHash('sha256').update(preimage).digest('hex')
  return computed === paymentHashHex.toLowerCase()
}

export function challengeHeader(token: string, invoice: string): string {
  // Per Lightning Labs L402 spec, the macaroon and invoice are
  // comma-separated key=value pairs inside a single WWW-Authenticate header.
  return `L402 macaroon="${token}", invoice="${invoice}"`
}
