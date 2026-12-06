import { NextResponse } from 'next/server'
import { isCronRequest } from '@/lib/cron'
import { log } from '@/lib/logger'
import { sweepUnusedProofFiles } from '@/lib/portal/proof-sweep'
import { isProofStorageConfigured } from '@/lib/portal/proof'
import { isPortalEnabled } from '@/lib/portal/enabled'

const logger = log('api/cron/proof-sweep')

export const maxDuration = 60

/** Daily: deletes uploaded proof files that no claim uses. */
export async function GET(request: Request) {
  if (!isCronRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!isPortalEnabled) return NextResponse.json({ skipped: 'the portal is disabled' })
  if (!isProofStorageConfigured)
    return NextResponse.json({ skipped: 'BLOB_READ_WRITE_TOKEN is not set' })
  try {
    return NextResponse.json(await sweepUnusedProofFiles())
  } catch (err) {
    logger.error('proof sweep failed', { err })
    return NextResponse.json({ error: 'Sweep failed' }, { status: 500 })
  }
}
