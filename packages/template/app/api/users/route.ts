import { requireAdminApi } from '@/lib/require-admin'
import { pool } from '@/lib/db'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'

const logger = log('api/users')

export async function GET() {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('GET entry')
  const { rows } = await pool.query(`SELECT id, name FROM "user" ORDER BY name ASC`)

  logger.info('users fetched', { count: rows.length })
  return NextResponse.json(rows)
}
