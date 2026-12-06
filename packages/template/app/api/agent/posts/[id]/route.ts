import { requireApiKey } from '@/lib/require-api-key'
import { getPostById, updatePost } from '@/lib/posts'
import { parseBody } from '@/lib/request-body'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { PostPatch } from '../schema'

const logger = log('api/agent/posts/[id]')

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await params
  logger.info('GET entry', { id })
  const post = await getPostById(id)
  if (!post) {
    logger.warn('post not found', { id })
    return NextResponse.json({ error: 'Post not found' }, { status: 404 })
  }

  return NextResponse.json(post)
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await params
  logger.info('PATCH entry', { id })
  const parsed = await parseBody(request, PostPatch)
  if (!parsed.ok) {
    logger.warn('validation error', { id, status: parsed.response.status })
    return parsed.response
  }
  const data = parsed.data

  // A null title, body or status keeps the current value.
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
  })

  if (!post) {
    logger.warn('post not found', { id })
    return NextResponse.json({ error: 'Post not found' }, { status: 404 })
  }

  logger.info('post updated', { id })
  return NextResponse.json(post)
}
