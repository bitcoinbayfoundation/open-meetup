import 'server-only'

import { NextResponse } from 'next/server'
import type { z } from 'zod'

type Parsed<T> = { ok: true; data: T } | { ok: false; response: NextResponse }

/**
 * A route reads its JSON body here: parsed through `schema`, or refused with
 * a 400 that carries the first issue's message. Give each field the message
 * the route has always sent, e.g. `z.string({ error: 'Title is required' })`.
 */
export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<Parsed<z.output<S>>> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return { ok: false, response: NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  }
  const result = schema.safeParse(body)
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? 'Invalid request'
    return { ok: false, response: NextResponse.json({ error: message }, { status: 400 }) }
  }
  return { ok: true, data: result.data }
}
