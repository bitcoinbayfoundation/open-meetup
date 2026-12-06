import { isDbConfigured, pool } from './db'
import type { PoolClient } from 'pg'
import { log } from './logger'
import { hasText } from './text'

const logger = log('orders')

export interface Order {
  id: string
  external_id: string | null
  zaprite_order_id: string | null
  product_id: string | null
  product_name: string
  size: string | null
  amount: number
  currency: string
  status: 'paid' | 'shipped' | 'delivered'
  payment_method: string | null
  customer_name: string | null
  customer_email: string | null
  customer_phone: string | null
  shipping_address_line1: string | null
  shipping_address_line2: string | null
  shipping_city: string | null
  shipping_state: string | null
  shipping_zip: string | null
  shipping_country: string | null
  paid_at: string | null
  shipped_at: string | null
  delivered_at: string | null
  created_at: string
  updated_at: string
}

export async function getAllOrders(
  opts: {
    status?: string
    page?: number
    limit?: number
  } = {},
): Promise<{ items: Order[]; total: number }> {
  const conditions: string[] = []
  const params: unknown[] = []
  let paramIdx = 1

  if (hasText(opts.status)) {
    conditions.push(`status = $${paramIdx++}`)
    params.push(opts.status)
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  const limit = opts.limit ?? 50
  const offset = ((opts.page ?? 1) - 1) * limit

  const [{ rows }, countResult] = await Promise.all([
    pool.query<Order>(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, offset],
    ),
    pool.query<{ count: string }>(`SELECT COUNT(*) FROM orders ${where}`, params),
  ])

  return {
    items: rows,
    total: parseInt(countResult.rows[0].count, 10),
  }
}

export async function getOrderById(id: string): Promise<Order | null> {
  const { rows } = await pool.query<Order>(`SELECT * FROM orders WHERE id = $1`, [id])
  return rows.at(0) ?? null
}

export async function getOrderByExternalId(externalId: string): Promise<Order | null> {
  const { rows } = await pool.query<Order>(`SELECT * FROM orders WHERE external_id = $1`, [
    externalId,
  ])
  return rows.at(0) ?? null
}

type NewOrder = {
  external_id?: string | null
  zaprite_order_id?: string | null
  product_id?: string | null
  product_name: string
  size?: string | null
  amount: number
  currency?: string
  payment_method?: string | null
  customer_name?: string | null
  customer_email?: string | null
  customer_phone?: string | null
  shipping_address_line1?: string | null
  shipping_address_line2?: string | null
  shipping_city?: string | null
  shipping_state?: string | null
  shipping_zip?: string | null
  shipping_country?: string | null
  paid_at?: string | null
}

/** The buyer's contact and shipping columns, null where the order has none. */
function contactParams(data: NewOrder): (string | null)[] {
  return [
    data.customer_name ?? null,
    data.customer_email ?? null,
    data.customer_phone ?? null,
    data.shipping_address_line1 ?? null,
    data.shipping_address_line2 ?? null,
    data.shipping_city ?? null,
    data.shipping_state ?? null,
    data.shipping_zip ?? null,
    data.shipping_country ?? null,
  ]
}

async function createOrder(data: NewOrder, client: PoolClient): Promise<Order> {
  logger.info('creating order', { product_name: data.product_name })
  const { rows } = await client.query<Order>(
    `INSERT INTO orders (
       external_id, zaprite_order_id, product_id, product_name, size,
       amount, currency, payment_method,
       customer_name, customer_email, customer_phone,
       shipping_address_line1, shipping_address_line2,
       shipping_city, shipping_state, shipping_zip, shipping_country,
       paid_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
     RETURNING *`,
    [
      data.external_id ?? null,
      data.zaprite_order_id ?? null,
      data.product_id ?? null,
      data.product_name,
      data.size ?? null,
      data.amount,
      data.currency ?? 'USD',
      data.payment_method ?? null,
      ...contactParams(data),
      data.paid_at ?? null,
    ],
  )
  logger.info('order created', { id: rows[0].id })
  return rows[0]
}

export async function updateOrderStatus(
  id: string,
  status: 'shipped' | 'delivered',
): Promise<Order | null> {
  logger.info('updating order status', { id, status })
  const timestampCol = status === 'shipped' ? 'shipped_at' : 'delivered_at'
  const { rows } = await pool.query<Order>(
    `UPDATE orders
     SET status = $1, ${timestampCol} = now(), updated_at = now()
     WHERE id = $2
     RETURNING *`,
    [status, id],
  )
  return rows.at(0) ?? null
}

