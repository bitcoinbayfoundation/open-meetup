import { Pool } from 'pg'
import { attachDatabasePool } from '@vercel/functions'
import { z } from 'zod'
import { log } from './logger'
import { hasText } from './text'

const logger = log('db')

// pg treats prefer/require/verify-ca as verify-full today and warns that their
// meaning changes in its next major; name the mode we rely on.
const connectionString = process.env.POSTGRES_URL?.replace(
  /sslmode=(prefer|require|verify-ca)/,
  'sslmode=verify-full',
)

export const isDbConfigured = hasText(connectionString)

/** A local Postgres (docker, Homebrew) runs without TLS. */
function isLocalHost(url: string): boolean {
  const { hostname } = new URL(url)
  return hostname === 'localhost' || hostname === '127.0.0.1'
}

/**
 * The pool connects on first query, so it exists without POSTGRES_URL too.
 * Callers that run without a database check isDbConfigured first.
 */
export const pool = new Pool({
  connectionString,
  ssl:
    hasText(connectionString) && !isLocalHost(connectionString)
      ? { rejectUnauthorized: false }
      : undefined,
})

// Neon closes idle connections. Without a listener, pg reports the dropped
// client as an unhandled error; the pool replaces it on the next query.
pool.on('error', (err) => {
  logger.warn('idle client error', { err })
})

// Lets Vercel close idle clients before a function instance is suspended.
attachDatabasePool(pool)

/** The fields of a pg DatabaseError we branch on; any other value has neither. */
const PgError = z.object({ code: z.unknown(), constraint: z.unknown() })

function pgError(err: unknown): { code?: unknown; constraint?: unknown } {
  const parsed = PgError.safeParse(err)
  return parsed.success ? parsed.data : {}
}

/** Postgres unique_violation. */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = pgError(err)
  return (
    e.code === '23505' && (constraint == null || constraint === '' || e.constraint === constraint)
  )
}
