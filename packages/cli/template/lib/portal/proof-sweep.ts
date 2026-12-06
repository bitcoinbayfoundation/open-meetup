import { del, list } from '@vercel/blob'
import { pool } from '@/lib/db'
import { log } from '@/lib/logger'
import { PROOF_PREFIX } from './proof'
import { hasText } from '@/lib/text'

const logger = log('portal/proof-sweep')

/** Long enough that nobody is still filling in the form that uploaded the file. */
const UNUSED_AFTER_MS = 3 * 86_400_000

/** Every blob under the proof prefix, a page at a time: each page needs the cursor the last one gave. */
async function listProofBlobs(cursor?: string): Promise<{ url: string; uploadedAt: Date }[]> {
  const page = await list({ prefix: PROOF_PREFIX, cursor, limit: 1000 })
  const next = page.hasMore ? page.cursor : undefined
  if (!hasText(next)) return page.blobs
  return [...page.blobs, ...(await listProofBlobs(next))]
}

/** Deletes in batches of 100, one batch after another. */
async function deleteInBatches(urls: string[]): Promise<void> {
  if (urls.length === 0) return
  await del(urls.slice(0, 100))
  await deleteInBatches(urls.slice(100))
}

/**
 * Deletes proof files no claim uses: forms abandoned after an upload, and
 * duplicate claims. Without this the public upload endpoint would be free
 * file hosting.
 */
export async function sweepUnusedProofFiles(): Promise<{ checked: number; deleted: number }> {
  const { rows } = await pool.query<{ url: string }>(
    `SELECT DISTINCT f->>'url' AS url FROM bounty_claims, jsonb_array_elements(proof_files) AS f`,
  )
  const used = new Set(rows.map((r) => r.url))
  const cutoff = Date.now() - UNUSED_AFTER_MS

  const blobs = await listProofBlobs()
  const unused = blobs
    .filter((blob) => !used.has(blob.url) && blob.uploadedAt.getTime() < cutoff)
    .map((blob) => blob.url)
  const checked = blobs.length

  await deleteInBatches(unused)
  logger.info('proof sweep done', { checked, deleted: unused.length })
  return { checked, deleted: unused.length }
}