export async function getOrderStats(): Promise<{
  total: number
  paid: number
  shipped: number
  delivered: number
  needsFulfillment: number
  totalRevenueCents: number
}> {
  logger.info('fetching order stats')
  // COUNT and SUM come back from pg as strings
  const { rows } = await pool.query<{
    total: string
    paid: string
    shipped: string
    delivered: string
    needs_fulfillment: string
    total_revenue_cents: string
  }>(
    `SELECT
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE status = 'paid') AS paid,
       COUNT(*) FILTER (WHERE status = 'shipped') AS shipped,
       COUNT(*) FILTER (WHERE status = 'delivered') AS delivered,
       -- needs_fulfillment = paid but not yet shipped or delivered
       COUNT(*) FILTER (WHERE status = 'paid') AS needs_fulfillment,
       COALESCE(SUM(amount), 0) AS total_revenue_cents
     FROM orders`,
  )
  const r = rows[0]
  const stats = {
    total: parseInt(r.total, 10),
    paid: parseInt(r.paid, 10),
    shipped: parseInt(r.shipped, 10),
    delivered: parseInt(r.delivered, 10),
    needsFulfillment: parseInt(r.needs_fulfillment, 10),
    totalRevenueCents: parseInt(r.total_revenue_cents, 10),
  }
  logger.info('order stats fetched', {
    total: stats.total,
    needsFulfillment: stats.needsFulfillment,
  })
  return stats
}

/** Marks the checkout's stock reservation paid, inside the payment's transaction. */
async function settleReservation(client: PoolClient, externalId: string): Promise<void> {
  const reservation = await client.query<{ status: string; product_id: string }>(
    `SELECT status, product_id FROM inventory_reservations WHERE external_id = $1 FOR UPDATE`,
    [externalId],
  )
  if (reservation.rows.at(0)?.status === 'released') {
    // A late settlement must consume stock again. Keep any shortfall
    // visible in inventory instead of silently leaving paid stock for sale.
    await client.query(
      `UPDATE products SET inventory_count = inventory_count - 1, updated_at = now() WHERE id = $1`,
      [reservation.rows[0].product_id],
    )
  }
  await client.query(`UPDATE inventory_reservations SET status = 'paid' WHERE external_id = $1`, [
    externalId,
  ])
}

/**
 * Records a paid Zaprite order once. Without a database there is nothing to
 * record or dedupe: every delivery notifies. (The store needs the database,
 * so `data` never comes then.)
 */
export async function recordPayment(zapriteOrderId: string, data?: NewOrder) {
  if (!isDbConfigured) return { duplicate: false, notificationPending: true, orderId: undefined }
  return recordPaymentInDb(zapriteOrderId, data)
}

/** Commit fulfillment and the webhook marker together, or leave both retryable. */
async function recordPaymentInDb(zapriteOrderId: string, data?: NewOrder) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rowCount } = await client.query(
      `INSERT INTO webhook_log (zaprite_order_id) VALUES ($1) ON CONFLICT DO NOTHING`,
      [zapriteOrderId],
    )
    if ((rowCount ?? 0) === 0) {
      // Older code could save the marker without saving fulfillment. Repair
      // those deliveries as well, serializing against other retries.
      const marker = await client.query<{ notified_at: Date | null }>(
        `SELECT notified_at FROM webhook_log WHERE zaprite_order_id = $1 FOR UPDATE`,
        [zapriteOrderId],
      )
      const existing = data
        ? await client.query<{ id: string }>(`SELECT id FROM orders WHERE zaprite_order_id = $1`, [
            zapriteOrderId,
          ])
        : null
      if (!data || (existing?.rowCount ?? 0) > 0) {
        await client.query('COMMIT')
        return {
          duplicate: true,
          notificationPending: marker.rows[0].notified_at === null,
          orderId: existing?.rows.at(0)?.id,
        }
      }
    }
    const order = data ? await createOrder(data, client) : undefined
    if (data && hasText(data.external_id)) await settleReservation(client, data.external_id)
    await client.query('COMMIT')
    return { duplicate: false, notificationPending: true, orderId: order?.id }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function markPaymentNotified(zapriteOrderId: string) {
  if (!isDbConfigured) return
  await pool.query(`UPDATE webhook_log SET notified_at = now() WHERE zaprite_order_id = $1`, [
    zapriteOrderId,
  ])
}
