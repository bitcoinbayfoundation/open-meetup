import { requireAdminApi } from '@/lib/require-admin'
import { getOrderById } from '@/lib/orders'
import { log } from '@/lib/logger'
import { isStoreEnabled } from '@/lib/products'
import { NextResponse } from 'next/server'

const logger = log('api/orders/[id]')

export async function GET(_request: Request, ctx: RouteContext<'/api/orders/[id]'>) {
  if (!isStoreEnabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('GET entry', { id })
  const order = await getOrderById(id)

  if (!order) {
    logger.warn('order not found', { id })
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  logger.info('order found', { id, status: order.status })
  return NextResponse.json(order)
}
