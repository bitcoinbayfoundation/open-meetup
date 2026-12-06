import { requireAdminApi } from '@/lib/require-admin'
import { resend, resendNotConfigured } from '@/lib/resend'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const logger = log('api/admin/contacts/segments')

const NewSegment = z.object({
  name: z.string({ error: 'Name is required' }).trim().min(1, 'Name is required'),
})

export async function GET() {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!resend) return resendNotConfigured()

  const { data, error } = await resend.segments.list()
  if (error !== null) {
    logger.error('resend list error', { error: error.message })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ segments: data.data })
}

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!resend) return resendNotConfigured()

  const parsed = await parseBody(request, NewSegment)
  if (!parsed.ok) return parsed.response

  const { data, error } = await resend.segments.create({ name: parsed.data.name })
  if (error !== null) {
    logger.error('resend create error', { error: error.message })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  logger.info('segment created', { segmentId: data.id, name: data.name })
  return NextResponse.json(data, { status: 201 })
}

export async function DELETE(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized DELETE attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!resend) return resendNotConfigured()

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!hasText(id)) {
    return NextResponse.json({ error: 'Segment ID required' }, { status: 400 })
  }

  const { error } = await resend.segments.remove(id)
  if (error !== null) {
    logger.error('resend remove error', { id, error: error.message })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  logger.info('segment deleted', { id })
  return NextResponse.json({ ok: true })
}
