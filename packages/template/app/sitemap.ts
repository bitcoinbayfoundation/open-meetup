import type { MetadataRoute } from 'next'
import config from '@/site.config'
import { pool } from '@/lib/db'
import { getPublishedProducts, isStoreOpen } from '@/lib/products'
import { getBoard } from '@/lib/portal/bounties'
import { isPortalEnabled } from '@/lib/portal/enabled'
import { isPageEnabled } from '@/lib/feature-pages'

const BASE = config.url

const STATIC_PAGES: MetadataRoute.Sitemap = [
  { url: BASE, changeFrequency: 'weekly', priority: 1 },
  { url: `${BASE}/about`, changeFrequency: 'monthly', priority: 0.8 },
  { url: `${BASE}/events`, changeFrequency: 'weekly', priority: 0.9 },
  { url: `${BASE}/posts`, changeFrequency: 'daily', priority: 0.8 },
  { url: `${BASE}/education`, changeFrequency: 'monthly', priority: 0.7 },
  { url: `${BASE}/donate`, changeFrequency: 'monthly', priority: 0.7 },
  { url: `${BASE}/donate/daf`, changeFrequency: 'monthly', priority: 0.5 },
  { url: `${BASE}/donate/employer-match`, changeFrequency: 'monthly', priority: 0.5 },
  { url: `${BASE}/contact`, changeFrequency: 'yearly', priority: 0.5 },
  { url: `${BASE}/photos`, changeFrequency: 'weekly', priority: 0.6 },
  { url: `${BASE}/map`, changeFrequency: 'monthly', priority: 0.7 },
  { url: `${BASE}/media`, changeFrequency: 'monthly', priority: 0.5 },
  { url: `${BASE}/brand`, changeFrequency: 'yearly', priority: 0.3 },
  { url: `${BASE}/partners`, changeFrequency: 'monthly', priority: 0.6 },
  { url: `${BASE}/store`, changeFrequency: 'weekly', priority: 0.7 },
  { url: `${BASE}/terms`, changeFrequency: 'monthly', priority: 0.6 },
  { url: `${BASE}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
  { url: `${BASE}/get-involved`, changeFrequency: 'monthly', priority: 0.8 },
  { url: `${BASE}/get-involved/how-it-works`, changeFrequency: 'monthly', priority: 0.7 },
  { url: `${BASE}/get-involved/fund`, changeFrequency: 'monthly', priority: 0.6 },
  { url: `${BASE}/get-involved/node-leads`, changeFrequency: 'monthly', priority: 0.6 },
  { url: `${BASE}/bounties`, changeFrequency: 'daily', priority: 0.8 },
  { url: `${BASE}/ledger`, changeFrequency: 'daily', priority: 0.6 },
  { url: `${BASE}/money`, changeFrequency: 'monthly', priority: 0.6 },
  { url: `${BASE}/volunteer`, changeFrequency: 'monthly', priority: 0.7 },
]

interface SlugRow {
  slug: string
  updated_at: string | Date
}

/**
 * One kind of dynamic page. Each one reads from the database, which can be
 * unavailable at build time or not configured at all: then it contributes no
 * pages and the rest of the sitemap still builds.
 */
async function pagesOrNone(
  load: () => Promise<MetadataRoute.Sitemap>,
): Promise<MetadataRoute.Sitemap> {
  try {
    return await load()
  } catch {
    return []
  }
}

function postPages() {
  return pagesOrNone(async () => {
    const { rows } = await pool.query<SlugRow>(
      `SELECT slug, updated_at FROM posts WHERE status = 'published' AND (published_at IS NULL OR published_at <= now()) ORDER BY created_at DESC`,
    )
    return rows.map((row) => ({
      url: `${BASE}/posts/${row.slug}`,
      lastModified: new Date(row.updated_at),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }))
  })
}

function eventPages() {
  return pagesOrNone(async () => {
    const { rows } = await pool.query<SlugRow>(
      `SELECT slug, updated_at FROM events WHERE status = 'published' ORDER BY start_at DESC`,
    )
    return rows.map((row) => ({
      url: `${BASE}/events/${row.slug}`,
      lastModified: new Date(row.updated_at),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }))
  })
}

async function productPages() {
  if (!isStoreOpen) return []
  return pagesOrNone(async () => {
    const products = await getPublishedProducts()
    return products.map((product) => ({
      url: `${BASE}/store/${product.slug}`,
      lastModified: new Date(product.updated_at),
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    }))
  })
}

async function bountyPages() {
  if (!isPortalEnabled) return []
  return pagesOrNone(async () => {
    const board = await getBoard()
    return board.map((b) => ({
      url: `${BASE}/bounties/${b.slug}`,
      lastModified: new Date(b.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    }))
  })
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // One after another, as each hits the same database
  const bounties = await bountyPages()
  const posts = await postPages()
  const products = await productPages()
  const events = await eventPages()
  const pages = STATIC_PAGES.filter((page) => isPageEnabled(new URL(page.url).pathname))
  return [...pages, ...bounties, ...posts, ...products, ...events]
}
