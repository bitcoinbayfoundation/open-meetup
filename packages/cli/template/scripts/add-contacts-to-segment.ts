import { config } from 'dotenv'
config({ path: '.env.local' })

import { Resend } from 'resend'
import type { ListContactsResponseSuccess } from 'resend'
import { hasText } from '../lib/text'

const resend = new Resend(process.env.RESEND_API_KEY)

// Segment name to add all contacts to. Override with `SEGMENT_NAME=...`.
const SEGMENT_NAME = process.env.SEGMENT_NAME ?? 'General'

// Pause between add requests. Resend Pro allows 10 req/s, so 110ms leaves
// headroom. Override with `DELAY_MS=...`.
const DELAY_MS = Number(process.env.DELAY_MS ?? 110)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function findSegmentByName(name: string) {
  const { data, error } = await resend.segments.list()
  if (error) {
    throw new Error(`Failed to list segments: ${error.message}`)
  }
  const match = data.data.find((s) => s.name.toLowerCase() === name.toLowerCase())
  if (!match) {
    const available = data.data.map((s) => s.name).join(', ') || '(none)'
    throw new Error(`Segment "${name}" not found. Available: ${available}`)
  }
  return match
}

type Contact = ListContactsResponseSuccess['data'][number]

async function* iterateAllContacts(after?: string): AsyncGenerator<Contact> {
  const { data, error } = await resend.contacts.list({
    limit: 100,
    ...(hasText(after) ? { after } : {}),
  })
  if (error) {
    throw new Error(`Failed to list contacts: ${error.message}`)
  }
  yield* data.data
  if (!data.has_more || data.data.length === 0) return
  yield* iterateAllContacts(data.data[data.data.length - 1].id)
}

async function main() {
  const segment = await findSegmentByName(SEGMENT_NAME)
  console.log(`Target segment: "${segment.name}" (${segment.id})`)
  console.log(`Delay between adds: ${DELAY_MS}ms\n`)

  let total = 0
  let added = 0
  let alreadyIn = 0
  let failed = 0

  for await (const contact of iterateAllContacts()) {
    total++
    const { error } = await resend.contacts.segments.add({
      contactId: contact.id,
      segmentId: segment.id,
    })

    if (error) {
      const msg = error.message
      if (/already|exist|conflict/i.test(msg)) {
        alreadyIn++
      } else {
        failed++
        console.warn(`  ✗ ${contact.email}: ${msg}`)
      }
    } else {
      added++
    }

    if (total % 50 === 0) {
      console.log(
        `  …processed ${total} (added ${added}, already in ${alreadyIn}, failed ${failed})`,
      )
    }

    await sleep(DELAY_MS)
  }

  console.log(`\nDone.`)
  console.log(`  Total contacts: ${total}`)
  console.log(`  Added to segment: ${added}`)
  console.log(`  Already in segment: ${alreadyIn}`)
  console.log(`  Failed: ${failed}`)
}

main().catch((err: unknown) => {
  console.error('Script failed:', err)
  process.exit(1)
})
