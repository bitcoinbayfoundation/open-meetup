/**
 * Thin fetch wrapper around the Square Connect v2 API.
 *
 * Why not the official SDK: bundle size + we only need a handful of endpoints,
 * and the SDK's typing is looser than a hand-rolled wrapper for our use.
 *
 * Square is optional. Production uses SQUARE_ACCESS_TOKEN and
 * SQUARE_WEBHOOK_SIGNATURE_KEY; preview deploys and local development use
 * the SANDBOX_ pair unless SQUARE_ENV says otherwise.
 */

import type { z } from 'zod'
import { hasText } from '../text'

const SQUARE_VERSION = '2025-01-23'

const isSandbox =
  process.env.SQUARE_ENV === 'sandbox' ||
  process.env.VERCEL_ENV === 'preview' ||
  (process.env.NODE_ENV !== 'production' && process.env.SQUARE_ENV !== 'production')

const baseUrl = isSandbox
  ? 'https://connect.squareupsandbox.com/v2'
  : 'https://connect.squareup.com/v2'

const accessToken =
  (isSandbox ? process.env.SANDBOX_SQUARE_ACCESS_TOKEN : process.env.SQUARE_ACCESS_TOKEN) ?? ''

/** The key Square signs this environment's webhooks with. */
export const webhookSignatureKey = isSandbox
  ? process.env.SANDBOX_SQUARE_WEBHOOK_SIGNATURE_KEY
  : process.env.SQUARE_WEBHOOK_SIGNATURE_KEY

export const isSquareConfigured = hasText(accessToken) && hasText(webhookSignatureKey)

export interface SquareRequestOptions {
  method?: 'GET' | 'POST'
  body?: object
  query?: Record<string, string | number | undefined>
}

/** Calls Square and parses the response through `schema`. */
export async function squareFetch<S extends z.ZodType>(
  path: string,
  schema: S,
  opts: SquareRequestOptions = {},
): Promise<z.output<S>> {
  const { method = 'GET', body, query } = opts
  const url = new URL(`${baseUrl}${path}`)
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined) url.searchParams.set(k, String(v))
    }
  }

  const res = await fetch(url.toString(), {
    method,
    headers: {
      'Square-Version': SQUARE_VERSION,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    // Square API is external; never cache
    cache: 'no-store',
  })

  const text = await res.text()
  const parsed: unknown = text !== '' ? JSON.parse(text) : {}

  if (!res.ok) {
    throw new Error(
      `Square ${method} ${path} failed: ${res.status} ${res.statusText} — ${text.slice(0, 500)}`,
    )
  }
  return schema.parse(parsed)
}
