import { requireApiKey } from '@/lib/require-api-key'
import { createResource, getAllResourcesAdmin } from '@/lib/resources'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { NewResource } from './schema'

const logger = log('api/agent/resources')

export async function GET(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  logger.info('GET entry', { userId: auth.userId })

  const url = new URL(request.url)
  const status = url.searchParams.get('status')
  const category = url.searchParams.get('category')
  const featured = url.searchParams.get('featured')
  const since = url.searchParams.get('since')
  const until = url.searchParams.get('until')
  const limit = url.searchParams.get('limit')

  let resources = await getAllResourcesAdmin()

  if (hasText(status)) resources = resources.filter((r) => r.status === status)
  if (hasText(category)) resources = resources.filter((r) => r.category === category)
  if (featured !== null) resources = resources.filter((r) => r.featured === (featured === 'true'))
  if (hasText(since)) resources = resources.filter((r) => r.created_at >= since)
  if (hasText(until)) resources = resources.filter((r) => r.created_at <= until)
  if (hasText(limit)) resources = resources.slice(0, parseInt(limit, 10))

  logger.info('resources fetched', { count: resources.length })
  return NextResponse.json(resources)
}

export async function POST(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const parsed = await parseBody(request, NewResource)
  if (!parsed.ok) {
    logger.warn('validation error', { status: parsed.response.status, userId: auth.userId })
    return parsed.response
  }
  const data = parsed.data
  logger.info('POST entry', { title: data.title, userId: auth.userId })

  const resource = await createResource({
    title: data.title,
    url: data.url,
    description: data.description ?? '',
    author_id: auth.attributedUserId ?? auth.userId,
    author: data.author ?? null,
    image: data.image ?? null,
    category: data.category,
    featured: data.featured ?? false,
    status: data.status ?? 'draft',
    tags: data.tags ?? [],
  })

  logger.info('resource created', { resourceId: resource.id, title: resource.title })
  return NextResponse.json(resource, { status: 201 })
}
