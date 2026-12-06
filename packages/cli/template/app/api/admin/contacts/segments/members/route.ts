import { requireAdminApi } from '@/lib/require-admin'
import { resend, resendNotConfigured } from '@/lib/resend'
import { parseBody } from '@/lib/request-body'
import { inSequence } from '@/lib/sequence'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const logger = log('api/admin/contacts/segments/members')

const REQUIRED = 'segmentId and contactIds required'

/** POST and DELETE body: the segment and the contacts to add to or remove from it. */
const Membership = z.object({
  segmentId: z.string({ error: REQUIRED }).min(1, REQUIRED),
  contactIds: z.array(z.string({ error: REQUIRED }), { error: REQUIRED }).min(1, REQUIRED),
})

interface MemberError {
  contactId: string
  error: string
}

export async function GET() {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  // A local, so the callbacks below see it narrowed
  const client = resend
  if (!client) return resendNotConfigured()

  const { data: segmentList, error: segErr } = await client.segments.list()
  if (segErr !== null) {
    logger.error('resend list segments error', { error: segErr.message })
    return NextResponse.json({ error: segErr.message }, { status: 500 })
  }

  // One segment at a time: Resend rate-limits requests.
  const perSegment = await inSequence(segmentList.data, async (segment) => {
    const { data, error } = await client.contacts.list({ segmentId: segment.id })
    if (error !== null) {
      logger.warn('resend list contacts in segment failed', {
        segmentId: segment.id,
        error: error.message,
      })
      return []
    }
    return data.data.map((contact) => ({ contact_id: contact.id, segment_id: segment.id }))
  })

  return NextResponse.json({ members: perSegment.flat() })
}

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  // A local, so the callbacks below see it narrowed
  const client = resend
  if (!client) return resendNotConfigured()

  const parsed = await parseBody(request, Membership)
  if (!parsed.ok) return parsed.response
  const { segmentId, contactIds } = parsed.data

  const results = await inSequence(contactIds, async (contactId): Promise<MemberError | null> => {
    const { error } = await client.contacts.segments.add({ contactId, segmentId })
    return error === null ? null : { contactId, error: error.message }
  })
  const errors = results.filter((e) => e !== null)

  if (errors.length > 0) {
    logger.warn('some segment adds failed', { segmentId, errors })
  }

  return NextResponse.json(
    { ok: errors.length === 0, errors },
    { status: errors.length === 0 ? 201 : 207 },
  )
}

export async function DELETE(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized DELETE attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  // A local, so the callbacks below see it narrowed
  const client = resend
  if (!client) return resendNotConfigured()

  const parsed = await parseBody(request, Membership)
  if (!parsed.ok) return parsed.response
  const { segmentId, contactIds } = parsed.data

  const results = await inSequence(contactIds, async (contactId): Promise<MemberError | null> => {
    const { error } = await client.contacts.segments.remove({ contactId, segmentId })
    return error === null ? null : { contactId, error: error.message }
  })
  const errors = results.filter((e) => e !== null)

  if (errors.length > 0) {
    logger.warn('some segment removes failed', { segmentId, errors })
  }

  return NextResponse.json({ ok: errors.length === 0, errors })
}
