import { BunkerSigner } from 'nostr-tools/nip46'
import { SimplePool } from 'nostr-tools/pool'
import type { WindowNostr } from 'nostr-tools/nip07'
import type { Signer } from 'nostr-tools/signer'
import { readApiError } from '@/lib/json'
import { CLAIMANT_SESSION_PATH as SIGN_IN_PATH } from '@/lib/portal/config'

/**
 * Signing in with nostr, without the UI: a signer signs a NIP-98 event over a
 * random body, and the server checks it (lib/portal/nostr-session.ts).
 */

declare global {
  interface Window {
    nostr?: WindowNostr
  }
}

export const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

async function sha256Hex(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))
}

/**
 * Remote signers talk to us over relays. A phone drops this tab's sockets while
 * the signer app is in front, so the pool reconnects, and a slow relay gets
 * longer than the default 3 s to answer on mobile data.
 */
export function remotePool(): SimplePool {
  const pool = new SimplePool({ enableReconnect: true })
  pool.maxWaitForConnection = 10_000
  return pool
}

/** How long a remote signer has to answer one request: time to switch apps and approve. */
export const REMOTE_TIMEOUT_MS = 180_000

/** A failure as an Error; anything else reads as the generic sign-in failure. */
const asError = (err: unknown): Error =>
  err instanceof Error ? err : new Error('Sign-in failed. Try again.')

/**
 * Asks, and asks again each time this tab comes back to the front, until one
 * answer arrives. An answer the signer sent while the tab was in the background
 * is gone: relays don't keep NIP-46 messages. Fails when the last open ask fails.
 */
function askUntilAnswered<T>(ask: () => Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    let open = 0
    const onVisible = () => {
      if (document.visibilityState === 'visible') attempt()
    }
    const settle = (finish: () => void) => {
      document.removeEventListener('visibilitychange', onVisible)
      finish()
    }
    const attempt = () => {
      open++
      ask().then(
        (value) => settle(() => resolve(value)),
        (err: unknown) => {
          if (--open === 0) settle(() => reject(asError(err)))
        },
      )
    }
    signal.addEventListener('abort', () => settle(() => reject(asError(signal.reason))), {
      once: true,
    })
    document.addEventListener('visibilitychange', onVisible)
    attempt()
  })
}

/**
 * Signs a NIP-98 event over a random body and posts it. The server checks the
 * event, uses it once, and sets the session cookie.
 */
export async function signInWith(signer: Signer, signal: AbortSignal): Promise<void> {
  const body = JSON.stringify({ nonce: hex(crypto.getRandomValues(new Uint8Array(32))) })
  const payload = await sha256Hex(body)
  const sign = () =>
    signer.signEvent({
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000),
      tags: [
        ['u', `${window.location.origin}${SIGN_IN_PATH}`],
        ['method', 'POST'],
        ['payload', payload],
      ],
      content: '',
    })
  // An extension answers in this tab, so only a remote signer is asked again
  const event = signer instanceof BunkerSigner ? await askUntilAnswered(sign, signal) : await sign()
  const res = await fetch(SIGN_IN_PATH, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Nostr ${btoa(JSON.stringify(event))}`,
    },
    body,
  })
  if (!res.ok) throw new Error(await readApiError(res, 'Sign-in failed. Try again.'))
}

export async function signOut(): Promise<void> {
  await fetch(SIGN_IN_PATH, { method: 'DELETE' })
}
