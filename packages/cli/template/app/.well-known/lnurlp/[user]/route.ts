import { NextResponse } from 'next/server'
import {
  COMMENT_MAX_LENGTH,
  MAX_SENDABLE_MSAT,
  MIN_SENDABLE_MSAT,
  lightningAddress,
} from '@/lib/lightning-address'

/**
 * LUD-16 Lightning Address endpoint. A wallet resolving <user>@<domain>
 * GETs /.well-known/lnurlp/<user> and gets a pay request (LUD-06) pointing
 * at our callback, which asks LND for the invoice.
 */
export async function GET(request: Request, ctx: RouteContext<'/.well-known/lnurlp/[user]'>) {
  const { user } = await ctx.params
  if (lightningAddress?.user !== user) {
    return NextResponse.json({ status: 'ERROR', reason: 'Unknown user' }, { status: 404 })
  }
  const { metadata, zapPubkey } = lightningAddress

  return NextResponse.json(
    {
      tag: 'payRequest',
      callback: new URL('/api/lnurl/callback', request.url).toString(),
      minSendable: MIN_SENDABLE_MSAT,
      maxSendable: MAX_SENDABLE_MSAT,
      metadata,
      commentAllowed: COMMENT_MAX_LENGTH,
      ...(zapPubkey === undefined ? {} : { allowsNostr: true, nostrPubkey: zapPubkey }),
    },
    {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=300',
      },
    },
  )
}
