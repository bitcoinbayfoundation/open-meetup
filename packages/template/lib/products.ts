import config from '@/site.config'
import { isDbConfigured, pool } from './db'
import { log } from './logger'
import { slugify, uniqueSlug } from './slug'
import { hasText } from './text'
import { isZapriteConfigured } from './zaprite'

const logger = log('products')

/** The merch store is turned on in site.config; admins can manage products. */
export const isStoreEnabled = config.store?.enabled === true

/** The public store: turned on, with products in the database and checkout through Zaprite. */
export const isStoreOpen = isStoreEnabled && isDbConfigured && isZapriteConfigured

export interface Product {
  id: string
  name: string
  slug: string
  description: string
  price: number
  image_url: string | null
  inventory_count: number
  sizes: string[]
  is_published: boolean
  created_at: string
  updated_at: string
}

/**
 * Coerce arbitrary request input into a clean list of size labels: trimmed,
 * de-duplicated, non-empty strings. Anything that isn't an array becomes [].
 */
export function normalizeSizes(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of input) {
    if (typeof raw !== 'string') continue
    const size = raw.trim()
    if (size === '' || seen.has(size)) continue
    seen.add(size)
    result.push(size)
  }
  return result
}

export async function getAllProducts(): Promise<Product[]> {
  const { rows } = await pool.query<Product>(`SELECT * FROM products ORDER BY created_at DESC`)
  return rows
}

export async function getPublishedProducts(): Promise<Product[]> {
  const { rows } = await pool.query<Product>(
    `SELECT * FROM products
     WHERE is_published = true
     ORDER BY created_at DESC`,
  )
  return rows
}

export async function getProductById(id: string): Promise<Product | null> {
  const { rows } = await pool.query<Product>(`SELECT * FROM products WHERE id = $1`, [id])
  return rows.at(0) ?? null
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const { rows } = await pool.query<Product>(`SELECT * FROM products WHERE slug = $1`, [slug])
  return rows.at(0) ?? null
}

export async function createProduct(data: {
  name: string
  description?: string
  price: number
  image_url?: string | null
  inventory_count?: number
  sizes?: string[]
  is_published?: boolean
}): Promise<Product> {
  logger.info('creating product', { name: data.name })
  const slug = await uniqueSlug('products', slugify(data.name))
  const { rows } = await pool.query<Product>(
    `INSERT INTO products (name, slug, description, price, image_url, inventory_count, sizes, is_published)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      data.name,
      slug,
      data.description ?? '',
      data.price,
      data.image_url ?? null,
      data.inventory_count ?? 0,
      data.sizes ?? [],
      data.is_published ?? false,
    ],
  )
  logger.info('product created', { id: rows[0].id })
  return rows[0]
}

export async function updateProduct(
  id: string,
  data: Partial<{
    name: string
    description: string
    price: number
    image_url: string | null
    inventory_count: number
    sizes: string[]
    is_published: boolean
  }>,
): Promise<Product | null> {
  logger.info('updating product', { id })
  const existing = await getProductById(id)
  if (!existing) {
    logger.warn('product not found for update', { id })
    return null
  }

  const name = data.name ?? existing.name
  const slug =
    hasText(data.name) && data.name !== existing.name
      ? await uniqueSlug('products', slugify(data.name), id)
      : existing.slug

  const { rows } = await pool.query<Product>(
    `UPDATE products
     SET name = $1, slug = $2, description = $3, price = $4, image_url = $5,
         inventory_count = $6, sizes = $7, is_published = $8, updated_at = now()
     WHERE id = $9
     RETURNING *`,
    [
      name,
      slug,
      data.description ?? existing.description,
      data.price ?? existing.price,
      data.image_url !== undefined ? data.image_url : existing.image_url,
      data.inventory_count ?? existing.inventory_count,
      data.sizes ?? existing.sizes,
      data.is_published ?? existing.is_published,
      id,
    ],
  )
  return rows.at(0) ?? null
}

export async function deleteProduct(id: string): Promise<void> {
  logger.info('deleting product', { id })
  await pool.query(`DELETE FROM products WHERE id = $1`, [id])
}
