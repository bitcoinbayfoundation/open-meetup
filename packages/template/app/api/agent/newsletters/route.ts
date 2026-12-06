import { requireApiKey } from '@/lib/require-api-key'
import { createNewsletter, getAllNewsletters } from '@/lib/newsletters'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { NewsletterFields, newsletterTitle } from '@/app/api/admin/newsletters/schema'

const logger = log('api/agent/newsletters')

/** POST body: `title` then `body` are checked first. */
const NewNewsletter = z.object({
  title: newsletterTitle,
  body: z.string({ error: 'Body is required' }).min(1, 'Body is required'),
  ...NewsletterFields.shape,
})

export async function GET(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  logger.info('GET entry', { userId: auth.userId })

  const url = new URL(request.url)
  const status = url.searchParams.get('status')
  const limit = url.searchParams.get('limit')

  let newsletters = await getAllNewsletters()

  if (hasText(status)) newsletters = newsletters.filter((n) => n.status === status)
  if (hasText(limit)) newsletters = newsletters.slice(0, parseInt(limit, 10))

  logger.info('newsletters fetched', { count: newsletters.length })
  return NextResponse.json(newsletters)
}

export async function POST(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const parsed = await parseBody(request, NewNewsletter)
  if (!parsed.ok) {
    logger.warn('validation error', { status: parsed.response.status, userId: auth.userId })
    return parsed.response
  }
  const data = parsed.data
  logger.info('POST entry', { title: data.title, userId: auth.userId })

  const newsletter = await createNewsletter({
    title: data.title,
    body: data.body,
    author_id: auth.attributedUserId ?? auth.userId,
    events: data.events ?? [],
    promo_text: data.promo_text ?? null,
    promo_button_label: data.promo_button_label ?? null,
    promo_button_url: data.promo_button_url ?? null,
    status: 'draft',
  })

  logger.info('newsletter created', {
    id: newsletter.id,
    title: newsletter.title,
  })
  return NextResponse.json(newsletter, { status: 201 })
}
