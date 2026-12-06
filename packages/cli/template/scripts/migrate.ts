/**
 * Applies migrations/*.sql in order. Each file runs once, in its own
 * transaction, and is recorded in schema_migrations.
 *
 *   pnpm db:migrate              apply to POSTGRES_URL from .env / .env.local
 *   tsx scripts/migrate.ts --deploy
 *                                what `pnpm build` runs: migrate on Vercel
 *                                production builds only, so a preview never
 *                                changes the production schema before merge.
 *                                A failed migration fails the build.
 */
import { config } from 'dotenv'
config({ path: '.env', quiet: true })
config({ path: '.env.local', override: true, quiet: true })

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { Pool } from 'pg'

const deploy = process.argv.includes('--deploy')

if (deploy && process.env.VERCEL_ENV !== 'production') {
  console.log(
    `migrate: skipped (VERCEL_ENV=${process.env.VERCEL_ENV ?? 'unset'}, runs on production builds only)`,
  )
  process.exit(0)
}

// DDL goes through the direct connection when Vercel provides one, not the pooler.
// An empty variable counts as unset, as in a copied .env.example.
const connectionString = [
  process.env.DATABASE_URL_UNPOOLED,
  process.env.POSTGRES_URL_NON_POOLING,
  process.env.POSTGRES_URL,
].find((url) => url !== undefined && url !== '')

if (connectionString === undefined) {
  if (deploy) {
    console.log('migrate: skipped (no database configured)')
    process.exit(0)
  }
  console.error('migrate: POSTGRES_URL is not set. Add it to your .env file.')
  process.exit(1)
}

const local = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(connectionString)
const pool = new Pool({
  connectionString,
  ssl: local ? undefined : { rejectUnauthorized: false },
})

async function migrate(): Promise<void> {
  const client = await pool.connect()
  try {
    await client.query('SET client_min_messages = warning')
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`)
    const { rows } = await client.query<{ name: string }>('SELECT name FROM schema_migrations')
    const applied = new Set(rows.map((r) => r.name))

    const dir = join(process.cwd(), 'migrations')
    const pending = readdirSync(dir)
      .filter((f) => f.endsWith('.sql') && !applied.has(f))
      .toSorted()

    for (const name of pending) {
      console.log(`migrate: applying ${name}`)
      await client.query('BEGIN')
      try {
        await client.query(readFileSync(join(dir, name), 'utf-8'))
        // The primary key stops a concurrent build from applying the same file twice.
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name])
        await client.query('COMMIT')
      } catch (err) {
        await client.query('ROLLBACK')
        throw new Error(`${name}: ${err instanceof Error ? err.message : String(err)}`, {
          cause: err,
        })
      }
    }
    console.log(pending.length === 0 ? 'migrate: up to date' : `migrate: applied ${pending.length}`)
  } finally {
    client.release()
    await pool.end()
  }
}

migrate().catch((err: unknown) => {
  console.error('migrate: failed:', err instanceof Error ? err.message : err)
  process.exit(1)
})
