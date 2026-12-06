import { requireAdminApi } from '@/lib/require-admin'
import { updateOrderStatus } from '@/lib/orders'
import { log } from '@/lib/logger'
import { isStoreEnabled } from '@/lib/products'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { parseBody } from '@/lib/request-body'

const logger = log('api/orders/status')

const StatusChange = z.object({
  status: z.enum(['shipped', 'delivered'], { error: "Status must be 'shipped' or 'delivered'" }),
})

export async function PATCH(request: Request, ctx: RouteContext<'/api/orders/[id]/status'>) {
  if (!isStoreEnabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized PATCH attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  const body = await parseBody(request, StatusChange)
  if (!body.ok) {
    logger.warn('validation error: invalid status', { id })
    return body.response
  }
  const { status } = body.data
  logger.info('PATCH entry', { id, status })

  const order = await updateOrderStatus(id, status)
  if (!order) {
    logger.warn('order not found', { id })
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  logger.info('order status updated', { id, status })
  return NextResponse.json(order)
}
