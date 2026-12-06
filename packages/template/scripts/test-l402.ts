#!/usr/bin/env tsx
/**
 * End-to-end smoke test for the L402 tip jar.
 *
 * Hits the route, prints the 402 challenge with the invoice and macaroon,
 * then waits for you to pay and paste the preimage. Sends the
 * authenticated retry and prints the joke.
 *
 * Usage:
 *   pnpm dlx tsx scripts/test-l402.ts                       # uses http://localhost:3000
 *   pnpm dlx tsx scripts/test-l402.ts https://example.com
 */
import { createInterface } from 'readline/promises'
import { z } from 'zod'

const Challenge = z.object({ macaroon: z.string(), invoice: z.string() })

const base = process.argv[2] ?? 'http://localhost:3000'
const url = `${base.replace(/\/$/, '')}/api/l402`

async function main() {
  console.log(`GET ${url}\n`)
  const first = await fetch(url)
  console.log(`status: ${first.status}`)
  console.log(`WWW-Authenticate: ${String(first.headers.get('www-authenticate'))}`)
  const body: unknown = await first.json()
  console.log('body:', JSON.stringify(body, null, 2))

  if (first.status !== 402) {
    console.error('Expected 402, got', first.status)
    process.exit(1)
  }

  const { macaroon, invoice } = Challenge.parse(body)
  console.log(`\nPay this invoice:\n${invoice}\n`)

  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const preimage = (await rl.question('Paste preimage (hex): ')).trim()
  rl.close()

  const auth = `L402 ${macaroon}:${preimage}`
  console.log(`\nGET ${url} with Authorization: L402 <token>:<preimage>\n`)
  const second = await fetch(url, { headers: { Authorization: auth } })
  console.log(`status: ${second.status}`)
  console.log('body:', JSON.stringify(await second.json(), null, 2))
}

main().catch((err: unknown) => {
  console.error(err)
  process.exit(1)
})
