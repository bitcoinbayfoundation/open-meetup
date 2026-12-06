import { requireAdminApi } from '@/lib/require-admin'
import { getNewsletterById, updateNewsletter, deleteNewsletter } from '@/lib/newsletters'
import { parseBody } from '@/lib/request-body'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { NewsletterPatch } from '../schema'

const logger = log('api/admin/newsletters/[id]')

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminApi()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const newsletter = await getNewsletterById(id)
  if (!newsletter) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return NextResponse.json(newsletter)
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminApi()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const parsed = await parseBody(request, NewsletterPatch)
  if (!parsed.ok) return parsed.response
  const data = parsed.data
  logger.info('updating newsletter', { id })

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

  return NextResponse.json(newsletter)
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminApi()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  logger.info('deleting newsletter', { id })

  const deleted = await deleteNewsletter(id)
  if (!deleted) {
    return NextResponse.json({ error: 'Not found or already sent' }, { status: 404 })
  }

  return NextResponse.json({ ok: true })
}
