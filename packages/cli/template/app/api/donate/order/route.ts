import { NextResponse } from 'next/server'
import { log } from '@/lib/logger'
import { hasText } from '@/lib/text'
import { isDonationCheckoutEnabled, zaprite } from '@/lib/zaprite'

const logger = log('api/donate/order')

export async function GET(request: Request) {
  if (!isDonationCheckoutEnabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const url = new URL(request.url)
  const orderId = url.searchParams.get('id')
  logger.info('GET entry', { orderId })

  if (!hasText(orderId)) {
    logger.warn('missing order ID')
    return NextResponse.json({ error: 'Missing order ID' }, { status: 400 })
  }

  try {
    const result = await zaprite.orderGetById({ path: { id: orderId } })

    if (result.error !== undefined) {
      logger.warn('order not found', { orderId })
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    const order = result.data

    logger.info('order found', { orderId, status: order.status })
    // Only return safe public fields
    return NextResponse.json({
      amount: order.totalAmount,
      currency: order.currency,
      status: order.status,
      label: order.label,
      paidAt: order.paidAt,
      method:
        order.transactions.filter((t) => t.status === 'CONFIRMED').map((t) => t.method)[0] ?? null,
    })
  } catch (error) {
    logger.error('failed to fetch order', { err: error, orderId })
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 })
  }
}
