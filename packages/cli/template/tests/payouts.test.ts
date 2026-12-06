import './support/ldk-env'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import type { Client } from 'pg'
import * as ldk from '../lib/ldk'
import { db, makeAdmin } from './support/admin'
import { claimant } from './support/claimant'
import { lnurlServer, nwcWallet, payee } from './support/wallets'

/**
 * Paying claims, end to end: the running app pays the regtest payee through
 * the regtest payer's LDK Server, with an admin's authenticator code.
 *   source <regtest>/env.sh && CLAIMANT_TEST_URL=http://localhost:3198 \
 *   ADMIN_TEST_DATABASE_URL=… ADMIN_TEST_AUTH_SECRET=… NODE_OPTIONS=--conditions=react-server \
 *     pnpm exec tsx --test --test-concurrency=1 tests/payouts.test.ts
 * `work-the-door`, an example bounty from scripts/seed-portal-demo.ts (seed
 * first), pays a fixed 10,000 sats.
 */

const relayUrl = process.env.NOSTR_TEST_RELAY ?? 'ws://127.0.0.1:7777'
const SLUG = 'work-the-door'
const AWARD = 10_000

let client: Client
let lnurl: Awaited<ReturnType<typeof lnurlServer>>
let wallet: Awaited<ReturnType<typeof nwcWallet>>

before(async () => {
  client = db()
  await client.connect()
  lnurl = await lnurlServer()
  wallet = await nwcWallet(relayUrl, ['get_info', 'make_invoice'])
})
after(async () => {
  lnurl.close()
  wallet.close()
  await client.end()
})

/** A claim in review, with proof and a destination. */
async function claimInReview(payout: string) {
  const who = await claimant()
  const res = await who.call('/api/bounties/claims', {
    method: 'POST',
    body: JSON.stringify({
      slug: SLUG,
      name: 'door person',
      proof_links: ['https://example.com/door.jpg'],
      proof_files: [],
      payout,
    }),
  })
  const body = await res.json()
  assert.equal(res.status, 200, JSON.stringify(body))
  assert.equal(body.status, 'in_review')
  return { who, id: body.id as string }
}

