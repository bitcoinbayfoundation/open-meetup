import { requireAdminApi } from '@/lib/require-admin'
import { isStoreEnabled, createProduct, normalizeSizes } from '@/lib/products'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { parseBody } from '@/lib/request-body'

const logger = log('api/products')

/** POST body: `name` and `price` are checked first, in that order. */
const NewProduct = z.object({
  name: z.string({ error: 'Name is required' }).min(1, 'Name is required'),
  price: z.number({ error: 'Valid price is required' }).min(1, 'Valid price is required'),
  description: z.string().nullish(),
  image_url: z.string().nullish(),
  inventory_count: z.number().nullish(),
  /** Checked by normalizeSizes. */
  sizes: z.unknown().optional(),
  is_published: z.boolean().nullish(),
})

export async function POST(request: Request) {
  if (!isStoreEnabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await parseBody(request, NewProduct)
  if (!body.ok) {
    logger.warn('validation error', { status: body.response.status })
    return body.response
  }
  const { name, description, price, image_url, inventory_count, sizes, is_published } = body.data

  logger.info('POST entry', { name })

  const product = await createProduct({
    name,
    description: description ?? '',
    price,
    image_url: image_url ?? null,
    inventory_count: inventory_count ?? 0,
    sizes: normalizeSizes(sizes),
    is_published: is_published ?? false,
  })

  logger.info('product created', { productId: product.id, name: product.name })
  return NextResponse.json(product, { status: 201 })
}
