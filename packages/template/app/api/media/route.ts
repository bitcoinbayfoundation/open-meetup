import { put, del } from '@vercel/blob'
import { requireAdminApi } from '@/lib/require-admin'
import { getAllMedia, createMedia } from '@/lib/media'
import { optimizeImage } from '@/lib/optimize-image'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'

const logger = log('api/media')

const NewMedia = z.object({
  blobUrl: z.string({ error: 'Missing blobUrl' }).min(1, 'Missing blobUrl'),
  filename: z.string().nullish(),
  folder: z.string().nullish(),
  alt: z.string().nullish(),
})

export async function GET(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const folderParam = searchParams.get('folder')
  const folder = hasText(folderParam) ? folderParam : undefined
  logger.info('GET entry', { folder })
  const media = await getAllMedia(folder)

  return NextResponse.json(media)
}

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await parseBody(request, NewMedia)
  if (!body.ok) {
    logger.warn('validation error: blobUrl missing')
    return body.response
  }
  const { blobUrl, filename: rawFilename, folder: rawFolder, alt } = body.data

  logger.info('POST entry', { filename: rawFilename })

  const folder = hasText(rawFolder) ? rawFolder : '/'

  // Fetch the raw file from blob storage
  const res = await fetch(blobUrl)
  if (!res.ok) {
    return NextResponse.json({ error: 'Failed to fetch blob' }, { status: 500 })
  }

  const arrayBuffer = await res.arrayBuffer()
  const contentType = res.headers.get('content-type') ?? 'application/octet-stream'
  const originalName = rawFilename ?? blobUrl.split('/').pop() ?? 'file'

  // Optimize with sharp
  const file = new File([arrayBuffer], originalName, { type: contentType })
  logger.info('optimizing image', { filename: originalName })
  const { buffer, filename, mimeType } = await optimizeImage(file)

  // Upload optimized version
  const blobPath = `media${folder === '/' ? '' : `/${folder}`}/${Date.now()}-${filename}`
  const optimized = await put(blobPath, buffer, {
    access: 'public',
    contentType: mimeType,
  })

  // Delete the original unoptimized blob
  await del(blobUrl)

  const media = await createMedia({
    filename,
    url: optimized.url,
    alt: alt ?? null,
    mime_type: mimeType,
    size: buffer.byteLength,
    folder,
    uploaded_by: session.user.id,
  })

  logger.info('media uploaded', { mediaId: media.id, filename, size: buffer.byteLength })
  return NextResponse.json(media, { status: 201 })
}
