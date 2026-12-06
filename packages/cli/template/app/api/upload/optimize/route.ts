import { put, del } from '@vercel/blob'
import { requireAdminApi } from '@/lib/require-admin'
import { optimizeImage } from '@/lib/optimize-image'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { parseBody } from '@/lib/request-body'

const logger = log('api/upload/optimize')

const OptimizeRequest = z.object({
  blobUrl: z.string({ error: 'Missing blobUrl' }).min(1, 'Missing blobUrl'),
  pathname: z.string().nullish(),
  folder: z.string().nullish(),
})

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await parseBody(request, OptimizeRequest)
  if (!body.ok) {
    logger.warn('validation error: blobUrl missing')
    return body.response
  }
  const { blobUrl, pathname, folder } = body.data
  logger.info('POST entry', { blobUrl: blobUrl.split('/').pop() })

  // Fetch the raw file from blob storage
  const res = await fetch(blobUrl)
  if (!res.ok) {
    return NextResponse.json({ error: 'Failed to fetch blob' }, { status: 500 })
  }

  const arrayBuffer = await res.arrayBuffer()
  const contentType = res.headers.get('content-type') ?? 'application/octet-stream'
  const originalName = pathname ?? blobUrl.split('/').pop() ?? 'image'

  // Create a File object for optimizeImage
  const file = new File([arrayBuffer], originalName, { type: contentType })
  logger.info('optimizing image', { filename: originalName })
  const { buffer, filename, mimeType } = await optimizeImage(file)

  // Upload optimized version
  const blobFolder = folder ?? 'posts'
  const optimized = await put(`${blobFolder}/${Date.now()}-${filename}`, buffer, {
    access: 'public',
    contentType: mimeType,
  })

  // Delete the original unoptimized blob
  await del(blobUrl)

  logger.info('optimization complete', { filename, size: buffer.byteLength })
  return NextResponse.json({ url: optimized.url })
}
