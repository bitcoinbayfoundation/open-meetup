import { put } from '@vercel/blob'
import { requireApiKey } from '@/lib/require-api-key'
import { createMedia } from '@/lib/media'
import { optimizeImage } from '@/lib/optimize-image'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'

const logger = log('api/agent/media')

/** A non-empty text field from the form, or null. */
function textField(formData: FormData, key: string): string | null {
  const value = formData.get(key)
  return typeof value === 'string' && value !== '' ? value : null
}

export async function POST(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const formData = await request.formData()
  const fileValue = formData.get('file')
  const file = fileValue instanceof File ? fileValue : null
  const folder = textField(formData, 'folder') ?? '/'
  const alt = textField(formData, 'alt')

  logger.info('POST entry', { filename: file?.name })

  if (!file) {
    logger.warn('no file provided')
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  const { buffer, filename, mimeType } = await optimizeImage(file)

  const blobPath = `media${folder === '/' ? '' : `/${folder}`}/${Date.now()}-${filename}`
  const blob = await put(blobPath, buffer, { access: 'public', contentType: mimeType })

  const media = await createMedia({
    filename,
    url: blob.url,
    alt,
    mime_type: mimeType,
    size: buffer.byteLength,
    folder,
    uploaded_by: auth.userId,
  })

  logger.info('media uploaded', { mediaId: media.id, filename })
  return NextResponse.json(media, { status: 201 })
}
