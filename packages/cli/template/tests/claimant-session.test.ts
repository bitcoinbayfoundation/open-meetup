import assert from 'node:assert/strict'
import test from 'node:test'
import { generateSecretKey, getPublicKey } from 'nostr-tools/pure'
import { nip19 } from 'nostr-tools'
import {
  appUrl,
  sessionCookie,
  sessionUrl,
  signInRequest as attempt,
  type SignInOptions as Attempt,
} from './support/claimant'

/**
 * Claimant sign-in, end to end against a running app (pnpm dev). Signs real
 * NIP-98 events with a fresh key and checks the session it gets, and every
 * way a sign-in must be refused.
 *   CLAIMANT_TEST_URL=http://localhost:3198 pnpm exec tsx --test tests/claimant-session.test.ts
 */

test('a signed NIP-98 event signs in once, as its pubkey', async () => {
  const a = attempt()
  const res = await a.send()
  assert.equal(res.status, 200, await res.clone().text())
  const cookie = sessionCookie(res)
  assert.ok(cookie, 'sets the session cookie')
  const setCookie = res.headers.getSetCookie().join('\n')
  assert.match(setCookie, /HttpOnly/i)
  assert.match(setCookie, /SameSite=Lax/i)

  const who = await fetch(sessionUrl, { headers: { Cookie: cookie } })
  assert.equal(who.status, 200)
  assert.equal((await who.json()).npub, nip19.npubEncode(getPublicKey(a.key)))

  const replay = await a.send()
  assert.equal(replay.status, 401, 'the same signed request cannot sign in again')
  assert.equal(sessionCookie(replay), undefined)
})

test('a tampered session cookie is not a session', async () => {
  const res = await attempt().send()
  const cookie = sessionCookie(res)!
  const [name, value] = cookie.split('=')
  const [payload, mac] = value.split('.')
  const other = Buffer.from(
    JSON.stringify({ pubkey: 'f'.repeat(64), exp: 9_999_999_999 }),
  ).toString('base64url')
  for (const forged of [`${other}.${mac}`, `${payload}.${mac.slice(0, -2)}xx`, payload]) {
    const who = await fetch(sessionUrl, { headers: { Cookie: `${name}=${forged}` } })
    assert.equal(who.status, 401, forged)
  }
})

test('sign-in is refused when any part of the proof is off', async () => {
  const now = Math.floor(Date.now() / 1000)
  const cases: [string, Attempt][] = [
    ['relay-auth kind', { kind: 22242 }],
    ['another url', { u: 'https://evil.example/api/claimant/session' }],
    ['another method', { method: 'GET' }],
    ['too old', { createdAt: now - 600 }],
    ['from the future', { createdAt: now + 600 }],
    ['payload for another body', { payloadFor: JSON.stringify({ nonce: '0'.repeat(64) }) }],
    ['no nonce in the body', { body: JSON.stringify({}) }],
    ['cross-origin', { origin: 'https://evil.example' }],
  ]
  for (const [label, opts] of cases) {
    const res = await attempt(opts).send()
    assert.equal(res.status, 401, label)
    assert.equal(sessionCookie(res), undefined, label)
  }
})

test('a forged signature is refused', async () => {
  const a = attempt()
  const event = { ...a.event, pubkey: getPublicKey(generateSecretKey()) }
  const res = await fetch(sessionUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: appUrl.origin,
      Authorization: `Nostr ${Buffer.from(JSON.stringify(event)).toString('base64')}`,
    },
    body: a.body,
  })
  assert.equal(res.status, 401)
  // the untouched event still works, so the refusal above was the signature
  assert.equal((await a.send()).status, 200)
})

test('sign-out clears the session, and only from this site', async () => {
  const cookie = sessionCookie(await attempt().send())!
  const cross = await fetch(sessionUrl, {
    method: 'DELETE',
    headers: { Cookie: cookie, Origin: 'https://evil.example' },
  })
  assert.equal(cross.status, 403)
  const out = await fetch(sessionUrl, {
    method: 'DELETE',
    headers: { Cookie: cookie, Origin: appUrl.origin },
  })
  assert.equal(out.status, 200)
  assert.match(out.headers.getSetCookie().join('\n'), /claimant-session=;/)
})
