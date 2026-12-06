import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { log } from '@/lib/logger'
import { getContacts } from '@/lib/zaprite'
import { hasText } from '@/lib/text'

const logger = log('api/admin/zaprite-contacts')

export async function GET(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    logger.warn('unauthorized GET attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  logger.info('GET entry')
  try {
    const url = new URL(request.url)
    const page = url.searchParams.get('page')

    const data = await getContacts({
      page: hasText(page) ? parseInt(page, 10) : undefined,
    })

    return NextResponse.json(data)
  } catch (err) {
    logger.error('failed to fetch zaprite contacts', { err })
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
