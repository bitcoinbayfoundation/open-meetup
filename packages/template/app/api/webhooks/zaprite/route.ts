import { NextResponse } from 'next/server'
import type { OrderGetByIdResponse } from '@zaprite/api'
import { z } from 'zod'
import { sendNotification } from '@/lib/notify'
import { isZapriteConfigured, zaprite } from '@/lib/zaprite'
import { recordPayment, markPaymentNotified } from '@/lib/orders'
import { getBaseUrl } from '@/lib/get-host'
import { log } from '@/lib/logger'
import { trackServer, type ServerEvents } from '@/lib/analytics'
import { hasText } from '@/lib/text'

const logger = log('webhook/zaprite')

type ZapriteOrder = OrderGetByIdResponse
/** The checkout metadata we set; any key may be missing. */
type OrderMeta = Partial<Record<string, string>>

const PAID_STATUSES = new Set(['PAID', 'COMPLETE', 'OVERPAID'])

const BTC_METHODS = new Set(['BITCOIN', 'LIGHTNING', 'LIQUID'])

const STATUS_TEXT: Partial<Record<ZapriteOrder['status'], string>> = {
  OVERPAID: 'overpaid',
  COMPLETE: 'completed',
}

/** The webhook fields we read, under every name Zaprite has sent them. */
const WebhookFields = z
  .object({
    eventType: z.unknown(),
    event_type: z.unknown(),
    type: z.unknown(),
    orderId: z.unknown(),
    order_id: z.unknown(),
    data: z.unknown(),
  })
  .partial()
const WebhookData = z.object({ orderId: z.unknown() }).partial()

function formatAmount(amount: number, currency: string): string {
  if (currency === 'BTC' || currency === 'LBTC') {
    return `${amount.toLocaleString()} sats`
  }
  return `$${(amount / 100).toFixed(2)} ${currency}`
}

/** Text a buyer typed, safe in Slack mrkdwn and Telegram Markdown: no links, mentions or formatting. */
function plain(text: string): string {
  return text.replace(/[*_~`<>[\]]/g, '')
}

function methodEmoji(method: string): string {
  if (BTC_METHODS.has(method)) return '₿'
  if (method === 'CARD') return '💳'
  if (method === 'CASH') return '💵'
  return '💰'
}

/** The first value that is set and not empty: what a chain of `||` picked. */
function firstText(...values: (string | null | undefined)[]): string | undefined {
  return values.find(hasText)
}

/** The event type and order id, read as `body.eventType ?? body.event_type ?? body.type`. */
function readEvent(body: unknown): { eventType: unknown; orderId: unknown } {
  // Reading a field of a null body threw, and the handler answered 503. Keep that.
  if (body === null) throw new TypeError('Zaprite webhook body is null')
  const fields = WebhookFields.safeParse(body)
  if (!fields.success) return { eventType: undefined, orderId: undefined }
  const { eventType, event_type, type, orderId, order_id, data } = fields.data
  const nested = WebhookData.safeParse(data)
  return {
    eventType: eventType ?? event_type ?? type,
    orderId: orderId ?? order_id ?? (nested.success ? nested.data.orderId : undefined),
  }
}

/** Merch orders carry the `merch` tag, a `merch_` id, or a product in their metadata. */
function detectMerch(order: ZapriteOrder, meta: OrderMeta): boolean {
  const tagMatch = order.tags.includes('merch')
  const prefixMatch = (order.externalUniqId ?? '').startsWith('merch_')
  const metaMatch = hasText(meta.productId)
  const isMerchOrder = tagMatch || prefixMatch || metaMatch

  logger.info('merch detection', {
    tagMatch,
    prefixMatch,
    metaMatch,
    isMerchOrder,
    tags: order.tags,
    externalUniqId: order.externalUniqId,
    metaProductId: meta.productId,
  })
  return isMerchOrder
}

/** Store a merch order in the database with the payment marker. */
async function recordMerchPayment(orderId: string, order: ZapriteOrder, meta: OrderMeta) {
  const externalId = order.externalUniqId ?? null
  const productId = meta.productId ?? null
  const productName = meta.productName ?? order.label ?? 'Unknown'
  const size = meta.size ?? null

  // Inventory is decremented atomically at checkout time, not here

  const confirmedMethods = order.transactions
    .filter((t) => t.status === 'CONFIRMED')
    .map((t) => t.method)

  logger.info('creating DB order', {
    externalId,
    zapriteOrderId: orderId,
    productId,
    productName,
    size,
    amount: order.totalAmount,
    currency: order.currency,
    paymentMethod: confirmedMethods[0] ?? null,
  })

  return recordPayment(orderId, {
    external_id: externalId,
    zaprite_order_id: orderId,
    product_id: productId,
    product_name: productName,
    size,
    amount: order.totalAmount,
    currency: order.currency,
    payment_method: confirmedMethods[0] ?? null,
    ...customerColumns(order.customerData),
    paid_at: order.paidAt ?? new Date().toISOString(),
  })
}

/** The buyer's contact and shipping columns, null where Zaprite has none. */
function customerColumns(customer: ZapriteOrder['customerData']) {
  return {
    customer_name: customer.name ?? null,
    customer_email: customer.email ?? null,
    customer_phone: customer.phone ?? null,
    ...shippingColumns(customer.address),
  }
}

function shippingColumns(addr: ZapriteOrder['customerData']['address']) {
  return {
    shipping_address_line1: addr?.line1 ?? null,
    shipping_address_line2: addr?.line2 ?? null,
    shipping_city: addr?.city ?? null,
    shipping_state: addr?.state ?? null,
    shipping_zip: addr?.zipCode ?? null,
    shipping_country: addr?.countryCode ?? null,
  }
}

/** Records the payment once, with the merch order when there is one. */
async function recordOrder(
  orderId: string,
  order: ZapriteOrder,
  meta: OrderMeta,
  isMerch: boolean,
) {
  if (!isMerch) {
    const payment = await recordPayment(orderId)
    return { notificationPending: payment.notificationPending, dbOrderId: null }
  }
  const payment = await recordMerchPayment(orderId, order, meta)
  const dbOrderId = payment.orderId ?? null
  if (payment.notificationPending) logger.info('DB order created successfully', { dbOrderId })
  return { notificationPending: payment.notificationPending, dbOrderId }
}

function shippingAddress(order: ZapriteOrder): string | null {
  const addr = order.customerData.address
  const addressParts = [
    addr?.line1,
    addr?.line2,
    [addr?.city, addr?.state].filter(Boolean).join(', '),
    addr?.zipCode,
    addr?.countryCode,
  ].filter(Boolean)
  return addressParts.length > 0 ? addressParts.join('\n') : null
}

// A bounty named on /get-involved/fund: a Node Lead sets it up and puts the funder's name on it
function bountyLines(meta: OrderMeta): string[] {
  if (!hasText(meta.bountyTitle)) return []
  return [
    '',
    `⚡ *New bounty to set up:* ${plain(meta.bountyTitle)}`,
    ...(hasText(meta.bountyDetails) ? [plain(meta.bountyDetails)] : []),
    '_Post it as a draft in /admin/bounties with the funder as its patron._',
  ]
}

function shippingLines(addressStr: string | null, phone: string | null): string[] {
  if (addressStr === null && !hasText(phone)) return []
  return [
    '',
    '📦 *Shipping Info*',
    ...(addressStr === null ? [] : [`\`\`\`\n${plain(addressStr)}\n\`\`\``]),
    ...(hasText(phone) ? [`Phone: \`${phone}\``] : []),
  ]
}

