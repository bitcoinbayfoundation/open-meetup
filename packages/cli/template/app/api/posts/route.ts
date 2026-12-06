import { requireAdminApi } from '@/lib/require-admin'
import { createPost } from '@/lib/posts'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { broadcastPost } from './broadcast'
import { NewPost } from './schema'

const logger = log('api/posts')

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await parseBody(request, NewPost)
  if (!body.ok) {
    logger.warn('validation error: title missing')
    return body.response
  }
  const data = body.data
  logger.info('POST entry', { title: data.title })

  // createPost stores a missing optional field as null
  const post = await createPost({
    title: data.title,
    body: data.body ?? '',
    author_id: data.author_id ?? session.user.id,
    excerpt: data.excerpt,
    featured_image: data.featured_image,
    featured: data.featured ?? false,
    status: data.status ?? 'draft',
    published_at: data.published_at,
    meta_title: data.meta_title,
    meta_description: data.meta_description,
    og_image: data.og_image,
    tags: data.tags ?? [],
  })

  logger.info('post created', { postId: post.id, title: post.title, status: post.status })

  // Broadcast if requested
  if (data.broadcast === true && hasText(data.broadcast_segment_id)) {
    await broadcastPost(logger, post, data.broadcast_segment_id, { postId: post.id })
  }

  return NextResponse.json(post, { status: 201 })
}
