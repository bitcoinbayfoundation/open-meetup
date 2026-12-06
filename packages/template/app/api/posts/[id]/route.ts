import { requireAdminApi } from '@/lib/require-admin'
import { updatePost, deletePost } from '@/lib/posts'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { broadcastPost } from '../broadcast'
import { PostPatch } from '../schema'

const logger = log('api/posts/[id]')

export async function PUT(request: Request, ctx: RouteContext<'/api/posts/[id]'>) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized PUT attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('PUT entry', { id })
  const body = await parseBody(request, PostPatch)
  if (!body.ok) {
    logger.warn('validation error', { id, status: body.response.status })
    return body.response
  }
  const data = body.data

  // A null title, body, status or author keeps the current value.
  const post = await updatePost(id, {
    title: data.title ?? undefined,
    body: data.body ?? undefined,
    excerpt: data.excerpt,
    featured_image: data.featured_image,
    featured: data.featured,
    status: data.status ?? undefined,
    published_at: data.published_at,
    meta_title: data.meta_title,
    meta_description: data.meta_description,
    og_image: data.og_image,
    tags: data.tags,
    author_id: data.author_id ?? undefined,
  })
  if (!post) {
    logger.warn('post not found', { id })
    return NextResponse.json({ error: 'Post not found' }, { status: 404 })
  }

  logger.info('post updated', { id })

  // Broadcast if requested
  if (data.broadcast === true && hasText(data.broadcast_segment_id)) {
    await broadcastPost(logger, post, data.broadcast_segment_id, { id })
  }

  return NextResponse.json(post)
}

export async function DELETE(_request: Request, ctx: RouteContext<'/api/posts/[id]'>) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized DELETE attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('DELETE entry', { id })
  await deletePost(id)

  logger.info('post deleted', { id })
  return NextResponse.json({ ok: true })
}
