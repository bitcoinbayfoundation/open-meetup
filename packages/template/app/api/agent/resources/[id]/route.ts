import { requireApiKey } from '@/lib/require-api-key'
import { getResourceById, updateResource } from '@/lib/resources'
import { parseBody } from '@/lib/request-body'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { ResourcePatch } from '../schema'

const logger = log('api/agent/resources/[id]')

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await params
  logger.info('GET entry', { id })
  const resource = await getResourceById(id)
  if (!resource) {
    logger.warn('resource not found', { id })
    return NextResponse.json({ error: 'Resource not found' }, { status: 404 })
  }

  return NextResponse.json(resource)
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await params
  logger.info('PATCH entry', { id })
  const parsed = await parseBody(request, ResourcePatch)
  if (!parsed.ok) {
    logger.warn('validation error', { id, status: parsed.response.status })
    return parsed.response
  }
  const data = parsed.data

  // A null title, url, description, category or status keeps the current value.
  const resource = await updateResource(id, {
    title: data.title ?? undefined,
    url: data.url ?? undefined,
    description: data.description ?? undefined,
    author: data.author,
    image: data.image,
    category: data.category ?? undefined,
    featured: data.featured,
    status: data.status ?? undefined,
    tags: data.tags,
  })

  if (!resource) {
    logger.warn('resource not found', { id })
    return NextResponse.json({ error: 'Resource not found' }, { status: 404 })
  }

  logger.info('resource updated', { id })
  return NextResponse.json(resource)
}
