import 'server-only'

import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { verifyEvent, type Event } from 'nostr-tools/pure'
import { z } from 'zod'
import { pool } from '@/lib/db'
import { getBaseUrl } from '@/lib/get-host'
import { CLAIMANT_SESSION_PATH } from './config'
import { hasText } from '@/lib/text'

/**
 * Who a claimant is: a nostr pubkey, proven by a signed NIP-98 event and kept
 * in a signed cookie. There is no claimant table. The only state is the id of
 * every sign-in event already used, so a captured sign-in request cannot mint
 * a second session.
 */

const KIND_HTTP_AUTH = 27235
/** Remote signers can take a while to answer, so the event may be a few minutes old. */
const MAX_AGE_S = 300
const MAX_SKEW_S = 60
const SESSION_DAYS = 30

export interface Claimant {
  /** 64 lowercase hex characters */
  pubkey: string
}

const secure = process.env.NODE_ENV === 'production'
const COOKIE = secure ? '__Host-claimant-session' : 'claimant-session'

const sessionSecret = process.env.CLAIMANT_SESSION_SECRET ?? ''

/** Claimant sign-in signs sessions with CLAIMANT_SESSION_SECRET, 32+ characters. */
export const isClaimantSessionConfigured = sessionSecret.length >= 32

function sessionKey(): Buffer {
  if (!isClaimantSessionConfigured)
    throw new Error('CLAIMANT_SESSION_SECRET (32+ characters) is required')
  return createHash('sha256').update(`claimant-session:${sessionSecret}`).digest()
}

const sign = (payload: string) =>
  createHmac('sha256', sessionKey()).update(payload).digest('base64url')

function seal(claimant: Claimant): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400
  const payload = Buffer.from(JSON.stringify({ pubkey: claimant.pubkey, exp })).toString(
    'base64url',
  )
  return `${payload}.${sign(payload)}`
}

/** What the cookie carries; open() checks the values. */
const SessionPayload = z.object({ pubkey: z.unknown().optional(), exp: z.unknown().optional() })

function open(value: string): Claimant | null {
  const [payload, mac = ''] = value.split('.')
  if (payload === '' || mac === '') return null
  const want = Buffer.from(sign(payload))
  const got = Buffer.from(mac)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  try {
    const { pubkey, exp } = SessionPayload.parse(
      JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
    )
    if (typeof pubkey !== 'string' || !/^[0-9a-f]{64}$/.test(pubkey)) return null
    if (typeof exp !== 'number' || exp < Date.now() / 1000) return null
    return { pubkey }
  } catch {
    return null
  }
}

/**
 * Claimant writes come only from this site's pages. SameSite=Lax alone lets a
 * sibling origin on the same site post with the cookie, so check Origin too.
 */
export function isSameOrigin(request: Request): boolean {
  return request.headers.get('origin') === new URL(getBaseUrl()).origin
}

const tag = (event: Event, name: string): string | undefined =>
  event.tags.find((t) => t[0] === name)?.[1]

/**
 * The sign-in event as sent. Its fields are checked against what was signed
 * (verifyEvent) and what we asked for (isValidSignIn); here only their types.
 */
const SentEvent = z.object({
  id: z.string(),
  pubkey: z.string(),
  created_at: z.number(),
  kind: z.number(),
  tags: z.array(z.array(z.string())),
  content: z.string(),
  sig: z.string(),
})

/** The random bytes the event commits to, as the body carries them. */
const SignInBody = z.object({ nonce: z.string().regex(/^[0-9a-f]{64}$/) })

/** A NIP-98 event for this sign-in: recent, for this URL and method, over this body, and signed. */
function isValidSignIn(event: Event, body: string): boolean {
  const now = Math.floor(Date.now() / 1000)
  const fresh = event.created_at >= now - MAX_AGE_S && event.created_at <= now + MAX_SKEW_S
  return (
    event.kind === KIND_HTTP_AUTH &&
    fresh &&
    tag(event, 'u') === `${getBaseUrl()}${CLAIMANT_SESSION_PATH}` &&
    tag(event, 'method')?.toUpperCase() === 'POST' &&
    tag(event, 'payload') === createHash('sha256').update(body).digest('hex') &&
    verifyEvent(event)
  )
}

/**
 * The event in `Authorization: Nostr <base64 event>`, or why there isn't one.
 * JSON that isn't an event is 'invalid': it fails later, as a bad signature would.
 */
function readAuthEvent(request: Request): Event | 'missing' | 'unreadable' | 'invalid' {
  const header = request.headers.get('authorization') ?? ''
  if (!header.startsWith('Nostr ')) return 'missing'
  let sent: unknown
  try {
    sent = JSON.parse(Buffer.from(header.slice(6), 'base64').toString('utf8'))
  } catch {
    return 'unreadable'
  }
  const parsed = SentEvent.safeParse(sent)
  return parsed.success ? parsed.data : 'invalid'
}

/** True when the body is JSON carrying a 64-hex nonce. */
function hasNonce(body: string): boolean {
  try {
    return SignInBody.safeParse(JSON.parse(body)).success
  } catch {
    return false
  }
}

/**
 * Checks a NIP-98 sign-in: `Authorization: Nostr <base64 event>` over a POST
 * whose JSON body carries random bytes the event commits to (`payload` tag).
 * The event alone is useless without the body, and each event signs in once.
 * Returns the claimant and sets the session cookie, or returns an error.
 */
export async function signIn(
  request: Request,
): Promise<{ ok: true; claimant: Claimant } | { ok: false; error: string }> {
  if (!isSameOrigin(request))
    return { ok: false, error: `Sign in from ${new URL(getBaseUrl()).host}.` }
  if (request.headers.get('content-type')?.startsWith('application/json') !== true)
    return { ok: false, error: 'Bad request.' }

  const event = readAuthEvent(request)
  if (event === 'missing') return { ok: false, error: 'Missing sign-in event.' }
  if (event === 'unreadable') return { ok: false, error: 'Unreadable sign-in event.' }

  const body = await request.text()
  if (!hasNonce(body)) return { ok: false, error: 'Bad request.' }

  if (event === 'invalid' || !isValidSignIn(event, body))
    return { ok: false, error: "That sign-in didn't check out. Try again." }

  // One use per event. Rows only need to outlive the event's acceptance window.
  await pool.query(`DELETE FROM nostr_auth_events WHERE expires_at < now()`)
  const { rowCount } = await pool.query(
    `INSERT INTO nostr_auth_events (id, expires_at) VALUES ($1, to_timestamp($2)) ON CONFLICT (id) DO NOTHING`,
    [event.id, event.created_at + MAX_AGE_S + MAX_SKEW_S],
  )
  if ((rowCount ?? 0) === 0)
    return { ok: false, error: 'That sign-in was already used. Try again.' }

  const claimant = { pubkey: event.pubkey }
  ;(await cookies()).set(COOKIE, seal(claimant), {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  })
  return { ok: true, claimant }
}

export async function signOut(): Promise<void> {
  ;(await cookies()).delete(COOKIE)
}

/** The signed-in claimant, or null. */
export async function getClaimant(): Promise<Claimant | null> {
  const value = (await cookies()).get(COOKIE)?.value
  return hasText(value) ? open(value) : null
}
