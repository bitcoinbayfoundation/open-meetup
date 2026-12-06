import { requireAdminApi } from '@/lib/require-admin'
import { getAllOrders } from '@/lib/orders'
import { log } from '@/lib/logger'
import { isStoreEnabled } from '@/lib/products'
import { NextResponse } from 'next/server'

const logger = log('api/orders')

export async function GET(request: Request) {
  if (!isStoreEnabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const status = url.searchParams.get('status') ?? undefined
  const page = parseInt(url.searchParams.get('page') ?? '1', 10)
  logger.info('GET entry', { status, page })

  const result = await getAllOrders({ status, page })

  return NextResponse.json(result)
}
