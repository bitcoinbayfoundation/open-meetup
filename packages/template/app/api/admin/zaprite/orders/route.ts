import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { log } from '@/lib/logger'
import { getOrders } from '@/lib/zaprite'
import { hasText } from '@/lib/text'

const logger = log('api/admin/zaprite-orders')

export async function GET(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const url = new URL(request.url)
    const page = url.searchParams.get('page')
    const status = url.searchParams.get('status')
    const search = url.searchParams.get('search')
    const includePending = url.searchParams.get('includePending')

    logger.info('GET entry', { page, status, search, includePending })

    const data = await getOrders({
      page: hasText(page) ? parseInt(page, 10) : undefined,
      status: hasText(status) ? status : undefined,
      search: hasText(search) ? search : undefined,
      includePending: includePending === 'true',
    })

    return NextResponse.json(data)
  } catch (err) {
    logger.error('failed to fetch zaprite orders', { err })
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
