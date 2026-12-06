import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { Client } from 'pg'

const appUrl = new URL(process.env.RSVP_TEST_URL ?? 'http://localhost:3100')
const databaseUrl = process.env.RSVP_TEST_DATABASE_URL

if (!isLocalHostname(appUrl.hostname)) {
  throw new Error(`Refusing to test a non-local app: ${appUrl.origin}`)
}

if (!databaseUrl) {
  throw new Error('RSVP_TEST_DATABASE_URL is required')
}

const parsedDatabaseUrl = new URL(databaseUrl)
if (
  !['postgres:', 'postgresql:'].includes(parsedDatabaseUrl.protocol) ||
  !isLocalHostname(parsedDatabaseUrl.hostname) ||
  !parsedDatabaseUrl.pathname.endsWith('_audit') ||
  parsedDatabaseUrl.searchParams.has('host') ||
  parsedDatabaseUrl.searchParams.has('hostaddr')
) {
  throw new Error(
    `Refusing to use a non-local or non-audit database: ${parsedDatabaseUrl.host}${parsedDatabaseUrl.pathname}`,
  )
}

function isLocalHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
}

async function rsvp(eventId: string, name: unknown): Promise<Response> {
  return fetch(new URL(`/api/events/${eventId}/rsvp`, appUrl), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name }),
    signal: AbortSignal.timeout(30_000),
  })
}

async function listRsvps(eventId: string): Promise<Response> {
  return fetch(new URL(`/api/events/${eventId}/rsvp`, appUrl), {
    signal: AbortSignal.timeout(30_000),
  })
}

test('RSVP access respects event visibility and start time', async (t) => {
  const client = new Client({ connectionString: databaseUrl })
  const nonce = randomUUID()
  const authorId = `rsvp-test-${nonce}`
  const eventIds = {
    draft: randomUUID(),
    past: randomUUID(),
    future: randomUUID(),
  }

  await client.connect()

  try {
    await client.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", role, banned)
       VALUES ($1, 'RSVP test author', $2, true, 'user', false)`,
      [authorId, `rsvp-test-${nonce}@example.com`],
    )
    await client.query(
      `INSERT INTO events
         (id, title, slug, description, start_at, status, author_id)
       VALUES
         ($1, 'Draft RSVP test', $2, '', NOW() + INTERVAL '1 hour', 'draft', $3),
         ($4, 'Past RSVP test', $5, '', NOW() - INTERVAL '1 hour', 'published', $3),
         ($6, 'Future RSVP test', $7, '', NOW() + INTERVAL '1 hour', 'published', $3)`,
      [
        eventIds.draft,
        `rsvp-test-draft-${nonce}`,
        authorId,
        eventIds.past,
        `rsvp-test-past-${nonce}`,
        eventIds.future,
        `rsvp-test-future-${nonce}`,
      ],
    )
    await client.query(
      `INSERT INTO event_rsvps (event_id, name)
       VALUES ($1, 'Draft fixture attendee'), ($2, 'Past fixture attendee')`,
      [eventIds.draft, eventIds.past],
    )

    await t.test('hides RSVPs for an unknown event', async () => {
      const response = await listRsvps(randomUUID())
      assert.equal(response.status, 404, await response.clone().text())
    })

    await t.test('hides RSVPs for a draft event', async () => {
      const response = await listRsvps(eventIds.draft)
      assert.equal(response.status, 404, await response.clone().text())
    })

    await t.test('keeps published past-event RSVPs readable', async () => {
      const response = await listRsvps(eventIds.past)
      assert.equal(response.status, 200, await response.clone().text())
      const data = (await response.json()) as Array<{ name: string }>
      assert.deepEqual(
        data.map(({ name }) => name),
        ['Past fixture attendee'],
      )
    })

    await t.test('rejects a non-string name', async () => {
      const response = await rsvp(eventIds.future, 42)
      assert.equal(response.status, 400, await response.clone().text())
    })

    await t.test('rejects an unknown event', async () => {
      const response = await rsvp(randomUUID(), 'Missing event attendee')
      assert.equal(response.status, 404, await response.clone().text())
    })

    await t.test('rejects a draft event', async () => {
      const response = await rsvp(eventIds.draft, 'Draft attendee')
      assert.equal(response.status, 404, await response.clone().text())
    })

    await t.test('rejects an event after its start time', async () => {
      const response = await rsvp(eventIds.past, 'Late attendee')
      assert.equal(response.status, 409, await response.clone().text())
    })

    await t.test('accepts an upcoming published event', async () => {
      const response = await rsvp(eventIds.future, 'Future attendee')
      assert.equal(response.status, 201, await response.clone().text())
      const data = (await response.json()) as { event_id: string; name: string }
      assert.equal(data.event_id, eventIds.future)
      assert.equal(data.name, 'Future attendee')
    })

    const rejectedWrites = await client.query<{ count: string }>(
      `SELECT count(*) FROM event_rsvps
       WHERE event_id = ANY($1::uuid[])
         AND name IN ('Draft attendee', 'Late attendee')`,
      [Object.values(eventIds)],
    )
    assert.equal(rejectedWrites.rows[0].count, '0')
  } finally {
    try {
      await client.query(`DELETE FROM events WHERE author_id = $1`, [authorId])
      await client.query(`DELETE FROM "user" WHERE id = $1`, [authorId])
    } finally {
      await client.end()
    }
  }
})
