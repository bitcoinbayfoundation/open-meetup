import { NextResponse } from 'next/server'
import type { OrderGetByIdResponse } from '@zaprite/api'
import { getOrderByExternalId, type Order } from '@/lib/orders'
import { log } from '@/lib/logger'
import { isStoreOpen } from '@/lib/products'
import { hasText } from '@/lib/text'
import { zaprite } from '@/lib/zaprite'

const logger = log('api/store/order')

const PAID_STATUSES = new Set(['PAID', 'COMPLETE', 'OVERPAID'])

/** What the thank-you page shows: paid, expired, or Zaprite's status. */
function publicStatus(order: OrderGetByIdResponse): string {
  if (PAID_STATUSES.has(order.status)) return 'paid'
  const expired =
    order.status === 'PENDING' &&
    hasText(order.expiresAt) &&
    new Date(order.expiresAt).getTime() <= Date.now() &&
    order.transactions.every((transaction) => transaction.status === 'CANCELED')
  return expired ? 'expired' : order.status.toLowerCase()
}

/** Public endpoint — only return non-sensitive fields */
function storedOrderJson(order: Order) {
  logger.info('found in DB', {
    id: order.id,
    externalId: order.external_id,
    status: order.status,
    product: order.product_name,
  })
  return NextResponse.json({
    amount: order.amount,
    currency: order.currency,
    status: order.status,
    label: order.product_name,
    paidAt: order.paid_at,
    method: order.payment_method,
    size: order.size,
    metadata: { productName: order.product_name },
  })
}

/** Public endpoint — only return non-sensitive fields */
function zapriteOrderJson(zapriteOrder: OrderGetByIdResponse) {
  const confirmedMethod =
    zapriteOrder.transactions.filter((t) => t.status === 'CONFIRMED').map((t) => t.method)[0] ??
    null

  const isPaid = PAID_STATUSES.has(zapriteOrder.status)
  const meta = zapriteOrder.metadata as Record<string, string> | null

  logger.info('found in Zaprite', {
    zapriteId: zapriteOrder.id,
    status: zapriteOrder.status,
    isPaid,
    method: confirmedMethod,
    customer: zapriteOrder.customerData.name,
  })

  return NextResponse.json({
    amount: zapriteOrder.totalAmount,
    currency: zapriteOrder.currency,
    status: publicStatus(zapriteOrder),
    label: meta?.productName ?? zapriteOrder.label ?? 'Unknown',
    paidAt: zapriteOrder.paidAt ?? null,
    method: confirmedMethod,
    size: meta?.size ?? null,
    metadata: { productName: meta?.productName ?? zapriteOrder.label },
  })
}

export async function GET(request: Request) {
  if (!isStoreOpen) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const url = new URL(request.url)
  const orderId = url.searchParams.get('id')

  logger.info('lookup requested', { orderId })

  if (!hasText(orderId)) {
    logger.warn('missing order ID')
    return NextResponse.json({ error: 'Missing order ID' }, { status: 400 })
  }

  try {
    // Try our DB first
    const order = await getOrderByExternalId(orderId)
    if (order) return storedOrderJson(order)

    // Direct lookup includes pending orders; search excludes them by default.
    const result = await zaprite.orderGetById({ path: { id: orderId } })
    if (result.error && result.response.status !== 404) {
      throw new Error('Payment provider lookup failed')
    }
    const zapriteOrder = result.data

    if (!zapriteOrder) {
      logger.warn('not found in Zaprite either', { orderId })
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    return zapriteOrderJson(zapriteOrder)
  } catch (error) {
    logger.error('unexpected error', { err: error })
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 })
  }
}
