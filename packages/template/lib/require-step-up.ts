import 'server-only'

import { createHmac } from 'node:crypto'
import type { PoolClient } from 'pg'
import { createOTP } from '@better-auth/utils/otp'
import { symmetricDecrypt } from 'better-auth/crypto'
import { auth } from './auth'
import { pool } from './db'

/**
 * Step-up for paying out: the admin's authenticator code, checked here
 * against the stored secret (never through better-auth's HTTP endpoint, so
 * this is the only place a code can be tested). A code is accepted once per
 * admin, and five wrong codes in 15 minutes lock step-up for that admin.
 *
 * The caller spends the code in the same request that names the claim, the
 * amount and the destination revision, so it authorizes exactly that payout.
 */

export type StepUpProof = { totp: string }
export type StepUpResult = { ok: true } | { ok: false; status: 401 | 429; error: string }

const DIGITS = 6
const PERIOD_S = 30
/** better-auth's default: the current step and one on either side */
const WINDOW = 1
const MAX_FAILURES = 5
const LOCK_MINUTES = 15

/** A keyed fingerprint of the code, so the table never holds a usable code. */
function fingerprint(adminId: string, code: string): string {
  const secret = process.env.BETTER_AUTH_SECRET
  if (secret == null || secret === '') throw new Error('BETTER_AUTH_SECRET is required')
  return createHmac('sha256', secret).update(`step-up:${adminId}:${code}`).digest('hex')
}

async function totpSecret(client: PoolClient, adminId: string): Promise<string | null> {
  const { rows } = await client.query<{ secret: string }>(
    `SELECT secret FROM "twoFactor" WHERE "userId" = $1 LIMIT 1`,
    [adminId],
  )
  const row = rows.at(0)
  if (!row) return null
  const ctx = await auth.$context
  return symmetricDecrypt({ key: ctx.secretConfig, data: row.secret })
}

/**
 * Checks and spends a step-up proof, in one short transaction on one
 * connection: a wrong code is recorded and committed, a right one is used up.
 */
export async function consumeStepUp(adminId: string, proof: StepUpProof): Promise<StepUpResult> {
  const code = proof.totp.replace(/\s/g, '')
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // One admin's step-up checks run one at a time, so parallel guesses can't outrun the limit
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('step-up:' || $1))`, [adminId])
    const result = await check(client, adminId, code)
    await client.query(result.ok || result.status === 401 ? 'COMMIT' : 'ROLLBACK')
    return result
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

async function check(client: PoolClient, adminId: string, code: string): Promise<StepUpResult> {
  const { rows } = await client.query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM step_up_attempts
      WHERE admin_id = $1 AND NOT ok AND created_at > now() - make_interval(mins => $2)`,
    [adminId, LOCK_MINUTES],
  )
  if (rows[0].n >= MAX_FAILURES)
    return {
      ok: false,
      status: 429,
      error: `Too many wrong codes. Try again in ${LOCK_MINUTES} minutes.`,
    }

  const secret = /^\d{6}$/.test(code) ? await totpSecret(client, adminId) : null
  const valid =
    secret !== null &&
    (await createOTP(secret, { digits: DIGITS, period: PERIOD_S }).verify(code, { window: WINDOW }))
  if (!valid) {
    await client.query(`INSERT INTO step_up_attempts (admin_id, ok) VALUES ($1, false)`, [adminId])
    return { ok: false, status: 401, error: "That code didn't work." }
  }

  // A code stays valid for the whole window (up to 90 s); it pays once. A used
  // code is remembered past that window, then forgotten: codes repeat.
  await client.query(
    `DELETE FROM step_up_attempts
      WHERE admin_id = $1 AND ((ok AND created_at < now() - interval '3 minutes') OR (NOT ok AND created_at < now() - interval '1 day'))`,
    [adminId],
  )
  const used = await client.query(
    `INSERT INTO step_up_attempts (admin_id, code_mac, ok) VALUES ($1, $2, true)
     ON CONFLICT (admin_id, code_mac) WHERE ok DO NOTHING`,
    [adminId, fingerprint(adminId, code)],
  )
  if ((used.rowCount ?? 0) === 0)
    return { ok: false, status: 401, error: 'That code was already used. Wait for the next one.' }
  return { ok: true }
}
