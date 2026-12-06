import { requireAdminApi } from '@/lib/require-admin'
import { isStoreEnabled, updateProduct, deleteProduct, normalizeSizes } from '@/lib/products'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { parseBody } from '@/lib/request-body'

const logger = log('api/products/[id]')

/** PUT body: any subset of the fields. */
const ProductPatch = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  price: z.number().optional(),
  image_url: z.string().nullish(),
  inventory_count: z.number().optional(),
  /** Checked by normalizeSizes. */
  sizes: z.unknown().optional(),
  is_published: z.boolean().optional(),
})

export async function PUT(request: Request, ctx: RouteContext<'/api/products/[id]'>) {
  if (!isStoreEnabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized PUT attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('PUT entry', { id })
  const body = await parseBody(request, ProductPatch)
  if (!body.ok) {
    logger.warn('validation error', { id, status: body.response.status })
    return body.response
  }
  const { name, description, price, image_url, inventory_count, sizes, is_published } = body.data

  const product = await updateProduct(id, {
    name,
    description,
    price,
    image_url,
    inventory_count,
    sizes: sizes !== undefined ? normalizeSizes(sizes) : undefined,
    is_published,
  })
  if (!product) {
    logger.warn('product not found', { id })
    return NextResponse.json({ error: 'Product not found' }, { status: 404 })
  }

  logger.info('product updated', { id })
  return NextResponse.json(product)
}

export async function DELETE(_request: Request, ctx: RouteContext<'/api/products/[id]'>) {
  if (!isStoreEnabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized DELETE attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('DELETE entry', { id })
  await deleteProduct(id)

  logger.info('product deleted', { id })
  return NextResponse.json({ ok: true })
}
