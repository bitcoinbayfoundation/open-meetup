import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { makeSignature } from 'better-auth/crypto'
import { Client } from 'pg'
import { STAFF_DOMAIN } from './support/staff'

const appUrl = new URL(process.env.STAFF_ACCESS_TEST_URL ?? 'http://localhost:3100')
const databaseUrl = process.env.STAFF_ACCESS_TEST_DATABASE_URL
const authSecret = process.env.STAFF_ACCESS_TEST_AUTH_SECRET

if (!isLocalHostname(appUrl.hostname)) {
  throw new Error(`Refusing to test a non-local app: ${appUrl.origin}`)
}

if (!databaseUrl) {
  throw new Error('STAFF_ACCESS_TEST_DATABASE_URL is required')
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

if (!authSecret) {
  throw new Error('STAFF_ACCESS_TEST_AUTH_SECRET is required')
}

interface FixtureUser {
  id: string
  token: string
  email: string
  emailVerified: boolean
  role: 'admin' | 'user'
  twoFactorEnabled: boolean
}

function isLocalHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
}

function fixtureUser(
  label: string,
  fields: Omit<FixtureUser, 'id' | 'token' | 'email'> & { domain: string },
): FixtureUser {
  const nonce = randomUUID()
  return {
    id: `staff-access-${nonce}`,
    token: `staff-access-token-${nonce}`,
    email: `staff-access-${label}-${nonce}@${fields.domain}`,
    emailVerified: fields.emailVerified,
    role: fields.role,
    twoFactorEnabled: fields.twoFactorEnabled,
  }
}

async function sessionCookie(user: FixtureUser): Promise<string> {
  return signedCookie('better-auth.session_token', user.token)
}

async function signedCookie(name: string, value: string): Promise<string> {
  const signature = await makeSignature(value, authSecret!)
  return `${name}=${encodeURIComponent(`${value}.${signature}`)}`
}

async function request(path: string, user?: FixtureUser): Promise<Response> {
  const headers = new Headers()
  if (user) headers.set('cookie', await sessionCookie(user))

  return fetch(new URL(path, appUrl), {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(30_000),
  })
}

test('staff authorization is enforced at the HTTP boundary', async (t) => {
  const client = new Client({ connectionString: databaseUrl })
  const users = {
    unverified: fixtureUser('unverified', {
      domain: STAFF_DOMAIN,
      emailVerified: false,
      role: 'admin',
      twoFactorEnabled: true,
    }),
    outsideDomain: fixtureUser('outside-domain', {
      domain: 'outside.invalid',
      emailVerified: true,
      role: 'admin',
      twoFactorEnabled: true,
    }),
    withoutTwoFactor: fixtureUser('without-2fa', {
      domain: STAFF_DOMAIN,
      emailVerified: true,
      role: 'admin',
      twoFactorEnabled: false,
    }),
    staff: fixtureUser('staff', {
      domain: STAFF_DOMAIN,
      emailVerified: true,
      role: 'user',
      twoFactorEnabled: true,
    }),
    admin: fixtureUser('admin', {
      domain: STAFF_DOMAIN,
      emailVerified: true,
      role: 'admin',
      twoFactorEnabled: true,
    }),
  }

  await client.connect()

  try {
    for (const user of Object.values(users)) {
      await client.query(
        `INSERT INTO "user"
          (id, name, email, "emailVerified", role, banned, "twoFactorEnabled")
         VALUES ($1, $2, $3, $4, $5, false, $6)`,
        [
          user.id,
          `Staff access ${user.role}`,
          user.email,
          user.emailVerified,
          user.role,
          user.twoFactorEnabled,
        ],
      )
      await client.query(
        `INSERT INTO session (id, "expiresAt", token, "userId")
         VALUES ($1, NOW() + INTERVAL '1 hour', $2, $3)`,
        [`session-${user.id}`, user.token, user.id],
      )
    }

    await t.test('management API rejects users missing a staff requirement', async () => {
      const deniedCases: Array<[string, FixtureUser | undefined]> = [
        ['anonymous', undefined],
        ['unverified', users.unverified],
        ['outside staff domain', users.outsideDomain],
        ['without 2FA', users.withoutTwoFactor],
      ]

      for (const [label, user] of deniedCases) {
        const response = await request('/api/users', user)
        assert.equal(response.status, 401, label)
      }
    })

    await t.test('verified staff with 2FA can use management APIs', async () => {
      const response = await request('/api/users', users.staff)
      assert.equal(response.status, 200)
    })

    await t.test('user management page requires the admin role', async () => {
      const staffResponse = await request('/admin/users', users.staff)
      assert.equal(staffResponse.status, 307)
      assert.equal(staffResponse.headers.get('location'), '/admin')

      const adminResponse = await request('/admin/users', users.admin)
      assert.equal(adminResponse.status, 200)
    })

    await t.test('account management APIs enforce every admin requirement', async () => {
      for (const user of [users.unverified, users.outsideDomain, users.withoutTwoFactor]) {
        const response = await request('/api/auth/admin/list-users?limit=1', user)
        assert.equal(response.status, 401, user.email)
      }

      const adminResponse = await request('/api/auth/admin/list-users?limit=1', users.admin)
      assert.equal(adminResponse.status, 200)
    })

    await t.test('API key management requires staff identity and 2FA', async () => {
      for (const user of [users.unverified, users.outsideDomain, users.withoutTwoFactor]) {
        const response = await request('/api/auth/api-key/list', user)
        assert.equal(response.status, 401, user.email)
      }
    })

    await t.test('other Better Auth flows remain public', async () => {
      const response = await request('/api/auth/get-session')
      assert.equal(response.status, 200)
      assert.equal(await response.text(), 'null')
    })

    await t.test('an impersonated user can restore the admin session', async () => {
      await client.query(`UPDATE session SET "impersonatedBy" = $1 WHERE token = $2`, [
        users.admin.id,
        users.staff.token,
      ])

      const cookies = [
        await sessionCookie(users.staff),
        await signedCookie('better-auth.admin_session', `${users.admin.token}:`),
      ].join('; ')
      const response = await fetch(new URL('/api/auth/admin/stop-impersonating', appUrl), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: cookies,
          origin: appUrl.origin,
        },
        body: '{}',
        redirect: 'manual',
        signal: AbortSignal.timeout(30_000),
      })

      assert.equal(response.status, 200, await response.text())
    })
  } finally {
    await client.query(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [
      Object.values(users).map((user) => user.id),
    ])
    await client.end()
  }
})
