import { randomBytes, randomUUID } from 'node:crypto'
import { createOTP } from '@better-auth/utils/otp'
import { makeSignature, symmetricEncrypt } from 'better-auth/crypto'
import { Client } from 'pg'
import { callWithCookie } from './claimant'
import { STAFF_DOMAIN } from './staff'

/**
 * A staff admin with two-factor on, made straight in the LOCAL database
 * (as tests/staff-access.test.ts does), with a TOTP secret the test knows, so
 * it can produce the codes the admin's phone would.
 *   ADMIN_TEST_DATABASE_URL  local postgres the app uses
 *   ADMIN_TEST_AUTH_SECRET   the app's BETTER_AUTH_SECRET
 */

const databaseUrl = process.env.ADMIN_TEST_DATABASE_URL
const authSecret = process.env.ADMIN_TEST_AUTH_SECRET
if (!databaseUrl || !authSecret)
  throw new Error('ADMIN_TEST_DATABASE_URL and ADMIN_TEST_AUTH_SECRET are required')
if (!['localhost', '127.0.0.1'].includes(new URL(databaseUrl).hostname))
  throw new Error('Refusing a non-local database')

export const db = () => new Client({ connectionString: databaseUrl })

export async function makeAdmin(client: Client) {
  const id = `payout-admin-${randomUUID()}`
  const token = `payout-admin-token-${randomUUID()}`
  const secret = randomBytes(20).toString('hex')
  await client.query(
    `INSERT INTO "user" (id, name, email, "emailVerified", role, banned, "twoFactorEnabled")
     VALUES ($1, 'Payout Admin', $2, true, 'admin', false, true)`,
    [id, `${id}@${STAFF_DOMAIN}`],
  )
  await client.query(
    `INSERT INTO "twoFactor" (id, secret, "backupCodes", "userId") VALUES ($1, $2, $3, $4)`,
    [
      `tf-${id}`,
      await symmetricEncrypt({ key: authSecret!, data: secret }),
      await symmetricEncrypt({ key: authSecret!, data: '[]' }),
      id,
    ],
  )
  await client.query(
    `INSERT INTO session (id, "expiresAt", token, "userId") VALUES ($1, now() + interval '1 hour', $2, $3)`,
    [`s-${id}`, token, id],
  )
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${await makeSignature(token, authSecret!)}`)}`
  const otp = createOTP(secret, { digits: 6, period: 30 })
  return {
    id,
    /** the code the admin's authenticator shows now */
    code: () => otp.totp(),
    /** a code from `steps` periods away (to get a second valid code without waiting) */
    codeAt: (steps: number) => otp.hotp(Math.floor(Date.now() / 30_000) + steps),
    call: callWithCookie(cookie),
  }
}
