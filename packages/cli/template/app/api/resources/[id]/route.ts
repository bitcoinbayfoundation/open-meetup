import { requireAdminApi } from '@/lib/require-admin'
import { updateResource, deleteResource, RESOURCE_CATEGORIES } from '@/lib/resources'
import { parseBody } from '@/lib/request-body'
import { z } from 'zod'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'

const logger = log('api/resources/[id]')

/** PUT body: any subset of the fields. */
const ResourcePatch = z.object({
  title: z.string().optional(),
  url: z.string().optional(),
  category: z.enum(RESOURCE_CATEGORIES).optional(),
  description: z.string().optional(),
  author: z.string().nullish(),
  image: z.string().nullish(),
  featured: z.boolean().optional(),
  status: z.string().optional(),
  tags: z.array(z.string()).optional(),
})

export async function PUT(request: Request, ctx: RouteContext<'/api/resources/[id]'>) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized PUT attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('PUT entry', { id })
  const body = await parseBody(request, ResourcePatch)
  if (!body.ok) {
    logger.warn('validation error', { id, status: body.response.status })
    return body.response
  }

  const resource = await updateResource(id, body.data)
  if (!resource) {
    logger.warn('resource not found', { id })
    return NextResponse.json({ error: 'Resource not found' }, { status: 404 })
  }

  logger.info('resource updated', { id })
  return NextResponse.json(resource)
}

export async function DELETE(_request: Request, ctx: RouteContext<'/api/resources/[id]'>) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized DELETE attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await ctx.params
  logger.info('DELETE entry', { id })
  await deleteResource(id)

  logger.info('resource deleted', { id })
  return NextResponse.json({ ok: true })
}
