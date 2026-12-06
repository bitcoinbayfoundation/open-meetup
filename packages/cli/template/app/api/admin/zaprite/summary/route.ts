import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { log } from '@/lib/logger'
import { getOrdersSummary } from '@/lib/zaprite'

const logger = log('api/admin/zaprite-summary')

export async function GET() {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('GET entry')
  try {
    const summary = await getOrdersSummary()
    return NextResponse.json(summary)
  } catch (err) {
    logger.error('failed to fetch zaprite summary', { err })
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
