import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { claimant } from './support/claimant'
import { lnurlServer, nwcWallet, payee } from './support/wallets'

/**
 * Payout destinations, end to end: the running app (LIGHTNING_NETWORK=regtest,
 * LDK_SERVER_* pointing at the regtest payer, NOSTR_DM_RELAYS at the local relay),
 * and wallets backed by the regtest payee.
 *   source <regtest>/env.sh && CLAIMANT_TEST_URL=http://localhost:3198 \
 *     pnpm exec tsx --test tests/destinations.test.ts
 * Claims the example bounties scripts/seed-portal-demo.ts posts; seed first.
 */

const relayUrl = process.env.NOSTR_TEST_RELAY ?? 'ws://127.0.0.1:7777'
const SLUG = 'work-the-door'

let lnurl: Awaited<ReturnType<typeof lnurlServer>>
let receiveOnly: Awaited<ReturnType<typeof nwcWallet>>
let canSpend: Awaited<ReturnType<typeof nwcWallet>>

before(async () => {
  lnurl = await lnurlServer()
  receiveOnly = await nwcWallet(relayUrl, ['get_info', 'make_invoice', 'lookup_invoice'])
  canSpend = await nwcWallet(relayUrl, ['get_info', 'make_invoice', 'pay_invoice'])
})
after(() => {
  lnurl.close()
  receiveOnly.close()
  canSpend.close()
})

async function claimWith(payout: string) {
  const who = await claimant()
  const res = await who.call('/api/bounties/claims', {
    method: 'POST',
    body: JSON.stringify({
      slug: SLUG,
      name: 'destination tester',
      proof_links: [],
      proof_files: [],
      payout,
    }),
  })
  const body: { id: string; error: string } = await res.json()
  return { who, res, body }
}

test('each kind of destination is checked and kept with the claim', async () => {
  const cases: [string, string, RegExp][] = [
    ['lightning address', lnurl.address('alice'), /alice@127\.0\.0\.1/],
    ['receive-only NWC', receiveOnly.uri, /NWC wallet [0-9a-f]{8}… on 127\.0\.0\.1:7777/],
    ['BOLT12 offer', payee('offer'), /BOLT12 offer lno1/],
  ]
  for (const [label, payout, shown] of cases) {
    const { who, res, body } = await claimWith(payout)
    assert.equal(res.status, 200, `${label}: ${JSON.stringify(body)}`)
    const page = await (await who.call(`/claims/${body.id}`)).text()
    assert.match(page, shown, label)
    assert.doesNotMatch(
      page,
      /secret=|walletconnect/i,
      `${label}: the page never carries a connection secret`,
    )
  }
})

test("destinations we can't safely pay are refused when pasted", async () => {
  const cases: [string, string, RegExp][] = [
    ['NWC that can spend', canSpend.uri, /can spend/],
    ['one-time invoice', payee('invoice', '1000'), /one-time invoice/],
    ['BIP-353 address', '₿alice@example.com', /BIP-353/],
    ['address with no server', lnurl.address('nobody'), /no Lightning address server/],
    ["address that can't take the award", lnurl.address('tiny'), /can't receive 10,000 sats/],
    ['nonsense', 'send it to me please', /Paste a Lightning address/],
  ]
  for (const [label, payout, error] of cases) {
    const { res, body } = await claimWith(payout)
    assert.equal(res.status, 400, label)
    assert.match(body.error, error, label)
  }
})

test('an up-to bounty needs an address that can take some whole number of sats', async () => {
  // supplies-reimbursement pays "up to" its award
  const who = await claimant()
  const claim = (payout: string) =>
    who.call('/api/bounties/claims', {
      method: 'POST',
      body: JSON.stringify({
        slug: 'supplies-reimbursement',
        name: 'receipt person',
        amount_requested: '20',
        proof_links: [],
        proof_files: [],
        payout,
      }),
    })
  const none = await claim(lnurl.address('subsat'))
  assert.equal(none.status, 400, "a range below one sat can't be paid")
  const ok = await claim(lnurl.address('upto'))
  assert.equal(ok.status, 200, await ok.text())
})

test('the claimant changes the destination, once per revision, and only their own', async () => {
  const { who, body } = await claimWith(lnurl.address('first'))
  const put = (as: typeof who, payout: string, rev: number) =>
    as.call(`/api/claims/${body.id}/destination`, {
      method: 'PUT',
      body: JSON.stringify({ payout, rev }),
    })

  const changed = await put(who, lnurl.address('second'), 0)
  assert.equal(changed.status, 200, await changed.clone().text())
  assert.deepEqual(await changed.json(), { label: lnurl.address('second'), rev: 1 })

  assert.equal(
    (await put(who, lnurl.address('third'), 0)).status,
    409,
    "a stale revision can't overwrite",
  )
  const mallory = await claimant()
  assert.equal(
    (await put(mallory, lnurl.address('mallory'), 1)).status,
    404,
    'nobody else can change it',
  )
  assert.equal((await put(who, canSpend.uri, 1)).status, 400, 'a change is checked like a new one')

  const page = await (await who.call(`/claims/${body.id}`)).text()
  assert.match(page, /second@127\.0\.0\.1/)
})

test("claim pages from another origin can't change a destination", async () => {
  const { who, body } = await claimWith(lnurl.address('origin'))
  const res = await who.call(`/api/claims/${body.id}/destination`, {
    method: 'PUT',
    body: JSON.stringify({ payout: lnurl.address('evil'), rev: 0 }),
    headers: { Origin: 'https://evil.example' },
  })
  assert.equal(res.status, 403)
})
