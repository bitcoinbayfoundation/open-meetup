import { handleUpload } from '@vercel/blob/client'
import { requireAdminApi } from '@/lib/require-admin'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { uploadEvent } from '../upload-event'

const logger = log('api/upload/handle')

export async function POST(request: Request) {
  logger.info('POST entry')
  const body: unknown = await request.json()

  try {
    const response = await handleUpload({
      body: uploadEvent(body),
      request,
      onBeforeGenerateToken: async () => {
        const session = await requireAdminApi()
        if (!session) {
          logger.warn('unauthorized upload attempt')
          throw new Error('Unauthorized')
        }

        logger.info('upload token granted')
        return {
          allowedContentTypes: [
            'image/jpeg',
            'image/png',
            'image/webp',
            'image/gif',
            'image/avif',
            'image/tiff',
            'image/svg+xml',
            'application/octet-stream',
            'video/mp4',
            'video/quicktime',
            'video/webm',
          ],
          maximumSizeInBytes: 200 * 1024 * 1024, // 200MB
        }
      },
    })

    return NextResponse.json(response)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed'
    logger.error('upload handle error', { err: error })
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
