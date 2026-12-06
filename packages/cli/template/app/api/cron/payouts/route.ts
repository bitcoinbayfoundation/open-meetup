import { NextResponse } from 'next/server'
import { isCronRequest } from '@/lib/cron'
import { log } from '@/lib/logger'
import { isConfigured } from '@/lib/ldk'
import { audit, settlePending } from '@/lib/portal/payout'
import { isPortalEnabled } from '@/lib/portal/enabled'

const logger = log('api/cron/payouts')

export const maxDuration = 60

/**
 * Daily: settles every payment still in flight, then checks the node's side
 * of the books (lib/portal/payout.ts audit). Claim and review pages also
 * settle the payment in front of them, so this is the floor, not the only path.
 */
export async function GET(request: Request) {
  if (!isCronRequest(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isPortalEnabled) return NextResponse.json({ skipped: 'the portal is disabled' })
  if (!isConfigured()) return NextResponse.json({ skipped: 'LDK Server is not configured' })
  try {
    const settled = await settlePending()
    const report = await audit()
    return NextResponse.json({ settled, ...report })
  } catch (err) {
    logger.error('payout cron failed', { err })
    return NextResponse.json({ error: 'Payout cron failed' }, { status: 500 })
  }
}
