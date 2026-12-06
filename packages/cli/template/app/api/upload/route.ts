import { put } from '@vercel/blob'
import { requireAdminApi } from '@/lib/require-admin'
import { optimizeImage } from '@/lib/optimize-image'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'

const logger = log('api/upload')

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('POST entry')
  const formData = await request.formData()
  const file = formData.get('file')

  if (!(file instanceof File)) {
    logger.warn('no file provided')
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  const { buffer, filename, mimeType } = await optimizeImage(file)

  const blob = await put(`posts/${Date.now()}-${filename}`, buffer, {
    access: 'public',
    contentType: mimeType,
  })

  logger.info('upload successful', { filename, size: buffer.byteLength })
  return NextResponse.json({ url: blob.url })
}
