import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { log } from '@/lib/logger'
import { getGroupInfo } from '@/lib/meetup'

const logger = log('api/admin/meetup')

export async function GET() {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('GET entry')
  try {
    const group = await getGroupInfo()
    return NextResponse.json(group)
  } catch (err) {
    logger.error('failed to fetch meetup group info', { err })
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
