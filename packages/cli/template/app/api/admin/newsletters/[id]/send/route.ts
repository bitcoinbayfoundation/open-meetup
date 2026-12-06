import { requireAdminApi } from '@/lib/require-admin'
import { getNewsletterById, markNewsletterSent } from '@/lib/newsletters'
import { resend, resendNotConfigured, sendBroadcast } from '@/lib/resend'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { renderNewsletter } from '@/emails/newsletter'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const logger = log('api/admin/newsletters/send')

const SendRequest = z.object({
  segmentId: z.string({ error: 'Segment is required' }).min(1, 'Segment is required'),
})

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminApi()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!resend) return resendNotConfigured()

  const { id } = await params
  const parsed = await parseBody(request, SendRequest)
  if (!parsed.ok) return parsed.response
  const { segmentId } = parsed.data

  const newsletter = await getNewsletterById(id)
  if (!newsletter) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  if (newsletter.status === 'sent') {
    return NextResponse.json({ error: 'Newsletter already sent' }, { status: 400 })
  }

  logger.info('sending newsletter', {
    id,
    title: newsletter.title,
    segmentId,
  })

  const html = await renderNewsletter(newsletter, new Date())

  const sent = await sendBroadcast({
    name: newsletter.title,
    subject: newsletter.title,
    html,
    segmentId,
  })

  if (!sent.ok) {
    logger.error('broadcast send failed', { error: sent.error })
    return NextResponse.json(
      { error: hasText(sent.error) ? sent.error : 'Failed to send broadcast' },
      { status: 500 },
    )
  }

  // Mark as sent
  await markNewsletterSent(id)

  logger.info('newsletter sent via broadcast', {
    id,
    broadcastId: sent.id,
    segmentId,
  })

  return NextResponse.json({ broadcastId: sent.id })
}