/** Sats received over Bitcoin rails, as a suffix for the headline; empty when none. */
function satsLine(confirmedTxs: ZapriteOrder['transactions']): string {
  const totalSats = confirmedTxs
    .filter((t) => BTC_METHODS.has(t.method) && (t.currency === 'BTC' || t.currency === 'LBTC'))
    .reduce((sum, t) => sum + t.amount, 0)
  return totalSats > 0 ? ` · ${totalSats.toLocaleString()} sats` : ''
}

interface Sale {
  order: ZapriteOrder
  meta: OrderMeta
  isMerchOrder: boolean
  dbOrderId: string | null
}

/** Who paid and for what, as the sales notification names them. */
function saleNames(order: ZapriteOrder) {
  const customer =
    firstText(
      order.customerData.name,
      order.contact?.displayName,
      order.contact?.legalName,
      order.customerData.email,
    ) ?? 'Anonymous'
  const label =
    firstText(order.label, order.paymentLink?.title, order.invoice?.title, order.invoice?.number) ??
    order.orderType
  return { customer, label }
}

/** The sales notification for a paid order, and the payment method it leads with. */
function salesMessage({ order, meta, isMerchOrder, dbOrderId }: Sale) {
  const { customer, label } = saleNames(order)
  const addressStr = shippingAddress(order)
  const phone = order.customerData.phone ?? null
  const email = order.customerData.email

  const confirmedTxs = order.transactions.filter((t) => t.status === 'CONFIRMED')
  const methods = [...new Set(confirmedTxs.map((t) => t.method))]
  const primaryMethod = methods[0] ?? 'unknown'
  const isBtcPayment = methods.some((m) => BTC_METHODS.has(m))

  const statusText = STATUS_TEXT[order.status] ?? 'paid'
  const sats = isBtcPayment ? satsLine(confirmedTxs) : ''
  const amount = formatAmount(order.totalAmount, order.currency)

  const viewOrderUrl =
    isMerchOrder && hasText(dbOrderId)
      ? `${getBaseUrl()}/admin/store/orders/${dbOrderId}`
      : order.checkoutUrl

  logger.info('sending sales notification', {
    statusText,
    amount,
    label,
    methods,
    isMerchOrder,
    dbOrderId,
    viewOrderUrl,
    hasAddress: addressStr !== null,
    hasPhone: hasText(phone),
  })

  // Buyer-typed text goes through plain(), and the email in a code span, so
  // neither Slack nor Telegram reads it as formatting.
  const text = [
    `${methodEmoji(primaryMethod)} *Payment ${statusText}* · *${amount}*${sats}`,
    '',
    `*Label:* ${plain(label)}`,
    `*Customer:* ${plain(customer)}`,
    `*Method:* ${methods.map((m) => m.toLowerCase()).join(', ')}`,
    `*Type:* ${order.orderType}`,
    ...(hasText(email) ? [`*Email:* \`${email}\``] : []),
    ...bountyLines(meta),
    ...(isMerchOrder ? shippingLines(addressStr, phone) : []),
    '',
    `View order: ${viewOrderUrl}`,
  ].join('\n')

  return { text, primaryMethod }
}

