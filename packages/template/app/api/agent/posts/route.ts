import { requireApiKey } from '@/lib/require-api-key'
import { createPost, getAllPostsAdmin } from '@/lib/posts'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { NewPost } from './schema'

const logger = log('api/agent/posts')

export async function GET(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  logger.info('GET entry', { userId: auth.userId })

  const url = new URL(request.url)
  const status = url.searchParams.get('status')
  const featured = url.searchParams.get('featured')
  const since = url.searchParams.get('since')
  const until = url.searchParams.get('until')
  const limit = url.searchParams.get('limit')

  let posts = await getAllPostsAdmin()

  if (hasText(status)) posts = posts.filter((p) => p.status === status)
  if (featured !== null) posts = posts.filter((p) => p.featured === (featured === 'true'))
  if (hasText(since)) posts = posts.filter((p) => p.created_at >= since)
  if (hasText(until)) posts = posts.filter((p) => p.created_at <= until)
  if (hasText(limit)) posts = posts.slice(0, parseInt(limit, 10))

  logger.info('posts fetched', { count: posts.length })
  return NextResponse.json(posts)
}

export async function POST(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const parsed = await parseBody(request, NewPost)
  if (!parsed.ok) {
    logger.warn('validation error', { status: parsed.response.status, userId: auth.userId })
    return parsed.response
  }
  const data = parsed.data
  logger.info('POST entry', { title: data.title, userId: auth.userId })

  const post = await createPost({
    title: data.title,
    body: data.body ?? '',
    author_id: auth.attributedUserId ?? auth.userId,
    excerpt: data.excerpt ?? null,
    featured_image: data.featured_image ?? null,
    featured: data.featured ?? false,
    status: data.status ?? 'draft',
    published_at: data.published_at ?? null,
    meta_title: data.meta_title ?? null,
    meta_description: data.meta_description ?? null,
    og_image: data.og_image ?? null,
    tags: data.tags ?? [],
  })

  logger.info('post created', { postId: post.id, title: post.title })
  return NextResponse.json(post, { status: 201 })
}
