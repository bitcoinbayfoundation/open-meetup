import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { Client } from 'pg'
import { db, makeAdmin } from './support/admin'

/**
 * A session alone can't obtain, replace, or test a second factor once it's
 * on, because paying out trusts the admin's authenticator code
 * (lib/auth.ts protectSecondFactor). End to end against the running app:
 *   CLAIMANT_TEST_URL=http://localhost:3198 ADMIN_TEST_DATABASE_URL=… ADMIN_TEST_AUTH_SECRET=… \
 *     pnpm exec tsx --test tests/second-factor.test.ts
 */

let client: Client
let admin: Awaited<ReturnType<typeof makeAdmin>>
let other: Awaited<ReturnType<typeof makeAdmin>>

before(async () => {
  client = db()
  await client.connect()
  admin = await makeAdmin(client)
  other = await makeAdmin(client)
})
after(() => client.end())

const post = (path: string, body: unknown) =>
  admin.call(`/api/auth${path}`, { method: 'POST', body: JSON.stringify(body) })

test("an admin session can't read, replace, or test its own second factor", async () => {
  for (const [path, body] of [
    ['/two-factor/get-totp-uri', { password: 'anything' }],
    ['/two-factor/enable', { password: 'anything' }],
    ['/two-factor/disable', { password: 'anything' }],
    ['/two-factor/generate-backup-codes', { password: 'anything' }],
    ['/two-factor/verify-totp', { code: await admin.code() }],
  ] as const) {
    const res = await post(path, body)
    const text = await res.text()
    assert.equal(res.status, 403, `${path}: ${text}`)
    assert.match(text, /already on/, `${path}: refused by the second-factor rule`)
  }
})

test('no admin session can make an account or take one over', async () => {
  // Refused by path, for every target: with two-factor on or off, and whatever shape the body has
  for (const target of [other, admin]) {
    for (const userId of [target.id, [target.id]]) {
      const setPassword = await post('/admin/set-user-password', {
        userId,
        newPassword: 'a-new-password-123',
      })
      assert.equal(setPassword.status, 403, `set-user-password ${JSON.stringify(userId)}`)
      for (const field of ['email', 'emailVerified', 'twoFactorEnabled']) {
        const res = await post('/admin/update-user', {
          userId,
          data: { [field]: field === 'email' ? 'taken@example.com' : false },
        })
        assert.equal(res.status, 403, `${field} ${JSON.stringify(userId)}`)
      }
    }
  }
  await client.query(`UPDATE "user" SET "twoFactorEnabled" = false WHERE id = $1`, [other.id])
  assert.equal(
    (
      await post('/admin/set-user-password', {
        userId: other.id,
        newPassword: 'a-new-password-123',
      })
    ).status,
    403,
    "two-factor off doesn't open it",
  )
  assert.equal(
    (await post('/admin/update-user', { userId: other.id, data: { emailVerified: true } })).status,
    403,
  )
  const made = await post('/admin/create-user', {
    email: `made-${Date.now()}@example.com`,
    password: 'a-new-password-123',
    name: 'Made',
    data: { emailVerified: true },
  })
  assert.equal(made.status, 403, 'no account is made from a session')
  assert.equal((await post('/admin/impersonate-user', { userId: other.id })).status, 403)

  const rename = await post('/admin/update-user', {
    userId: other.id,
    data: { name: 'Renamed Admin' },
  })
  assert.equal(rename.status, 200, 'everything else an admin may still change')
  const { rows } = await client.query(
    `SELECT "twoFactorEnabled", "emailVerified" FROM "user" WHERE id = $1`,
    [admin.id],
  )
  assert.deepEqual(
    rows[0],
    { twoFactorEnabled: true, emailVerified: true },
    "the admin's own account is untouched",
  )
})
