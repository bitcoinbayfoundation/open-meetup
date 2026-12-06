import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { env } from './support/ldk-env'
import * as ldk from '../lib/ldk'
import { bindToRequest, grpcFrame } from '../lib/ldk/macaroon'

/**
 * The LDK Server client against a regtest payer and payee. Runs outside
 * Next: source the regtest env.sh first (docs/get-involved.md), then
 *   NODE_OPTIONS=--conditions=react-server pnpm exec tsx --test tests/ldk.test.ts
 * LDK_MACAROON_VECTORS points at upstream's ldk-server-macaroons/tests/data/macaroons-v2.txt.
 */

const payee = (...args: string[]) =>
  execFileSync(env('PAYEE_SH'), args, { encoding: 'utf8' }).trim()

async function settled(paymentId: string) {
  for (let i = 0; i < 60; i++) {
    const p = await ldk.getPayment(paymentId)
    if (p && p.status !== 'pending') return p
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('payment still pending after 30 s')
}

test("request binding matches LDK's reference vector", () => {
  const rows = readFileSync(env('LDK_MACAROON_VECTORS'), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split(' ')[2])
  const withPermissions = rows[1]
  const bound = rows[rows.length - 1]
  assert.equal(
    bindToRequest(withPermissions, 'GetNodeInfo', grpcFrame(new Uint8Array()), 1800000000),
    bound,
  )
})

test('pays a BOLT11 invoice once, and finds it by hash', async () => {
  const invoice = payee('invoice', '1234')
  const decoded = await ldk.decodeInvoice(invoice)
  assert.equal(decoded.amountMsat, BigInt(1234000))
  assert.equal(decoded.expired, false)

  const target = { rail: 'bolt11' as const, invoice, hash: decoded.hash }
  const sent = await ldk.send(target, 1234, randomUUID())
  assert.equal(sent.outcome, 'accepted')
  assert.equal(sent.paymentId, decoded.hash, "a BOLT11 payment's id is its hash")

  const done = await settled(decoded.hash)
  assert.equal(done.status, 'succeeded')
  assert.ok(done.preimage, 'a settled payment has its preimage')

  const again = await ldk.send(target, 1234, randomUUID())
  assert.equal(
    again.outcome,
    'unknown',
    'the node refuses a paid hash, but that is not a refusal before sending',
  )
  const found = await ldk.find(target, '', Math.floor(Date.now() / 1000) - 60)
  assert.equal(found.length, 1)
  assert.equal(found[0].status, 'succeeded')
})

test('pays a BOLT12 offer with a payer note, and finds it by that note', async () => {
  const offer = payee('offer')
  const decoded = await ldk.decodeOffer(offer)
  assert.equal(decoded.amountMsat, null, "the payee's offer leaves the amount to us")
  assert.equal(decoded.expired, false)

  const ref = randomUUID()
  const since = Math.floor(Date.now() / 1000)
  const sent = await ldk.send({ rail: 'bolt12', offer }, 2100, ref)
  assert.equal(sent.outcome, 'accepted')
  const done = await settled(sent.paymentId)
  assert.equal(done.status, 'succeeded')

  const found = await ldk.find({ rail: 'bolt12', offer }, ref, since)
  assert.equal(found.length, 1)
  assert.equal(found[0].id, done.id)
  assert.equal(found[0].payerNote, ref)
  assert.deepEqual(
    await ldk.find({ rail: 'bolt12', offer }, randomUUID(), since),
    [],
    'another note matches nothing',
  )
})

test('a bad credential is a refusal; a wrong certificate is not a payment', async () => {
  const invoice = payee('invoice', '777')
  const { hash } = await ldk.decodeInvoice(invoice)
  const good = process.env.LDK_SERVER_MACAROON!

  const flipped = good.slice(0, -2) + (good.endsWith('00') ? '01' : '00')
  process.env.LDK_SERVER_MACAROON = flipped
  try {
    const sent = await ldk.send({ rail: 'bolt11', invoice, hash }, 777, randomUUID())
    assert.equal(sent.outcome, 'refused')
  } finally {
    process.env.LDK_SERVER_MACAROON = good
  }

  // Trusting another node's certificate: the TLS check fails before anything is sent.
  const goodCa = process.env.LDK_SERVER_CA!
  process.env.LDK_SERVER_CA = readFileSync(
    process.env.LDK_SERVER_CERT_PATH!.replace('/payer/', '/payee/'),
    'utf8',
  )
  try {
    const sent = await ldk.send({ rail: 'bolt11', invoice, hash }, 777, randomUUID())
    assert.equal(sent.outcome, 'unknown')
  } finally {
    process.env.LDK_SERVER_CA = goodCa
  }
  assert.equal(await ldk.getPayment(hash), null, 'neither attempt reached the node as a payment')
})

test("the app macaroon can't do more than pay and read", async () => {
  const { permissions } = await ldk.permissions()
  assert.deepEqual(permissions.toSorted(), ['payments:read', 'payments:send', 'utilities:read'])
})
