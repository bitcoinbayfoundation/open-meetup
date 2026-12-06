import { pool } from './db'
import { hasText } from './text'

/** A title as a URL slug: lowercase ASCII words joined by hyphens. */
export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

/** Tables whose rows carry a unique `slug`. */
type SlugTable = 'events' | 'newsletters' | 'posts' | 'products' | 'resources' | 'speakers'

/**
 * `base`, else `base-2`, `base-3`, ...: the first slug no row of `table`
 * holds, besides `excludeId` (the row being renamed).
 */
export function uniqueSlug(table: SlugTable, base: string, excludeId?: string): Promise<string> {
  return firstFreeSlug(table, base, excludeId, 1)
}

async function firstFreeSlug(
  table: SlugTable,
  base: string,
  excludeId: string | undefined,
  n: number,
): Promise<string> {
  const slug = n === 1 ? base : `${base}-${n}`
  const { rows } = await pool.query(
    hasText(excludeId)
      ? `SELECT id FROM ${table} WHERE slug = $1 AND id != $2`
      : `SELECT id FROM ${table} WHERE slug = $1`,
    hasText(excludeId) ? [slug, excludeId] : [slug],
  )
  if (rows.length === 0) return slug
  return firstFreeSlug(table, base, excludeId, n + 1)
}
