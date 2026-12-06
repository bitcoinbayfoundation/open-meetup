import { NextResponse } from 'next/server'
import { z } from 'zod'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Postgres throws on a malformed uuid, so check before querying. */
export function isUuid(id: string): boolean {
  return UUID.test(id)
}

export function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

export function notFound(what: string) {
  return NextResponse.json({ error: `${what} not found` }, { status: 404 })
}

export function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 })
}

/** A JSON object body whose fields the route checks one by one. */
export interface JsonObject {
  [key: string]: unknown
}

const JsonObjectSchema = z.record(z.string(), z.unknown())

/** Reads a JSON object body. Returns null when the body is missing or not an object. */
export async function readJsonObject(request: Request): Promise<JsonObject | null> {
  try {
    const body: unknown = await request.json()
    const parsed = JsonObjectSchema.safeParse(body)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