/** Notify the operators, then mark the payment notified. Null when delivery failed. */
async function notifySales(orderId: string, sale: Sale): Promise<string | null> {
  const { text, primaryMethod } = salesMessage(sale)
  try {
    if (await sendNotification(text)) await markPaymentNotified(orderId)
    logger.info('sales notification handled')
    return primaryMethod
  } catch (notifyErr) {
    logger.error('FAILED to send sales notification', { err: notifyErr })
    return null
  }
}

function paymentKind(
  isMerchOrder: boolean,
  tags: string[],
): ServerEvents['payment_completed']['kind'] {
  if (isMerchOrder) return 'merch'
  return tags.includes('donation') ? 'donation' : 'other'
}

function logOrder(order: ZapriteOrder) {
  logger.info('zaprite order fetched', {
    status: order.status,
    orderType: order.orderType,
    tags: order.tags,
    externalUniqId: order.externalUniqId,
    metadata: order.metadata,
    label: order.label,
    totalAmount: order.totalAmount,
    currency: order.currency,
    hasAddress: order.customerData.address != null,
    transactionCount: order.transactions.length,
    paidAt: order.paidAt,
  })
}

async function handleOrder(orderId: string): Promise<NextResponse> {
  // Fetch the full order from Zaprite
  logger.info('fetching order from Zaprite', { orderId })
  const result = await zaprite.orderGetById({ path: { id: orderId } })
  if (result.error !== undefined) {
    logger.error('FAILED to fetch order from Zaprite', { orderId, error: result.error })
    return NextResponse.json({ error: 'Payment lookup failed' }, { status: 503 })
  }

  const order = result.data
  logOrder(order)

  // Only notify on paid events
  if (!PAID_STATUSES.has(order.status)) {
    logger.info('skipping — not paid', { status: order.status })
    return NextResponse.json({ ok: true })
  }

  const meta: OrderMeta = order.metadata
  const isMerchOrder = detectMerch(order, meta)

  // Store merch orders in the database
  const { notificationPending, dbOrderId } = await recordOrder(orderId, order, meta, isMerchOrder)
  if (!notificationPending) return NextResponse.json({ ok: true })

  const primaryMethod = await notifySales(orderId, { order, meta, isMerchOrder, dbOrderId })
  if (primaryMethod === null) {
    return NextResponse.json({ error: 'Notification delivery failed' }, { status: 503 })
  }

  // After notification so a retried webhook doesn't count the payment twice.
  await trackServer('payment_completed', {
    provider: 'zaprite',
    kind: paymentKind(isMerchOrder, order.tags),
    method: primaryMethod.toLowerCase(),
    currency: order.currency,
    amount: order.totalAmount,
  })

  logger.info('webhook complete', { orderId })
  return NextResponse.json({ ok: true })
}

export async function POST(request: Request) {
  if (!isZapriteConfigured) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  try {
    const { eventType, orderId } = readEvent(await request.json())

    logger.info('parsed', { eventType, orderId })

    const hasOrderId = Boolean(orderId)
    if (eventType !== 'order.change' || !hasOrderId) {
      logger.info('ignoring — not an order.change event')
      return NextResponse.json({ ok: true })
    }
    // Zaprite sends a string id; a number reads the same in the lookup URL.
    if (typeof orderId !== 'string' && typeof orderId !== 'number') {
      logger.error('FAILED to fetch order from Zaprite', { orderId, error: 'unusable order id' })
      return NextResponse.json({ error: 'Payment lookup failed' }, { status: 503 })
    }
    return await handleOrder(String(orderId))
  } catch (error) {
    logger.error('UNHANDLED ERROR', { err: error })
    return NextResponse.json({ error: 'Payment processing failed' }, { status: 503 })
  }
}
