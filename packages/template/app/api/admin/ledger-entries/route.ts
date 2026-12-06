import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/require-admin'
import { badRequest, readJsonObject, unauthorized, type JsonObject } from '@/lib/bounty-api'
import { revalidateBountyPages } from '@/lib/portal/bounties'
import { isTrackId, TRACK_IDS, type TrackId } from '@/lib/portal/config'
import { createLedgerEntry, type LedgerEntryInput } from '@/lib/portal/ledger'
import { requirePortal } from '@/lib/portal/enabled'

/** A field's value, or the message refusing it. */
type Field<T> = { ok: true; value: T } | { ok: false; error: string }

/** A trimmed text field: required, at most `max` characters. */
function requiredText(value: unknown, max: number, error: string): Field<string> {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text === '' || text.length > max) return { ok: false, error }
  return { ok: true, value: text }
}

/** Absent, null and '' mean "not set". */
function isUnset(value: unknown): boolean {
  return value === undefined || value === null || value === ''
}

function parseTrack(value: unknown): Field<TrackId | null> {
  if (isUnset(value)) return { ok: true, value: null }
  if (!isTrackId(value))
    return { ok: false, error: `track must be one of: ${TRACK_IDS.join(', ')}` }
  return { ok: true, value }
}

function parseSats(value: unknown): Field<number | null> {
  if (isUnset(value)) return { ok: true, value: null }
  const n = Number(value)
  if (!Number.isInteger(n) || n < 0)
    return { ok: false, error: 'sats must be a whole number of 0 or more' }
  return { ok: true, value: n }
}

function parseKind(value: unknown): Field<LedgerEntryInput['kind']> {
  if (value === 'treasure') return { ok: true, value: 'treasure' }
  if (value === 'time' || value === undefined) return { ok: true, value: 'time' }
  return { ok: false, error: 'kind must be time or treasure' }
}

function parseEntryDate(value: unknown): Field<string> {
  const date = typeof value === 'string' ? value.trim() : ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    return { ok: false, error: 'entry_date must be a date like 2026-11-18' }
  }
  return { ok: true, value: date }
}

/** The entry the body describes, or the first message refusing it (fields checked in this order). */
function parseEntry(body: JsonObject): Field<LedgerEntryInput> {
  const entryDate = parseEntryDate(body.entry_date)
  if (!entryDate.ok) return entryDate
  const contributor = requiredText(
    body.contributor,
    80,
    'contributor is required (80 characters or fewer)',
  )
  if (!contributor.ok) return contributor
  const description = requiredText(
    body.description,
    300,
    'description is required (300 characters or fewer)',
  )
  if (!description.ok) return description
  const track = parseTrack(body.track)
  if (!track.ok) return track
  const sats = parseSats(body.sats)
  if (!sats.ok) return sats
  const kind = parseKind(body.kind)
  if (!kind.ok) return kind
  return {
    ok: true,
    value: {
      entry_date: entryDate.value,
      contributor: contributor.value,
      description: description.value,
      track: track.value,
      sats: sats.value,
      kind: kind.value,
    },
  }
}

/** Body: { entry_date, contributor, description, track?, sats?, kind }. */
export async function POST(request: Request) {
  requirePortal()
  const session = await requireAdminApi()
  if (!session) return unauthorized()

  const body = await readJsonObject(request)
  if (!body) return badRequest('Send a JSON object.')

  const entry = parseEntry(body)
  if (!entry.ok) return badRequest(entry.error)

  const created = await createLedgerEntry(entry.value, session.user.id)
  revalidateBountyPages()
  return NextResponse.json(created, { status: 201 })
}
