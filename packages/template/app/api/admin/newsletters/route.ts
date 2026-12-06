import { requireAdminApi } from '@/lib/require-admin'
import { getAllNewsletters, createNewsletter } from '@/lib/newsletters'
import { parseBody } from '@/lib/request-body'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { NewsletterFields, newsletterTitle } from './schema'

const logger = log('api/admin/newsletters')

const NewNewsletter = z.object({
  title: newsletterTitle,
  body: z.string().nullish(),
  ...NewsletterFields.shape,
})

export async function GET() {
  const session = await requireAdminApi()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const newsletters = await getAllNewsletters()
  return NextResponse.json(newsletters)
}

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const parsed = await parseBody(request, NewNewsletter)
  if (!parsed.ok) return parsed.response
  const data = parsed.data
  logger.info('creating newsletter', { title: data.title })

  const newsletter = await createNewsletter({
    title: data.title,
    body: data.body ?? '',
    author_id: session.user.id,
    events: data.events ?? [],
    promo_text: data.promo_text ?? null,
    promo_button_label: data.promo_button_label ?? null,
    promo_button_url: data.promo_button_url ?? null,
    status: 'draft',
  })

  return NextResponse.json(newsletter, { status: 201 })
}
