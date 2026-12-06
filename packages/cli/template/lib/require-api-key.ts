import { auth } from './auth'
import { pool } from './db'
import { NextResponse } from 'next/server'
import { log } from './logger'
import { hasText } from './text'

const logger = log('api-key')

type VerifyResult =
  | { ok: true; userId: string; attributedUserId: string | null }
  | { ok: false; response: NextResponse }

type VerifyApiKeyResult = Awaited<ReturnType<typeof auth.api.verifyApiKey>>

function logVerifyResult(result: VerifyApiKeyResult) {
  logger.info('verifyApiKey result', {
    valid: result.valid,
    keyId: result.key?.id,
    keyName: result.key?.name,
    keyEnabled: result.key?.enabled,
  })
}

export async function requireApiKey(request: Request): Promise<VerifyResult> {
  const header = request.headers.get('authorization')
  logger.info('authorization header present', {
    present: hasText(header),
    startsWithBearer: header?.startsWith('Bearer ') ?? false,
  })
  if (!header?.startsWith('Bearer ')) {
    logger.warn('rejected: missing or malformed Authorization header')
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Missing or invalid Authorization header' },
        { status: 401 },
      ),
    }
  }

  const key = header.slice(7)
  logger.info('verifying API key', { keyLength: key.length, hasWhitespace: /\s/.test(key) })

  let result: VerifyApiKeyResult
  try {
    result = await auth.api.verifyApiKey({ body: { key } })
    logVerifyResult(result)
  } catch (err) {
    logger.error('verifyApiKey threw an exception', { err })
    return {
      ok: false,
      response: NextResponse.json({ error: 'API key verification failed' }, { status: 401 }),
    }
  }

  if (!result.valid || !result.key) {
    logger.warn('rejected: key not valid', { error: result.error })
    const message = result.error?.message
    return {
      ok: false,
      response: NextResponse.json(
        { error: message === undefined || message === '' ? 'Invalid API key' : message },
        { status: 401 },
      ),
    }
  }

  const userId = result.key.referenceId

  // Check if this key has an attributed user
  const { rows } = await pool.query<{ user_id: string }>(
    `SELECT user_id FROM api_key_users WHERE api_key_id = $1`,
    [result.key.id],
  )

  const attributedUserId = rows.at(0)?.user_id ?? null

  return { ok: true, userId, attributedUserId }
}
