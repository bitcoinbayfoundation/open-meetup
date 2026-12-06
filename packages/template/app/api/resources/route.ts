import { requireAdminApi } from '@/lib/require-admin'
import { createResource, RESOURCE_CATEGORIES } from '@/lib/resources'
import { parseBody } from '@/lib/request-body'
import { z } from 'zod'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'

const logger = log('api/resources')

const NewResource = z.object({
  title: z.string({ error: 'Title is required' }).min(1, 'Title is required'),
  url: z.string({ error: 'URL is required' }).min(1, 'URL is required'),
  category: z.enum(RESOURCE_CATEGORIES, { error: 'Category is required' }),
  description: z.string().optional(),
  author: z.string().nullish(),
  image: z.string().nullish(),
  featured: z.boolean().optional(),
  status: z.string().optional(),
  tags: z.array(z.string()).optional(),
})

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await parseBody(request, NewResource)
  if (!body.ok) {
    logger.warn('validation error', { status: body.response.status })
    return body.response
  }
  const data = body.data
  logger.info('POST entry', { title: data.title })

  const resource = await createResource({
    title: data.title,
    url: data.url,
    description: data.description ?? '',
    author_id: session.user.id,
    author: data.author ?? null,
    image: data.image ?? null,
    category: data.category,
    featured: data.featured ?? false,
    status: data.status ?? 'draft',
    tags: data.tags ?? [],
  })

  logger.info('resource created', {
    resourceId: resource.id,
    title: resource.title,
    category: resource.category,
  })
  return NextResponse.json(resource, { status: 201 })
}
