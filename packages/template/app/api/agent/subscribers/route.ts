import { requireApiKey } from '@/lib/require-api-key'
import { AUDIENCE_ID, resendNotConfigured, subscribeContact } from '@/lib/resend'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const logger = log('api/agent/subscribers')

const NewSubscriber = z.object({
  email: z.string({ error: 'Email is required' }).min(1, 'Email is required'),
  name: z.string({ error: 'Name must be text' }).optional(),
})

export async function POST(request: Request) {
  const auth = await requireApiKey(request)
  if (!auth.ok) return auth.response

  const parsed = await parseBody(request, NewSubscriber)
  logger.info('POST entry', { userId: auth.userId })
  if (!parsed.ok) {
    logger.warn('validation error', { status: parsed.response.status })
    return parsed.response
  }
  const data = parsed.data

  if (!hasText(AUDIENCE_ID)) return resendNotConfigured()

  const words = (data.name ?? '').trim().split(' ')
  const first = words[0]
  const rest = words.slice(1).join(' ')

  const result = await subscribeContact({
    audienceId: AUDIENCE_ID,
    email: data.email,
    firstName: hasText(first) ? first : undefined,
    lastName: rest === '' ? undefined : rest,
  })

  if (result.error !== null) {
    logger.error('newsletter provider rejected subscription', { error: result.error.message })
    return NextResponse.json(
      { error: 'Could not subscribe right now. Please try again.' },
      { status: 502 },
    )
  }

  logger.info('subscriber added successfully')
  return NextResponse.json({ success: true }, { status: 201 })
}
