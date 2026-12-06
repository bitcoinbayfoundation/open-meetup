import { requireAdminApi } from '@/lib/require-admin'
import { deleteMedia, moveMedia } from '@/lib/media'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { parseBody } from '@/lib/request-body'

const logger = log('api/media/[id]')

const MoveMedia = z.object({
  folder: z.string({ error: 'folder is required' }).min(1, 'folder is required'),
})

export async function PATCH(request: Request, ctx: RouteContext<'/api/media/[id]'>) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized PATCH attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  const body = await parseBody(request, MoveMedia)
  if (!body.ok) {
    logger.warn('validation error: folder missing', { id })
    return body.response
  }
  const { folder } = body.data
  logger.info('PATCH entry', { id, folder })

  const media = await moveMedia(id, folder)
  if (!media) {
    logger.warn('media not found', { id })
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  logger.info('media moved', { id, folder })
  return NextResponse.json(media)
}

export async function DELETE(_request: Request, ctx: RouteContext<'/api/media/[id]'>) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized DELETE attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('DELETE entry', { id })
  const deleted = await deleteMedia(id)

  if (!deleted) {
    logger.warn('media not found', { id })
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  logger.info('media deleted', { id })
  return NextResponse.json({ ok: true })
}
