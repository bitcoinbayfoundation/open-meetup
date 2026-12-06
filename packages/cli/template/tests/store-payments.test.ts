import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { after, before, beforeEach, test } from 'node:test'
import { Pool } from 'pg'

type InventoryModule = typeof import('../lib/inventory')
type OrdersModule = typeof import('../lib/orders')

const rawDatabaseUrl = process.env.STORE_TEST_DATABASE_URL
if (!rawDatabaseUrl) {
  throw new Error(
    'STORE_TEST_DATABASE_URL is required and must point to a disposable local Postgres database',
  )
}

const databaseUrl = new URL(rawDatabaseUrl)
const localHosts = new Set(['127.0.0.1', 'localhost', '[::1]'])
if (
  !['postgres:', 'postgresql:'].includes(databaseUrl.protocol) ||
  !localHosts.has(databaseUrl.hostname) ||
  databaseUrl.searchParams.has('host') ||
  databaseUrl.searchParams.has('hostaddr')
) {
  throw new Error(
    'STORE_TEST_DATABASE_URL must use localhost, 127.0.0.1, or ::1 without a host override',
  )
}

const schemaName = `store_payments_${process.pid}_${randomUUID().replaceAll('-', '')}`
const quoteIdentifier = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`
const poolDatabaseUrl = new URL(databaseUrl)
poolDatabaseUrl.searchParams.delete('sslmode')
poolDatabaseUrl.searchParams.delete('uselibpqcompat')
const migrationNames = [
  '002_store.sql',
  '003_webhook_log.sql',
  '006_product_sizes.sql',
  '008_inventory_reservations.sql',
]

let adminPool: Pool | undefined
let appPool: Pool | undefined
let reserveInventory: InventoryModule['reserveInventory']
let releaseInventory: InventoryModule['releaseInventory']
let reconcileExpiredInventory: InventoryModule['reconcileExpiredInventory']
let recordPayment: OrdersModule['recordPayment']
let markPaymentNotified: OrdersModule['markPaymentNotified']

/** The app's pool; only the cleanup in `after` runs without it, when `before` failed early. */
function app(): Pool {
  if (appPool === undefined) throw new Error('the app pool is not set up')
  return appPool
}

before(async () => {
  adminPool = new Pool({
    connectionString: poolDatabaseUrl.toString(),
    ssl: { rejectUnauthorized: false },
  })
  await adminPool.query(`CREATE SCHEMA ${quoteIdentifier(schemaName)}`)

  const client = await adminPool.connect()
  try {
    await client.query(`SET search_path TO ${quoteIdentifier(schemaName)}, public`)
    for (const migrationName of migrationNames) {
      const migrationPath = fileURLToPath(
        new URL(`../migrations/${migrationName}`, import.meta.url),
      )
      await client.query(await readFile(migrationPath, 'utf8'))
    }
  } finally {
    client.release()
  }

  const appDatabaseUrl = new URL(poolDatabaseUrl)
  appDatabaseUrl.searchParams.set('options', `-c search_path=${schemaName},public`)
  process.env.POSTGRES_URL = appDatabaseUrl.toString()
  process.env.ZAPRITE_API_KEY = 'store-payment-test'

  const inventory = await import('../lib/inventory')
  const orders = await import('../lib/orders')
  ;({ pool: appPool } = await import('../lib/db'))
  ;({ reserveInventory, releaseInventory, reconcileExpiredInventory } = inventory)
  ;({ recordPayment, markPaymentNotified } = orders)
})

beforeEach(async () => {
  await app().query('TRUNCATE inventory_reservations, orders, webhook_log, products CASCADE')
})

after(async () => {
  await appPool?.end()
  if (adminPool) {
    await adminPool.query(`DROP SCHEMA ${quoteIdentifier(schemaName)} CASCADE`)
    await adminPool.end()
  }
})

async function createProduct(inventoryCount = 1): Promise<string> {
  const { rows } = await app().query<{ id: string }>(
    `INSERT INTO products (name, slug, price, inventory_count, is_published)
     VALUES ($1, $2, $3, $4, true)
     RETURNING id`,
    ['Test shirt', `test-shirt-${randomUUID()}`, 2500, inventoryCount],
  )
  return rows[0].id
}

async function reservationState(externalId: string) {
  const { rows } = await app().query<{
    status: 'reserved' | 'paid' | 'released'
    inventory_count: number
  }>(
    `SELECT reservation.status, product.inventory_count
     FROM inventory_reservations reservation
     JOIN products product ON product.id = reservation.product_id
     WHERE reservation.external_id = $1`,
    [externalId],
  )
  return rows[0]
}

test('only one concurrent checkout reserves the last unit', async () => {
  const productId = await createProduct(1)
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000)

  const results = await Promise.all([
    reserveInventory(productId, 'last-unit-a', expiresAt),
    reserveInventory(productId, 'last-unit-b', expiresAt),
  ])

  assert.deepEqual(
    results.toSorted((a, b) => Number(a) - Number(b)),
    [false, true],
  )
  const product = await app().query<{ inventory_count: number }>(
    'SELECT inventory_count FROM products WHERE id = $1',
    [productId],
  )
  const reservations = await app().query<{ count: string }>(
    'SELECT count(*) FROM inventory_reservations',
  )
  assert.equal(product.rows[0].inventory_count, 0)
  assert.equal(Number(reservations.rows[0].count), 1)
})

test('concurrent releases restore a reservation exactly once', async () => {
  const productId = await createProduct(1)
  const externalId = 'release-once'
  assert.equal(
    await reserveInventory(productId, externalId, new Date(Date.now() + 30 * 60 * 1000)),
    true,
  )

  await Promise.all([
    releaseInventory(externalId),
    releaseInventory(externalId),
    releaseInventory(externalId),
  ])

  assert.deepEqual(await reservationState(externalId), {
    status: 'released',
    inventory_count: 1,
  })
})

test('a failed fulfillment rolls back its marker and remains retryable', async () => {
  const productId = await createProduct(1)
  const externalId = 'payment-retry'
  const zapriteOrderId = 'zaprite-payment-retry'
  await reserveInventory(productId, externalId, new Date(Date.now() + 30 * 60 * 1000))

  const payment = {
    external_id: externalId,
    zaprite_order_id: zapriteOrderId,
    product_id: '00000000-0000-0000-0000-000000000000',
    product_name: 'Test shirt',
    amount: 2500,
  }
  await assert.rejects(recordPayment(zapriteOrderId, payment))

  const afterFailure = await app().query<{
    markers: string
    orders: string
  }>(
    `SELECT
       (SELECT count(*) FROM webhook_log) AS markers,
       (SELECT count(*) FROM orders) AS orders`,
  )
  assert.deepEqual(afterFailure.rows[0], { markers: '0', orders: '0' })
  assert.deepEqual(await reservationState(externalId), {
    status: 'reserved',
    inventory_count: 0,
  })

  const retry = await recordPayment(zapriteOrderId, {
    ...payment,
    product_id: productId,
  })
  assert.equal(retry.duplicate, false)
  assert.ok(retry.orderId)
  assert.deepEqual(await reservationState(externalId), {
    status: 'paid',
    inventory_count: 0,
  })

  const duplicate = await recordPayment(zapriteOrderId, {
    ...payment,
    product_id: productId,
  })
  assert.deepEqual(duplicate, {
    duplicate: true,
    notificationPending: true,
    orderId: retry.orderId,
  })
  const committed = await app().query<{ markers: string; orders: string }>(
    `SELECT
       (SELECT count(*) FROM webhook_log) AS markers,
       (SELECT count(*) FROM orders) AS orders`,
  )
  assert.deepEqual(committed.rows[0], { markers: '1', orders: '1' })
})

test('duplicate payments remain notification-pending until delivery is marked', async () => {
  const productId = await createProduct(1)
  const externalId = 'notification-retry'
  const zapriteOrderId = 'zaprite-notification-retry'
  await reserveInventory(productId, externalId, new Date(Date.now() + 30 * 60 * 1000))
  const payment = {
    external_id: externalId,
    zaprite_order_id: zapriteOrderId,
    product_id: productId,
    product_name: 'Test shirt',
    amount: 2500,
  }

  const fulfillment = await recordPayment(zapriteOrderId, payment)
  assert.equal(fulfillment.duplicate, false)
  assert.equal(fulfillment.notificationPending, true)
  assert.ok(fulfillment.orderId)

  const pendingRetry = await recordPayment(zapriteOrderId, payment)
  assert.deepEqual(pendingRetry, {
    duplicate: true,
    notificationPending: true,
    orderId: fulfillment.orderId,
  })

  await markPaymentNotified(zapriteOrderId)
  const deliveredRetry = await recordPayment(zapriteOrderId, payment)
  assert.deepEqual(deliveredRetry, {
    duplicate: true,
    notificationPending: false,
    orderId: fulfillment.orderId,
  })
  const state = await app().query<{ orders: string; notified_at: Date | null }>(
    `SELECT
       (SELECT count(*) FROM orders) AS orders,
       notified_at
     FROM webhook_log
     WHERE zaprite_order_id = $1`,
    [zapriteOrderId],
  )
  assert.equal(state.rows[0].orders, '1')
  assert.ok(state.rows[0].notified_at)
})

test('a late payment consumes inventory restored from an expired reservation exactly once', async () => {
  const productId = await createProduct(1)
  const externalId = 'late-payment'
  const zapriteOrderId = 'zaprite-late-payment'
  await reserveInventory(productId, externalId, new Date(Date.now() - 60_000))
  await releaseInventory(externalId)
  assert.deepEqual(await reservationState(externalId), {
    status: 'released',
    inventory_count: 1,
  })

  const payment = {
    external_id: externalId,
    zaprite_order_id: zapriteOrderId,
    product_id: productId,
    product_name: 'Test shirt',
    amount: 2500,
  }
  const settlement = await recordPayment(zapriteOrderId, payment)
  assert.equal(settlement.duplicate, false)
  const duplicate = await recordPayment(zapriteOrderId, payment)
  assert.equal(duplicate.duplicate, true)

  assert.deepEqual(await reservationState(externalId), {
    status: 'paid',
    inventory_count: 0,
  })
  const committed = await app().query<{ markers: string; orders: string }>(
    `SELECT
       (SELECT count(*) FROM webhook_log) AS markers,
       (SELECT count(*) FROM orders) AS orders`,
  )
  assert.deepEqual(committed.rows[0], { markers: '1', orders: '1' })
})

test('reconciliation releases expired pending orders but keeps processing and in-flight payments', async () => {
  const expiredPending = 'expired-pending'
  const processing = 'expired-processing'
  const inFlight = 'expired-in-flight'
  const expiredAt = new Date(Date.now() - 60_000)

  for (const externalId of [expiredPending, processing, inFlight]) {
    const productId = await createProduct(1)
    assert.equal(await reserveInventory(productId, externalId, expiredAt), true)
  }

  const providerOrders: Record<string, object> = {
    [expiredPending]: {
      status: 'PENDING',
      expiresAt: expiredAt.toISOString(),
      transactions: [],
    },
    [processing]: {
      status: 'PROCESSING',
      expiresAt: expiredAt.toISOString(),
      transactions: [{ status: 'PENDING' }],
    },
    [inFlight]: {
      status: 'PENDING',
      expiresAt: expiredAt.toISOString(),
      transactions: [{ status: 'PENDING' }],
    },
  }
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : input.toString())
    const externalId = decodeURIComponent(url.pathname.split('/').at(-1) ?? '')
    const order = providerOrders[externalId]
    assert.ok(order, `unexpected Zaprite lookup for ${externalId}`)
    return new Response(JSON.stringify(order), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }

  try {
    await reconcileExpiredInventory()
  } finally {
    globalThis.fetch = originalFetch
  }

  assert.deepEqual(await reservationState(expiredPending), {
    status: 'released',
    inventory_count: 1,
  })
  assert.deepEqual(await reservationState(processing), {
    status: 'reserved',
    inventory_count: 0,
  })
  assert.deepEqual(await reservationState(inFlight), {
    status: 'reserved',
    inventory_count: 0,
  })
})
