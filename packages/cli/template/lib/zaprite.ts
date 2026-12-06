import { ZapriteApi, type OrderSearchData, type OrderSearchResponse } from '@zaprite/api'
import { hasText } from './text'
import { z } from 'zod'
import config from '@/site.config'
import { log } from './logger'

const logger = log('zaprite')

export const isZapriteConfigured = hasText(process.env.ZAPRITE_API_KEY)

/** One-time online donations: turned on in site.config and paid through Zaprite. */
export const isDonationCheckoutEnabled = config.donations.enabled && isZapriteConfigured

/**
 * The one Zaprite client. Callers check isZapriteConfigured first; an unset
 * key sends no Authorization header.
 */
export const zaprite = new ZapriteApi({
  apiKey: process.env.ZAPRITE_API_KEY ?? '',
})

type OrderSearchQuery = NonNullable<OrderSearchData['query']>
type OrderStatus = NonNullable<OrderSearchQuery['status']>[number]
type Order = OrderSearchResponse['items'][number]
type Transaction = Order['transactions'][number]

const ORDER_STATUSES: readonly OrderStatus[] = [
  'PENDING',
  'PROCESSING',
  'PAID',
  'OVERPAID',
  'UNDERPAID',
  'COMPLETE',
  'ABANDONED',
]

function toOrderStatus(status: string): OrderStatus {
  const known = ORDER_STATUSES.find((s) => s === status)
  if (known === undefined) throw new Error(`Unknown order status: ${status}`)
  return known
}

/** A page number the caller set: not missing, 0 or NaN. */
function isPage(page: number | undefined): page is number {
  return page !== undefined && page !== 0 && !Number.isNaN(page)
}

/** Zaprite's error body carries a message; anything else gets `fallback`. */
const ZapriteError = z.object({ message: z.string() })

function errorMessage(error: unknown, fallback: string): string {
  const parsed = ZapriteError.safeParse(error)
  return parsed.success ? parsed.data.message : fallback
}

export async function getOrders(
  opts: {
    page?: number
    status?: string
    search?: string
    includePending?: boolean
  } = {},
) {
  logger.info('fetching orders', { page: opts.page, status: opts.status })
  const query: OrderSearchQuery = {}
  if (isPage(opts.page)) query.page = opts.page
  if (opts.search != null && opts.search !== '') query.search = opts.search
  if (opts.status != null && opts.status !== '') query.status = [toOrderStatus(opts.status)]
  if (opts.includePending === true) query.includePending = 'true'
  query.sortBy = 'createdAt'
  query.sortOrder = 'desc'

  const result = await zaprite.orderSearch({ query })
  if (result.error) {
    const message = errorMessage(result.error, 'Failed to fetch orders')
    logger.error('failed to fetch orders', { error: message })
    throw new Error(message)
  }
  return result.data
}

/** Every non-pending order, one page after another. */
async function fetchSettledOrders(page = 1): Promise<Order[]> {
  const result = await zaprite.orderSearch({
    query: { page, sortBy: 'createdAt', sortOrder: 'desc' },
  })
  if (result.error) {
    throw new Error(errorMessage(result.error, 'Failed to fetch orders'))
  }
  const { items, meta } = result.data
  if (page >= meta.pagesCount) return items
  return [...items, ...(await fetchSettledOrders(page + 1))]
}

const BTC_METHODS = new Set(['BITCOIN', 'LIGHTNING', 'LIQUID'])
const PAID_STATUSES = new Set(['PAID', 'COMPLETE', 'OVERPAID'])

function isBtcDenominated(currency: string): boolean {
  return currency === 'BTC' || currency === 'LBTC'
}

interface Revenue {
  fiatRevenueCents: number
  btcRevenueCents: number // USD-equivalent of BTC payments (in cents)
  btcRevenueSats: number // raw sats received across all BTC-method transactions
}

/** Adds one confirmed transaction of a paid order to the revenue totals. */
function addPaidTransaction(revenue: Revenue, tx: Transaction, isBtc: boolean) {
  // Use amountInOrderCurrency (order's currency, e.g. cents for USD invoices paid in BTC)
  const amt = tx.amountInOrderCurrency ?? tx.amount
  const isBtcCurrency = isBtcDenominated(tx.orderCurrency ?? tx.currency)

  if (isBtc) {
    // Always track the raw sats sent
    if (isBtcDenominated(tx.currency)) revenue.btcRevenueSats += tx.amount
    // Track the fiat-equivalent value; a BTC-denominated order paid in BTC has none
    if (!isBtcCurrency) revenue.btcRevenueCents += amt
  } else if (isBtcCurrency) {
    revenue.btcRevenueSats += amt
  } else {
    revenue.fiatRevenueCents += amt
  }
}

export async function getOrdersSummary() {
  logger.info('fetching orders summary')
  // Fetch all non-pending orders across all pages to compute totals
  // First pass: all non-pending (PAID, COMPLETE, OVERPAID, UNDERPAID, PROCESSING)
  const allOrders = await fetchSettledOrders()

  // Also get pending count (just first page for the meta count)
  const pendingResult = await zaprite.orderSearch({
    query: { status: ['PENDING'], includePending: 'true' },
  })
  const pendingCount = pendingResult.data?.meta.itemsCount ?? 0

  // Compute stats — all revenue derived from confirmed transactions, not order totals
  const totalOrders = allOrders.length + pendingCount
  const byStatus = new Map<string, { count: number; amount: number }>()
  const byMethod = new Map<string, number>()
  const revenue: Revenue = { fiatRevenueCents: 0, btcRevenueCents: 0, btcRevenueSats: 0 }
  let btcTxCount = 0
  let fiatTxCount = 0

  for (const order of allOrders) {
    const s = order.status
    const status = byStatus.get(s) ?? { count: 0, amount: 0 }
    status.count++
    status.amount += order.totalAmount
    byStatus.set(s, status)

    const isPaid = PAID_STATUSES.has(s)

    for (const tx of order.transactions) {
      if (tx.status !== 'CONFIRMED') continue

      const m = tx.method
      byMethod.set(m, (byMethod.get(m) ?? 0) + 1)

      const isBtc = BTC_METHODS.has(m)
      if (isBtc) btcTxCount++
      else fiatTxCount++

      if (isPaid) addPaidTransaction(revenue, tx, isBtc)
    }
  }

  const { fiatRevenueCents, btcRevenueCents, btcRevenueSats } = revenue
  const totalRevenueCents = fiatRevenueCents + btcRevenueCents
  const totalTxCount = btcTxCount + fiatTxCount
  const btcRatio = totalTxCount > 0 ? btcTxCount / totalTxCount : 0

  logger.info('orders summary fetched', {
    totalOrders: allOrders.length + pendingCount,
    pendingCount,
  })
  return {
    totalOrders,
    pendingCount,
    byStatus: Object.fromEntries(byStatus),
    totalRevenueCents,
    fiatRevenueCents,
    btcRevenueCents,
    btcRevenueSats,
    byMethod: Object.fromEntries(byMethod),
    paidOrderCount: allOrders.length,
    btcTxCount,
    fiatTxCount,
    btcRatio,
  }
}

export async function getContacts(opts: { page?: number } = {}) {
  logger.info('fetching contacts', { page: opts.page })
  const query: { page?: number } = {}
  if (isPage(opts.page)) query.page = opts.page

  const result = await zaprite.contactSearch({ query })
  if (result.error) {
    throw new Error(errorMessage(result.error, 'Failed to fetch contacts'))
  }
  return result.data
}
