import { requireAdminApi } from '@/lib/require-admin'
import { ALL_SUBSCRIBERS, resend, resendNotConfigured } from '@/lib/resend'
import { log } from '@/lib/logger'
import { NextResponse } from 'next/server'

const logger = log('api/admin/newsletters/segments')

export async function GET() {
  const session = await requireAdminApi()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!resend) return resendNotConfigured()

  const { data, error } = await resend.segments.list()

  if (error !== null) {
    logger.error('failed to list segments', { error: error.message })
    return NextResponse.json({ error: 'Failed to fetch segments' }, { status: 500 })
  }

  // Prepend a synthetic "All subscribers" option so admins can send to the
  // entire audience without having to create a segment that covers everyone.
  // sendBroadcast maps it to the audience instead of a segment.
  const segments = [{ id: ALL_SUBSCRIBERS, name: 'All subscribers' }, ...data.data]

  return NextResponse.json({ segments })
}
