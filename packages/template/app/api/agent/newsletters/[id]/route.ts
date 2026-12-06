import { requireApiKey } from '@/lib/require-api-key'
import { getNewsletterById, updateNewsletter } from '@/lib/newsletters'
import { parseBody } from '@/lib/request-body'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { NewsletterPatch } from '@/app/api/admin/newsletters/schema'

const logger = log('api/agent/newsletters/[id]')

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await params
  logger.info('GET entry', { id })

  const newsletter = await getNewsletterById(id)
  if (!newsletter) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return NextResponse.json(newsletter)
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const { id } = await params
  const parsed = await parseBody(request, NewsletterPatch)
  if (!parsed.ok) return parsed.response
  const data = parsed.data
  logger.info('PATCH entry', { id })

  // A null title, body or events keeps the current value.
  const newsletter = await updateNewsletter(id, {
    title: data.title ?? undefined,
    body: data.body ?? undefined,
    events: data.events ?? undefined,
    promo_text: data.promo_text,
    promo_button_label: data.promo_button_label,
    promo_button_url: data.promo_button_url,
  })

  if (!newsletter) {
    return NextResponse.json({ error: 'Not found or already sent' }, { status: 404 })
  }

  logger.info('newsletter updated', { id })
  return NextResponse.json(newsletter)
}
