import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { pool } from '@/lib/db'
import { log } from '@/lib/logger'
import { hasText } from '@/lib/text'

const logger = log('r/[campaign]')

// Rotates daily so IPs are still de-duplicable inside a day
// (e.g. count unique clickers per newsletter) without keeping raw IPs.
function ipHash(ip: string | null): string | null {
  if (!hasText(ip)) return null
  const dailySalt = new Date().toISOString().slice(0, 10)
  return createHash('sha256').update(`${ip}|${dailySalt}`).digest('hex').slice(0, 32)
}

function pickIp(req: NextRequest): string | null {
  const xff = req.headers.get('x-forwarded-for')
  if (hasText(xff)) return xff.split(',')[0].trim()
  return req.headers.get('x-real-ip')
}

// Only allow redirects to http(s) URLs — blocks javascript:, data:, mailto:, etc.
function safeDestination(raw: string | null): string | null {
  if (!hasText(raw)) return null
  try {
    const u = new URL(raw)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    return u.toString()
  } catch {
    return null
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ campaign: string }> },
) {
  const { campaign } = await params
  const to = safeDestination(request.nextUrl.searchParams.get('to'))

  if (to === null) {
    logger.warn("bad or missing 'to' param", { campaign })
    return NextResponse.json({ error: "Missing or invalid 'to' parameter" }, { status: 400 })
  }

  // Cap campaign length so we don't get garbage from crawlers.
  const campaignClean = campaign.slice(0, 128)

  // Fire-and-forget insert; never block the redirect on a DB hiccup.
  pool
    .query(
      `INSERT INTO link_clicks (campaign, destination, ip_hash, user_agent, referer)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        campaignClean,
        to,
        ipHash(pickIp(request)),
        request.headers.get('user-agent')?.slice(0, 500) ?? null,
        request.headers.get('referer')?.slice(0, 500) ?? null,
      ],
    )
    .catch((err: unknown) => {
      logger.error('link_clicks insert failed', { err, campaign: campaignClean })
    })

  logger.info('redirect', { campaign: campaignClean, to })
  return NextResponse.redirect(to, 302)
}
