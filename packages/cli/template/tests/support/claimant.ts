import { createHash, randomBytes } from 'node:crypto'
import { finalizeEvent, generateSecretKey, type EventTemplate } from 'nostr-tools/pure'

/**
 * Test-side claimant: signs NIP-98 sign-in events the way the browser does
 * (components/portal/nostr-sign-in.tsx) and keeps the session cookie.
 */

export const appUrl = new URL(process.env.CLAIMANT_TEST_URL ?? 'http://localhost:3000')
if (!['localhost', '127.0.0.1'].includes(appUrl.hostname))
  throw new Error(`Refusing to test a non-local app: ${appUrl.origin}`)

export const SESSION_PATH = '/api/claimant/session'
export const sessionUrl = new URL(SESSION_PATH, appUrl).toString()

export interface SignInOptions {
  key?: Uint8Array
  kind?: number
  u?: string
  method?: string
  createdAt?: number
  body?: string
  payloadFor?: string
  origin?: string
}

/** One sign-in request, built but not sent. */
export function signInRequest(opts: SignInOptions = {}) {
  const key = opts.key ?? generateSecretKey()
  const body = opts.body ?? JSON.stringify({ nonce: randomBytes(32).toString('hex') })
  const template: EventTemplate = {
    kind: opts.kind ?? 27235,
    created_at: opts.createdAt ?? Math.floor(Date.now() / 1000),
    tags: [
      ['u', opts.u ?? sessionUrl],
      ['method', opts.method ?? 'POST'],
      [
        'payload',
        createHash('sha256')
          .update(opts.payloadFor ?? body)
          .digest('hex'),
      ],
    ],
    content: '',
  }
  const event = finalizeEvent(template, key)
  const init: RequestInit = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: opts.origin ?? appUrl.origin,
      Authorization: `Nostr ${Buffer.from(JSON.stringify(event)).toString('base64')}`,
    },
    body,
  }
  return { key, event, body, send: () => fetch(sessionUrl, init) }
}

export const sessionCookie = (res: Response) =>
  res.headers
    .getSetCookie()
    .find((c) => c.includes('claimant-session='))
    ?.split(';')[0]

type CallInit = Omit<RequestInit, 'headers'> & { headers?: Record<string, string> }

/** fetch against this site with a session cookie, its Origin and a JSON content type. */
export const callWithCookie =
  (cookie: string) =>
  (path: string, init: CallInit = {}) =>
    fetch(new URL(path, appUrl), {
      ...init,
      redirect: 'manual',
      headers: {
        Cookie: cookie,
        Origin: appUrl.origin,
        'Content-Type': 'application/json',
        ...init.headers,
      },
    })

/** A signed-in claimant: their key, and fetch with their cookie and this site's Origin. */
export async function claimant(key = generateSecretKey()) {
  const res = await signInRequest({ key }).send()
  if (res.status !== 200) throw new Error(`sign-in failed: ${res.status} ${await res.text()}`)
  const cookie = sessionCookie(res)!
  return { key, cookie, call: callWithCookie(cookie) }
}