async function act(admin: Awaited<ReturnType<typeof makeAdmin>>, id: string, body: object) {
  const res = await admin.call(`/api/admin/bounty-claims/${id}`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}

const pay = async (admin: Awaited<ReturnType<typeof makeAdmin>>, id: string, extra: object = {}) =>
  act(admin, id, {
    action: 'pay',
    award_sats: AWARD,
    destination_rev: 0,
    totp: await admin.code(),
    ...extra,
  })

async function attempts(claimId: string) {
  const { rows } = await client.query(
    `SELECT * FROM payout_attempts WHERE claim_id = $1 ORDER BY created_at`,
    [claimId],
  )
  return rows
}

test('one click pays each kind of destination, once, with proof', async () => {
  for (const [label, payout] of [
    ['lightning address', lnurl.address('door')],
    ['NWC', wallet.uri],
    ['BOLT12 offer', payee('offer')],
  ] as const) {
    const admin = await makeAdmin(client)
    const { who, id } = await claimInReview(payout)
    const res = await pay(admin, id)
    assert.equal(res.status, 200, `${label}: ${JSON.stringify(res.body)}`)
    assert.equal(res.body.claim.status, 'paid', `${label}: ${String(res.body.message)}`)
    assert.equal(
      res.body.claim.payout_destination_label,
      null,
      `${label}: the destination is gone once paid`,
    )
    assert.equal(
      res.body.claim.payout_destination,
      undefined,
      `${label}: the sealed destination never leaves the server`,
    )

    const [attempt] = await attempts(id)
    assert.equal(attempt.state, 'succeeded', label)
    assert.ok(attempt.preimage, `${label}: the node's preimage is the proof`)
    const onNode = await ldk.find(
      attempt.target,
      attempt.id,
      Math.floor(Date.parse(attempt.created_at) / 1000) - 5,
    )
    assert.equal(onNode.length, 1, `${label}: exactly one payment on the node`)
    assert.equal(onNode[0].status, 'succeeded')
    assert.equal(onNode[0].amountMsat, BigInt(AWARD * 1000), `${label}: exactly the award`)

    const again = await pay(admin, id)
    assert.equal(again.status, 409, `${label}: a paid claim can't be paid again`)

    const page = await (await who.call(`/claims/${id}`)).text()
    assert.match(page, new RegExp(attempt.preimage), `${label}: the claimant sees the proof`)
  }
})

test('a wallet that hands back the wrong invoice is never paid', async () => {
  for (const mode of ['wrong_amount', 'wrong_hash'] as const) {
    const admin = await makeAdmin(client)
    const { id } = await claimInReview(lnurl.address(`bad-${mode}`))
    lnurl.misbehave(mode)
    try {
      const res = await pay(admin, id)
      assert.equal(res.status, 200, JSON.stringify(res.body))
      assert.equal(res.body.claim.status, 'approved', mode)
      assert.match(res.body.message, /not paid/, mode)
    } finally {
      lnurl.misbehave('none')
    }
    assert.deepEqual(await attempts(id), [], `${mode}: nothing was sent, so no attempt exists`)

    // fixed, the same claim pays (with the next code: the last one is spent)
    const retry = await pay(admin, id, { totp: await admin.codeAt(1) })
    assert.equal(retry.body.claim.status, 'paid', `${mode}: ${String(retry.body.message)}`)
  }
  wallet.misbehave('wrong_amount')
  try {
    const admin = await makeAdmin(client)
    const { id } = await claimInReview(wallet.uri)
    const res = await pay(admin, id)
    assert.equal(
      res.body.claim.status,
      'approved',
      "an NWC wallet can't pick its own amount either",
    )
  } finally {
    wallet.misbehave('none')
  }
})

test('the authenticator code authorizes one payout, for the destination the admin saw', async () => {
  const admin = await makeAdmin(client)
  const { id } = await claimInReview(lnurl.address('stepup'))

  assert.equal((await pay(admin, id, { totp: '000000' })).status, 401, 'a wrong code')
  assert.equal(
    (await act(admin, id, { action: 'pay', award_sats: AWARD, destination_rev: 0 })).status,
    400,
    'no code',
  )
  assert.equal(
    (await pay(admin, id, { destination_rev: 7 })).status,
    409,
    "a destination the admin didn't see",
  )

  const code = await admin.code()
  const first = await pay(admin, id, { totp: code })
  assert.equal(first.body.claim.status, 'paid')
  const { id: other } = await claimInReview(lnurl.address('stepup-two'))
  const reused = await pay(admin, other, { totp: code })
  assert.equal(reused.status, 401, 'a code pays once')
  assert.match(reused.body.error, /already used/)
  assert.deepEqual(await attempts(other), [])
})

test('wrong codes lock step-up', async () => {
  const admin = await makeAdmin(client)
  const { id } = await claimInReview(lnurl.address('lockout'))
  for (let i = 0; i < 5; i++)
    assert.equal((await pay(admin, id, { totp: String(100000 + i) })).status, 401)
  const locked = await pay(admin, id)
  assert.equal(locked.status, 429, 'the sixth try is refused even with the right code')
  assert.deepEqual(await attempts(id), [])
})

test('two clicks at once send one payment', async () => {
  const admin = await makeAdmin(client)
  const { id } = await claimInReview(lnurl.address('race'))
  const [firstCode, secondCode] = await Promise.all([admin.code(), admin.codeAt(1)])
  const [a, b] = await Promise.all([
    pay(admin, id, { totp: firstCode }),
    pay(admin, id, { totp: secondCode }),
  ])
  const paid = [a, b].filter((r) => r.body.claim?.status === 'paid')
  assert.equal(paid.length, 1, `exactly one click pays: ${JSON.stringify([a.body, b.body])}`)
  const rows = await attempts(id)
  assert.equal(rows.length, 1, 'one attempt')
  assert.equal(rows[0].state, 'succeeded')
})

test('a payment the node never saw stays locked until an admin releases it', async () => {
  const admin = await makeAdmin(client)
  const { id } = await claimInReview(lnurl.address('lost'))
  // A payment that never reached the node: an attempt for an invoice it never paid, started 11 minutes ago
  const invoice = payee('invoice', String(AWARD))
  const { hash } = await ldk.decodeInvoice(invoice)
  const attemptId = randomUUID()
  await client.query(
    `INSERT INTO payout_attempts (id, claim_id, actor, award_sats, destination_rev, destination_label, target, bolt11_hash, state, created_at)
     VALUES ($1, $2, 'test', $3, 0, 'lost@test', $4, $5, 'sending', now() - interval '11 minutes')`,
    [attemptId, id, AWARD, { rail: 'bolt11', invoice, hash }, hash],
  )
  await client.query(`UPDATE bounty_claims SET status = 'paying', award_sats = $2 WHERE id = $1`, [
    id,
    AWARD,
  ])

  assert.equal(
    (await act(admin, id, { action: 'close', note: 'nope' })).status,
    409,
    'no closing while paying',
  )
  assert.equal((await pay(admin, id)).status, 409, 'no second payment while one is in flight')
  const checked = await act(admin, id, { action: 'settle' })
  assert.equal(checked.body.claim.status, 'paying', 'nothing on the node is not a failure')

  const noCode = await act(admin, id, {
    action: 'release',
    attempt_id: attemptId,
    note: 'checked the node',
    totp: '000000',
  })
  assert.equal(noCode.status, 401)
  const released = await act(admin, id, {
    action: 'release',
    attempt_id: attemptId,
    note: 'checked the node',
    totp: await admin.code(),
  })
  assert.equal(released.status, 200, JSON.stringify(released.body))
  assert.equal(released.body.claim.status, 'approved')

  const paid = await pay(admin, id, { totp: await admin.codeAt(1) })
  assert.equal(paid.body.claim.status, 'paid', paid.body.message)
  const rows = await attempts(id)
  assert.deepEqual(
    rows.map((r) => [r.state, r.failed_by]),
    [
      ['failed', 'released'],
      ['succeeded', null],
    ],
  )
})

/** A claim with a payment in flight, as payClaim leaves it just before it sends: attempt "sending", claim "paying". */
async function inFlight(name: string, opts: { minutesAgo?: number } = {}) {
  const { who, id } = await claimInReview(lnurl.address(name))
  const invoice = payee('invoice', String(AWARD))
  const { hash } = await ldk.decodeInvoice(invoice)
  const attemptId = randomUUID()
  await client.query(
    `INSERT INTO payout_attempts (id, claim_id, actor, award_sats, destination_rev, destination_label, target, bolt11_hash, state, created_at)
     VALUES ($1, $2, 'test', $3, 0, $4, $5, $6, 'sending', now() - make_interval(mins => $7))`,
    [
      attemptId,
      id,
      AWARD,
      `${name}@test`,
      { rail: 'bolt11', invoice, hash },
      hash,
      opts.minutesAgo ?? 0,
    ],
  )
  await client.query(`UPDATE bounty_claims SET status = 'paying', award_sats = $2 WHERE id = $1`, [
    id,
    AWARD,
  ])
  return { who, id, attemptId, target: { rail: 'bolt11' as const, invoice, hash } }
}

test('a live payment settled from many places at once is recorded once', async () => {
  const admin = await makeAdmin(client)
  const { id, attemptId, target } = await inFlight('settle-many')
  // The node pays it (the test plays payClaim's send), and the attempt still says "sending"
  const sent = await ldk.send(target, AWARD, attemptId)
  assert.equal(sent.outcome, 'accepted')
  for (let i = 0; i < 40 && (await ldk.getPayment(target.hash))?.status !== 'succeeded'; i++)
    await new Promise((r) => setTimeout(r, 250))

  // The cron, page loads and the review panel can all settle at once; each reaches the node and the writer
  const results = await Promise.all(
    Array.from({ length: 6 }, () => act(admin, id, { action: 'settle' })),
  )
  assert.ok(
    results.every((r) => r.status === 200),
    JSON.stringify(results.map((r) => r.status)),
  )
  const { rows: events } = await client.query(
    `SELECT action FROM bounty_claim_events WHERE claim_id = $1 AND action IN ('paid', 'pay_failed', 'pay_resumed')`,
    [id],
  )
  assert.deepEqual(
    events.map((r) => r.action),
    ['paid'],
    'one payment, recorded once',
  )
  const { rows: dms } = await client.query(
    `SELECT note FROM bounty_claim_events WHERE claim_id = $1 AND action IN ('dm_sent', 'dm_failed') AND note LIKE 'paid%'`,
    [id],
  )
  assert.equal(dms.length, 1, 'one paid DM')
  const rows = await attempts(id)
  assert.deepEqual(
    rows.map((r) => [r.id, r.state]),
    [[attemptId, 'succeeded']],
  )
  const { rows: claim } = await client.query(`SELECT status FROM bounty_claims WHERE id = $1`, [id])
  assert.equal(claim[0].status, 'paid')
})

test("a release only acts on the claim's own attempt", async () => {
  const admin = await makeAdmin(client)
  // Claim A's payment is release-eligible: never on the node, started 11 minutes ago
  const a = await inFlight('release-a', { minutesAgo: 11 })
  const { id: b } = await claimInReview(lnurl.address('release-b'))

  const crossed = await act(admin, b, {
    action: 'release',
    attempt_id: a.attemptId,
    note: 'x',
    totp: await admin.code(),
  })
  assert.equal(crossed.status, 404, "claim B's route can't release claim A's payment")
  assert.equal(
    (
      await act(admin, b, {
        action: 'release',
        attempt_id: 'not-a-uuid',
        note: 'x',
        totp: await admin.code(),
      })
    ).status,
    404,
  )
  assert.equal(
    (
      await act(admin, b, {
        action: 'release',
        attempt_id: randomUUID(),
        note: 'x',
        totp: await admin.code(),
      })
    ).status,
    404,
  )

  const [attempt] = await attempts(a.id)
  assert.equal(attempt.state, 'sending', "claim A's payment is untouched")
  const { rows } = await client.query(
    `SELECT id, status FROM bounty_claims WHERE id = ANY($1) ORDER BY id`,
    [[a.id, b]],
  )
  assert.deepEqual(Object.fromEntries(rows.map((r) => [r.id, r.status])), {
    [a.id]: 'paying',
    [b]: 'in_review',
  })
})

test('a released payment that lands blocks paying its claimant again for the bounty, on any claim', async () => {
  const admin = await makeAdmin(client)
  const first = await inFlight('released-then-closed', { minutesAgo: 11 })
  const released = await act(admin, first.id, {
    action: 'release',
    attempt_id: first.attemptId,
    note: 'checked the node',
    totp: await admin.code(),
  })
  assert.equal(released.body.claim.status, 'approved', JSON.stringify(released.body))
  const closed = await act(admin, first.id, { action: 'close', note: 'paying them on a new claim' })
  assert.equal(closed.body.claim.status, 'closed')

  // The released payment reaches the node after all (the test plays the late send)
  const sent = await ldk.send(first.target, AWARD, first.attemptId)
  assert.equal(sent.outcome, 'accepted')
  for (let i = 0; i < 40 && (await ldk.getPayment(first.target.hash))?.status !== 'succeeded'; i++)
    await new Promise((r) => setTimeout(r, 250))

  // The same claimant claims the bounty again: paying that claim must stop
  const again = await first.who.call('/api/bounties/claims', {
    method: 'POST',
    body: JSON.stringify({
      slug: SLUG,
      name: 'door person',
      proof_links: ['https://example.com/door.jpg'],
      proof_files: [],
      payout: lnurl.address('released-then-closed-2'),
    }),
  })
  const second = await again.json()
  assert.equal(second.duplicate, false, "a closed claim isn't open, so this is a new claim")
  const res = await pay(admin, second.id, { totp: await admin.codeAt(1) })
  assert.equal(res.status, 409, JSON.stringify(res.body))
  assert.match(
    res.body.error,
    /released earlier \(on this claimant's earlier claim for this bounty\)/,
  )
  assert.deepEqual(await attempts(second.id), [], 'nothing was sent for the second claim')
})

test("a destination that can't be opened is refused before the code is used", async () => {
  const admin = await makeAdmin(client)
  const { id } = await claimInReview(lnurl.address('bad-seal'))
  await client.query(
    `UPDATE bounty_claims SET payout_destination = 'v1.AAAAAAAAAAAAAAAA.AAAA.AAAAAAAAAAAAAAAAAAAAAA' WHERE id = $1`,
    [id],
  )
  const code = await admin.code()
  const res = await pay(admin, id, { totp: code })
  assert.equal(res.status, 409, JSON.stringify(res.body))
  assert.match(res.body.error, /can't be read/)
  assert.match(res.body.error, /code wasn't used/)
  assert.deepEqual(await attempts(id), [])

  const { id: other } = await claimInReview(lnurl.address('bad-seal-other'))
  const paid = await pay(admin, other, { totp: code })
  assert.equal(
    paid.body.claim?.status,
    'paid',
    `the same code still pays: ${JSON.stringify(paid.body)}`,
  )
})

test("an approved claim says why it isn't paid, on the claim page and in a resent DM", async () => {
  const admin = await makeAdmin(client)
  const { who, id } = await claimInReview(lnurl.address('why-not'))
  lnurl.misbehave('wrong_amount')
  try {
    const res = await pay(admin, id)
    assert.equal(res.body.claim.status, 'approved', JSON.stringify(res.body))
  } finally {
    lnurl.misbehave('none')
  }
  const page = await (await who.call(`/claims/${id}`)).text()
  assert.match(
    page,
    /The wallet asked for a different amount than 10,000 sats/,
    'the claimant sees the reason',
  )

  const resent = await act(admin, id, { action: 'resend' })
  assert.equal(resent.status, 200, JSON.stringify(resent.body))
  const { rows } = await client.query(
    `SELECT action, note FROM bounty_claim_events WHERE claim_id = $1 AND action IN ('dm_sent', 'dm_failed') ORDER BY created_at DESC LIMIT 1`,
    [id],
  )
  assert.match(rows[0].note, /^resend/, 'the resend was a DM attempt')
})

test('a claim is paid against the award it was filed under', async () => {
  const admin = await makeAdmin(client)
  const { id } = await claimInReview(lnurl.address('terms'))
  const { rows } = await client.query<{ id: string }>(`SELECT id FROM bounties WHERE slug = $1`, [
    SLUG,
  ])
  const edit = (award_sats: number) =>
    admin.call(`/api/admin/bounties/${rows[0].id}`, {
      method: 'PATCH',
      body: JSON.stringify({ award_sats }),
    })
  assert.equal((await edit(AWARD * 2)).status, 200)
  try {
    // The posted award is the claim's, so paying it needs no reason
    const res = await pay(admin, id)
    assert.equal(res.status, 200, JSON.stringify(res.body))
    assert.equal(res.body.claim.status, 'paid', res.body.message)
    assert.equal(res.body.claim.award_sats, AWARD)
  } finally {
    assert.equal((await edit(AWARD)).status, 200)
  }
})

test('staff hear when a needs-info claim answers with a new destination, and it goes back into review', async () => {
  const admin = await makeAdmin(client)
  const { who, id } = await claimInReview(lnurl.address('asked'))
  const asked = await act(admin, id, {
    action: 'request_info',
    note: 'Which wallet should we pay?',
  })
  assert.equal(asked.body.claim.status, 'needs_info')
  const { rows: held } = await client.query(
    `SELECT hold_expires_at > now() + interval '29 days' AS later FROM bounty_claims WHERE id = $1`,
    [id],
  )
  assert.equal(held[0].later, true, 'the claimant has the full answer window')

  const put = await who.call(`/api/claims/${id}/destination`, {
    method: 'PUT',
    body: JSON.stringify({ payout: lnurl.address('asked-two'), rev: 0 }),
  })
  assert.equal(put.status, 200, await put.clone().text())
  const { rows } = await client.query(`SELECT status FROM bounty_claims WHERE id = $1`, [id])
  assert.equal(rows[0].status, 'in_review')
})

test('an unanswered question expires the claim and reopens its spot', async () => {
  const admin = await makeAdmin(client)
  const { who, id } = await claimInReview(lnurl.address('silent'))
  await act(admin, id, { action: 'request_info', note: 'Send a photo of the door.' })
  await client.query(
    `UPDATE bounty_claims SET hold_expires_at = now() - interval '1 minute' WHERE id = $1`,
    [id],
  )
  await who.call(`/claims/${id}`)
  const { rows } = await client.query(
    `SELECT status, payout_destination FROM bounty_claims WHERE id = $1`,
    [id],
  )
  assert.deepEqual(rows[0], { status: 'expired', payout_destination: null })
  const { rows: events } = await client.query(
    `SELECT note FROM bounty_claim_events WHERE claim_id = $1 AND action = 'expired'`,
    [id],
  )
  assert.match(events[0].note, /No answer to the reviewer/)
})
