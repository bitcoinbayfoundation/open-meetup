import { requireAdminApi } from '@/lib/require-admin'
import { AUDIENCE_ID, resend, resendNotConfigured, subscribeContact } from '@/lib/resend'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const logger = log('api/admin/contacts')

const NewContact = z.object({
  email: z.string({ error: 'Email is required' }).min(1, 'Email is required'),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
})

const ContactUpdate = z.object({
  id: z.string({ error: 'Contact ID required' }).min(1, 'Contact ID required'),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  unsubscribed: z.boolean().nullish(),
})

export async function GET() {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('GET entry')

  if (!resend || !hasText(AUDIENCE_ID)) return resendNotConfigured()

  const { data, error } = await resend.contacts.list({ audienceId: AUDIENCE_ID })

  if (error !== null) {
    logger.error('resend list error', { error: error.message })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  logger.info('contacts fetched', { count: data.data.length })
  return NextResponse.json({ contacts: data.data })
}

export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized POST attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('POST entry')

  if (!resend || !hasText(AUDIENCE_ID)) return resendNotConfigured()

  const parsed = await parseBody(request, NewContact)
  if (!parsed.ok) {
    logger.warn('validation error', { status: parsed.response.status })
    return parsed.response
  }
  const { email, firstName, lastName } = parsed.data

  const { data, error } = await subscribeContact({
    audienceId: AUDIENCE_ID,
    email,
    firstName: hasText(firstName) ? firstName : undefined,
    lastName: hasText(lastName) ? lastName : undefined,
  })

  if (error !== null) {
    logger.error('resend create error', { error: error.message })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  logger.info('contact created', { contactId: data.id })
  return NextResponse.json(data, { status: 201 })
}

export async function PUT(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized PUT attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('PUT entry')

  if (!resend || !hasText(AUDIENCE_ID)) return resendNotConfigured()

  const parsed = await parseBody(request, ContactUpdate)
  if (!parsed.ok) {
    logger.warn('validation error', { status: parsed.response.status })
    return parsed.response
  }
  const { id, firstName, lastName, unsubscribed } = parsed.data

  const { data, error } = await resend.contacts.update({
    audienceId: AUDIENCE_ID,
    id,
    firstName: firstName ?? undefined,
    lastName: lastName ?? undefined,
    unsubscribed: unsubscribed ?? undefined,
  })

  if (error !== null) {
    logger.error('resend update error', { id, error: error.message })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  logger.info('contact updated', { id })
  return NextResponse.json(data)
}

export async function DELETE(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized DELETE attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('DELETE entry')

  if (!resend || !hasText(AUDIENCE_ID)) return resendNotConfigured()

  const { searchParams } = new URL(request.url)
  const contactId = searchParams.get('id')

  if (!hasText(contactId)) {
    logger.warn('validation error: contact ID missing')
    return NextResponse.json({ error: 'Contact ID required' }, { status: 400 })
  }

  const { error } = await resend.contacts.remove({
    audienceId: AUDIENCE_ID,
    id: contactId,
  })

  if (error !== null) {
    logger.error('resend remove error', { contactId, error: error.message })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  logger.info('contact deleted', { contactId })
  return NextResponse.json({ ok: true })
}
