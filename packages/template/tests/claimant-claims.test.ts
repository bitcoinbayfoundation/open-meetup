import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { nip17, nip19 } from 'nostr-tools'
import { Relay, useWebSocketImplementation as setWebSocketImplementation } from 'nostr-tools/relay'
import { WebSocket } from 'undici'
import { appUrl, claimant } from './support/claimant'
import { lnurlServer } from './support/wallets'

/**
 * A claimant is a pubkey, end to end against a running app with a local
 * relay (NOSTR_DM_RELAYS in the app's env) and LIGHTNING_NETWORK=regtest, so
 * the app accepts the test's Lightning address on localhost:
 *   CLAIMANT_TEST_URL=http://localhost:3198 NOSTR_TEST_RELAY=ws://127.0.0.1:7777 \
 *     pnpm exec tsx --test tests/claimant-claims.test.ts
 * Files claims on `work-the-door`, which takes no merchant and has no spot
 * limit: an example bounty from scripts/seed-portal-demo.ts, so seed first.
 */

setWebSocketImplementation(WebSocket)
const relayUrl = process.env.NOSTR_TEST_RELAY ?? 'ws://127.0.0.1:7777'
const SLUG = 'work-the-door'

let lnurl: Awaited<ReturnType<typeof lnurlServer>>
before(async () => {
  lnurl = await lnurlServer()
})
after(() => lnurl.close())

async function file(who: Awaited<ReturnType<typeof claimant>>, extra: object = {}) {
  return who.call('/api/bounties/claims', {
    method: 'POST',
    body: JSON.stringify({
      slug: SLUG,
      name: 'test door person',
      proof_links: [],
      proof_files: [],
      payout: lnurl.address('door'),
      ...extra,
    }),
  })
}

/** Gift wraps addressed to `pubkey` on the test relay, opened with their key. */
async function dmsFor(key: Uint8Array, pubkey: string): Promise<string[]> {
  const relay = await Relay.connect(relayUrl)
  try {
    const wraps = await new Promise<Parameters<typeof nip17.unwrapEvent>[0][]>((resolve) => {
      const got: Parameters<typeof nip17.unwrapEvent>[0][] = []
      const sub = relay.subscribe([{ kinds: [1059], '#p': [pubkey] }], {
        onevent: (e) => got.push(e),
        oneose: () => {
          sub.close()
          resolve(got)
        },
      })
    })
    return wraps.map((w) => nip17.unwrapEvent(w, key).content)
  } finally {
    relay.close()
  }
}

test('a signed-in claimant files a claim as their pubkey and gets a DM', async () => {
  const alice = await claimant()
  const res = await file(alice)
  assert.equal(res.status, 200, await res.clone().text())
  const claim: { id: string; status: string; duplicate: boolean } = await res.json()
  assert.equal(claim.status, 'claimed')
  assert.equal(claim.duplicate, false)

  const again = await (await file(alice, { payout: 'not a wallet', name: 'someone else' })).json()
  assert.equal(
    again.id,
    claim.id,
    'a second claim on the same bounty lands on the first, before its fields are checked',
  )
  assert.equal(again.duplicate, true)

  const page = await alice.call(`/claims/${claim.id}`)
  assert.equal(page.status, 200)
  assert.match(await page.text(), /test door person/)

  const mine = await (await alice.call('/claims')).text()
  assert.match(mine, new RegExp(claim.id.slice(0, 6)))

  const { getPublicKey } = await import('nostr-tools/pure')
  const pubkey = getPublicKey(alice.key)
  let dms: string[] = []
  for (let i = 0; i < 10 && dms.length === 0; i++) {
    dms = await dmsFor(alice.key, pubkey)
    if (dms.length === 0) await new Promise((r) => setTimeout(r, 300))
  }
  assert.equal(dms.length, 1, 'one DM for one claim')
  assert.match(dms[0], /Work the door/i)
  assert.match(dms[0], new RegExp(`/claims/${claim.id}`))
})

test('a claim says where its sats go', async () => {
  const alice = await claimant()
  for (const payout of [undefined, '', '   ']) {
    const res = await file(alice, { payout })
    assert.equal(res.status, 400, `payout ${JSON.stringify(payout)}`)
    const body = await res.json()
    assert.equal(body.field, 'payout')
    assert.match(body.error, /Paste a Lightning address/)
  }
  assert.match(await (await alice.call('/claims')).text(), /No claims yet/, 'nothing was filed')
})

test('only the claimant can see or add to their claim', async () => {
  const alice = await claimant()
  const mallory = await claimant()
  const { id }: { id: string } = await (await file(alice)).json()

  assert.equal((await mallory.call(`/claims/${id}`)).status, 404)
  const proof = await mallory.call(`/api/claims/${id}/proof`, {
    method: 'POST',
    body: JSON.stringify({ notes: 'mine now' }),
  })
  assert.equal(proof.status, 404)

  const own = await alice.call(`/api/claims/${id}/proof`, {
    method: 'POST',
    body: JSON.stringify({
      notes: 'door shift done',
      proof_links: ['https://example.com/door.jpg'],
    }),
  })
  assert.equal(own.status, 200, await own.clone().text())
  assert.equal((await own.json()).status, 'in_review')

  const anonymous = await (await fetch(new URL(`/claims/${id}`, appUrl))).text()
  assert.match(
    anonymous,
    /Sign in with the nostr key you claimed with/,
    'signed out, the page asks to sign in',
  )
  assert.doesNotMatch(anonymous, /door shift done/, 'and shows none of the claim')
})

test('a note alone keeps a held claim on hold', async () => {
  const alice = await claimant()
  const { id }: { id: string } = await (await file(alice)).json()
  const noted = await alice.call(`/api/claims/${id}/proof`, {
    method: 'POST',
    body: JSON.stringify({ notes: 'shift is next Friday' }),
  })
  assert.equal(noted.status, 200, await noted.clone().text())
  assert.equal((await noted.json()).status, 'claimed')
})

test('a receipt bounty needs the receipt total', async () => {
  const alice = await claimant()
  const without = await file(alice, { slug: 'supplies-reimbursement' })
  assert.equal(without.status, 400)
  assert.match((await without.json()).error, /receipt total/)
  const withTotal = await file(alice, { slug: 'supplies-reimbursement', amount_requested: '20' })
  assert.equal(withTotal.status, 200, await withTotal.clone().text())
})

test('claiming needs a session from this site', async () => {
  const body = JSON.stringify({ slug: SLUG, name: 'nobody', proof_links: [], proof_files: [] })
  const signedOut = await fetch(new URL('/api/bounties/claims', appUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: appUrl.origin },
    body,
  })
  assert.equal(signedOut.status, 401)

  const alice = await claimant()
  const crossSite = await alice.call('/api/bounties/claims', {
    method: 'POST',
    body,
    headers: { Origin: 'https://evil.example' },
  })
  assert.equal(crossSite.status, 403)
})

test('a contributor page shows only claims they put their name on', async () => {
  const shy = await claimant()
  await file(shy, { show_on_ledger: false })
  const { getPublicKey } = await import('nostr-tools/pure')
  const npub = nip19.npubEncode(getPublicKey(shy.key))
  assert.equal((await fetch(new URL(`/contributors/${npub}`, appUrl))).status, 404)
  assert.equal((await fetch(new URL(`/contributors/not-an-npub`, appUrl))).status, 404)
})
