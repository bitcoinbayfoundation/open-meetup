import { requireAdminApi } from '@/lib/require-admin'
import { getNewsletterById } from '@/lib/newsletters'
import { renderNewsletter } from '@/emails/newsletter'
import { NextResponse } from 'next/server'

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

  const html = await renderNewsletter(newsletter, new Date(newsletter.created_at))

  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
