import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { z } from 'zod'
import { getBaseUrl } from '@/lib/get-host'
import { isStoreOpen, getProductById, type Product } from '@/lib/products'
import { reserveInventory, releaseInventory, reconcileExpiredInventory } from '@/lib/inventory'
import { log } from '@/lib/logger'
import { trackServer } from '@/lib/analytics'
import { zaprite } from '@/lib/zaprite'
import { hasText } from '@/lib/text'

const logger = log('api/store/checkout')

/** Both fields are checked below. Anything but an object sends neither. */
const CheckoutBody = z
  .object({
    productId: z.unknown(),
    /** Checked against the product's sizes, when it has any. */
    size: z.unknown(),
  })
  .partial()
  .catch({})

/** The size the buyer picked, null for a product without sizes, or undefined when it isn't one. */
function selectSize(product: Product, size: unknown): string | null | undefined {
  if (product.sizes.length === 0) return null
  if (typeof size !== 'string' || !product.sizes.includes(size)) {
    logger.warn('invalid or missing size', {
      productName: product.name,
      size,
      available: product.sizes,
    })
    return undefined
  }
  return size
}

interface Checkout {
  product: Product
  orderId: string
  selectedSize: string | null
  expiresAt: Date
  redirectUrl: string
}

function createZapriteOrder({ product, orderId, selectedSize, expiresAt, redirectUrl }: Checkout) {
  return zaprite.orderCreate({
    signal: AbortSignal.timeout(15000),
    body: {
      amount: product.price,
      currency: 'USD',
      label: hasText(selectedSize)
        ? `Merch — ${product.name} (${selectedSize})`
        : `Merch — ${product.name}`,
      externalUniqId: orderId,
      expiresAt: expiresAt.toISOString(),
      redirectUrl,
      tags: ['merch', 'store'],
      metadata: {
        productId: product.id,
        productName: product.name,
        ...(hasText(selectedSize) ? { size: selectedSize } : {}),
      },
      customerFields: {
        name: 'REQUIRED',
        email: 'REQUIRED',
        address: 'REQUIRED',
      },
    },
  })
}

function logProduct(product: Product | null) {
  logger.info(
    'product lookup',
    product
      ? {
          id: product.id,
          name: product.name,
          slug: product.slug,
          published: product.is_published,
          inventory: product.inventory_count,
        }
      : { result: 'not found' },
  )
}

/** Reserve stock and open the Zaprite checkout for it. */
async function checkout(product: Product, selectedSize: string | null) {
  const baseUrl = getBaseUrl()
  const orderId = `merch_${randomUUID().replace(/-/g, '').slice(0, 16)}`
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000)
  await reconcileExpiredInventory()
  const reserved = await reserveInventory(product.id, orderId, expiresAt)
  if (!reserved) {
    logger.warn('product out of stock (atomic check)', { productName: product.name })
    return NextResponse.json({ error: 'Product is out of stock' }, { status: 400 })
  }
  logger.info('inventory reserved for', { productName: product.name })

  const redirectUrl = `${baseUrl}/store/thank-you?order=${orderId}`

  logger.info('creating zaprite order', {
    orderId,
    product: product.name,
    amount: product.price,
    redirectUrl,
    baseUrl,
  })

  const result = await createZapriteOrder({
    product,
    orderId,
    selectedSize,
    expiresAt,
    redirectUrl,
  })

  if (result.error) {
    // Client errors mean creation was rejected. On network/server failures,
    // retain the reservation until reconciliation confirms its outcome.
    if (
      result.response.status >= 400 &&
      result.response.status < 500 &&
      ![408, 409].includes(result.response.status)
    ) {
      await releaseInventory(orderId)
    }
    const msg = (result.error as { message?: string }).message ?? 'Failed to create order'
    logger.error('zaprite error', { error: result.error })
    return NextResponse.json({ error: msg }, { status: 500 })
  }

  logger.info('zaprite order created', {
    zapriteOrderId: result.data.id,
    externalId: orderId,
    checkoutUrl: result.data.checkoutUrl,
  })
  await trackServer('store_checkout_created', { product: product.slug, size: selectedSize })

  return NextResponse.json({
    checkoutUrl: result.data.checkoutUrl,
    orderId: result.data.id,
  })
}

export async function POST(request: Request) {
  if (!isStoreOpen) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  try {
    const { productId, size } = CheckoutBody.parse(await request.json())
    logger.info('request received', { productId, size })

    if (typeof productId !== 'string' || productId === '') {
      logger.warn('invalid productId', { productId })
      return NextResponse.json({ error: 'Invalid product' }, { status: 400 })
    }

    const product = await getProductById(productId)
    logProduct(product)

    if (!product?.is_published) {
      logger.warn('product not found or not published', { productId })
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }

    // Validate size against the product's available sizes
    const selectedSize = selectSize(product, size)
    if (selectedSize === undefined) {
      return NextResponse.json({ error: 'Please select a valid size.' }, { status: 400 })
    }

    return await checkout(product, selectedSize)
  } catch (error) {
    logger.error('unexpected error', { err: error })
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
