import { NextResponse } from 'next/server'
import { z } from 'zod'
import { readJson } from '@/lib/json'
import { log } from '@/lib/logger'
import { requireAdminApi } from '@/lib/require-admin'
import { parseBody } from '@/lib/request-body'
import { hasText } from '@/lib/text'

const logger = log('api/admin/meetup/auth')

const ExchangeRequest = z.object({
  code: z
    .string({ error: 'Authorization code is required.' })
    .min(1, 'Authorization code is required.'),
  redirectUri: z.string({ error: 'redirectUri is required.' }),
})

/** What Meetup's token endpoint answers, success or refusal. */
const TokenResponse = z.object({
  access_token: z.string().optional(),
  refresh_token: z.string().optional(),
  token_type: z.string().optional(),
  expires_in: z.number().optional(),
  error: z.string().optional(),
  error_description: z.string().optional(),
})

/**
 * Exchanges the code from Meetup's OAuth consent screen for tokens. The
 * admin copies the refresh token into MEETUP_OAUTH_REFRESH_TOKEN.
 */
export async function POST(request: Request) {
  const session = await requireAdminApi()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const clientId = process.env.MEETUP_CLIENT_ID
  const clientSecret = process.env.MEETUP_CLIENT_SECRET
  if (!hasText(clientId) || !hasText(clientSecret)) {
    return NextResponse.json(
      {
        error:
          'MEETUP_CLIENT_ID and MEETUP_CLIENT_SECRET must be set in your environment variables before exchanging tokens.',
      },
      { status: 400 },
    )
  }

  const parsed = await parseBody(request, ExchangeRequest)
  if (!parsed.ok) return parsed.response
  const { code, redirectUri } = parsed.data

  try {
    const res = await fetch('https://secure.meetup.com/oauth2/access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code,
      }),
    })

    const data = await readJson(res, TokenResponse)

    if (!res.ok || hasText(data.error)) {
      logger.warn('token exchange refused', { status: res.status, error: data.error })
      return NextResponse.json(
        { error: data.error_description ?? data.error ?? 'Failed to exchange code for tokens.' },
        { status: 400 },
      )
    }

    return NextResponse.json({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      token_type: data.token_type,
      expires_in: data.expires_in,
    })
  } catch (err) {
    logger.error('token exchange failed', { err })
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: `Token exchange failed: ${message}` }, { status: 500 })
  }
}
