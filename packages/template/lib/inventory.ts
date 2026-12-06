import { pool } from './db'
import { log } from './logger'
import { zaprite } from './zaprite'

const logger = log('inventory')

export async function reserveInventory(productId: string, externalId: string, expiresAt: Date) {
  const { rowCount } = await pool.query(
    `WITH reserved AS (
       UPDATE products SET inventory_count = inventory_count - 1, updated_at = now()
       WHERE id = $1 AND is_published = true AND inventory_count > 0
       RETURNING id
     )
     INSERT INTO inventory_reservations (external_id, product_id, expires_at, check_after)
     SELECT $2, id, $3, $3 FROM reserved`,
    [productId, externalId, expiresAt],
  )
  return (rowCount ?? 0) > 0
}

export async function releaseInventory(externalId: string) {
  // The state transition and stock restoration are one statement. Concurrent
  // checks and webhook retries can restore a reservation only once.
  await pool.query(
    `WITH released AS (
       UPDATE inventory_reservations SET status = 'released'
       WHERE external_id = $1 AND status = 'reserved' RETURNING product_id
     )
     UPDATE products SET inventory_count = inventory_count + 1, updated_at = now()
     WHERE id IN (SELECT product_id FROM released)`,
    [externalId],
  )
}

export async function reconcileExpiredInventory() {
  // Browsing the store also recovers abandoned checkouts, including when all
  // stock is reserved and there is no buy button to start another checkout.
  const { rows } = await pool.query<{ external_id: string }>(
    `UPDATE inventory_reservations SET check_after = now() + interval '1 minute'
     WHERE external_id IN (
       SELECT external_id FROM inventory_reservations
       WHERE status = 'reserved' AND check_after <= now()
       ORDER BY check_after LIMIT 20 FOR UPDATE SKIP LOCKED
     ) RETURNING external_id`,
  )
  await Promise.all(
    rows.map(async ({ external_id }) => {
      try {
        const result = await zaprite.orderGetById({
          path: { id: external_id },
          signal: AbortSignal.timeout(5000),
        })
        if (result.error) {
          // A definitive not-found after expiration also recovers reservations
          // left behind by a failed or interrupted order-creation request.
          if (result.response.status === 404) await releaseInventory(external_id)
          else throw new Error(`Zaprite lookup failed: ${result.response.status}`)
          return
        }
        const order = result.data
        if (['PAID', 'COMPLETE', 'OVERPAID'].includes(order.status)) {
          await pool.query(
            `UPDATE inventory_reservations SET status = 'paid'
           WHERE external_id = $1 AND status = 'reserved'`,
            [external_id],
          )
          return
        }
        // Expiration blocks new payments, but Zaprite still accepts payments
        // already in flight. Never release processing or partially paid orders.
        if (
          order.status === 'PENDING' &&
          order.expiresAt != null &&
          order.expiresAt !== '' &&
          new Date(order.expiresAt).getTime() <= Date.now() &&
          order.transactions.every((transaction) => transaction.status === 'CANCELED')
        ) {
          await releaseInventory(external_id)
        }
      } catch (error) {
        logger.error('Could not reconcile expired reservation', {
          err: error,
          externalId: external_id,
        })
      }
    }),
  )
}
