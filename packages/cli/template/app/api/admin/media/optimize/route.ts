import { put, del } from '@vercel/blob'
import { requireAdminApi } from '@/lib/require-admin'
import { pool } from '@/lib/db'
import type { Media } from '@/lib/media'
import { parseBody } from '@/lib/request-body'
import { inSequence } from '@/lib/sequence'
import { hasText } from '@/lib/text'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import sharp from 'sharp'
import { z } from 'zod'

const logger = log('api/admin/media-optimize')

const MAX_WIDTH = 2400
const MAX_HEIGHT = 2400
const QUALITY = 80

const OPTIMIZABLE_TYPES = new Set(['image/jpeg', 'image/png', 'image/tiff', 'image/avif'])

/** Body: one image by `id`, or `all: true` for every image not yet WebP. */
const OptimizeRequest = z.object({
  id: z.string().nullish(),
  all: z.boolean().nullish(),
})

type MediaRow = Pick<Media, 'id' | 'url' | 'filename' | 'mime_type' | 'folder'>

/** What happened to one image: optimized, skipped, or the error to report. */
type Outcome = 'optimized' | 'skipped' | { error: string }

/** Re-encodes one image as WebP (at most 2400px), replaces its blob, and updates its row. */
async function optimizeRow(row: MediaRow): Promise<Outcome> {
  if (!OPTIMIZABLE_TYPES.has(row.mime_type)) return 'skipped'

  try {
    // Download the image
    const res = await fetch(row.url)
    if (!res.ok) return { error: `Failed to fetch ${row.filename}` }

    const inputBuffer = Buffer.from(await res.arrayBuffer())
    const image = sharp(inputBuffer)
    const metadata = await image.metadata()

    // Process
    let pipeline = image.rotate()
    if (metadata.width > MAX_WIDTH || metadata.height > MAX_HEIGHT) {
      pipeline = pipeline.resize(MAX_WIDTH, MAX_HEIGHT, {
        fit: 'inside',
        withoutEnlargement: true,
      })
    }

    const outputBuffer = await pipeline.webp({ quality: QUALITY }).toBuffer()

    // Upload optimized version
    const baseName = row.filename.replace(/\.[^.]+$/, '')
    const newFilename = `${baseName}.webp`
    const blobPath = `media${row.folder === '/' ? '' : `/${row.folder}`}/${Date.now()}-${newFilename}`

    const blob = await put(blobPath, outputBuffer, {
      access: 'public',
      contentType: 'image/webp',
    })

    // Delete old blob
    try {
      await del(row.url)
    } catch {
      // Old blob may not be deletable (different store), continue
    }

    // Update DB record
    await pool.query(
      `UPDATE media SET url = $1, filename = $2, mime_type = 'image/webp', size = $3 WHERE id = $4`,
      [blob.url, newFilename, outputBuffer.byteLength, row.id],
    )

    return 'optimized'
  } catch (err) {
    logger.error('per-image error', { err, filename: row.filename })
    return {
      error: `Error optimizing ${row.filename}: ${err instanceof Error ? err.message : 'unknown'}`,
    }
  }
}

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const parsed = await parseBody(request, OptimizeRequest)
  if (!parsed.ok) return parsed.response
  const { id, all } = parsed.data
  logger.info('POST entry', { id, all })

  let query: string
  let params: string[]

  if (all === true) {
    // Find all images that aren't webp
    query = `SELECT id, url, filename, mime_type, folder FROM media WHERE mime_type IN ('image/jpeg', 'image/png', 'image/tiff', 'image/avif')`
    params = []
  } else if (hasText(id)) {
    query = `SELECT id, url, filename, mime_type, folder FROM media WHERE id = $1`
    params = [id]
  } else {
    logger.warn('validation error: neither id nor all provided')
    return NextResponse.json({ error: 'Provide id or all: true' }, { status: 400 })
  }

  const { rows } = await pool.query<MediaRow>(query, params)
  logger.info('images to process', { count: rows.length })

  if (rows.length === 0) {
    return NextResponse.json({
      optimized: 0,
      skipped: 0,
      message:
        all === true ? 'No unoptimized images found' : 'Image not found or already optimized',
    })
  }

  // One image at a time: each holds a full-size image in memory.
  const outcomes = await inSequence(rows, optimizeRow)
  const optimized = outcomes.filter((o) => o === 'optimized').length
  const skipped = outcomes.filter((o) => o === 'skipped').length
  const errors = outcomes.flatMap((o) => (typeof o === 'object' ? [o.error] : []))

  logger.info('optimization complete', { optimized, skipped, errors: errors.length })
  return NextResponse.json({ optimized, skipped, errors: errors.length > 0 ? errors : undefined })
}
