'use client'

import { useEffect, useState } from 'react'
import { z } from 'zod'
import { readApiError, readJson } from '@/lib/json'

const nullableText = z
  .string()
  .nullish()
  .transform((v) => v ?? null)

const Contact = z.object({
  id: z.string(),
  email: z.string(),
  first_name: nullableText,
  last_name: nullableText,
  created_at: z.string(),
  unsubscribed: z.boolean(),
})
export type Contact = z.infer<typeof Contact>

const Segment = z.object({ id: z.string(), name: z.string() })
export type Segment = z.infer<typeof Segment>

const ContactsResponse = z.object({ contacts: z.array(Contact).nullish() })
const SegmentsResponse = z.object({ segments: z.array(Segment).nullish() })
const MembersResponse = z.object({
  members: z.array(z.object({ contact_id: z.string(), segment_id: z.string() })).nullish(),
})

/** contactId -> the segment ids it belongs to */
export type MemberMap = Record<string, string[]>

const JSON_HEADERS = { 'Content-Type': 'application/json' }

async function fetchContacts(): Promise<Contact[]> {
  const res = await fetch('/api/admin/contacts')
  if (!res.ok) throw new Error('Failed to load')
  return (await readJson(res, ContactsResponse)).contacts ?? []
}

async function fetchSegments(): Promise<Segment[] | null> {
  try {
    const res = await fetch('/api/admin/contacts/segments')
    if (!res.ok) return null
    return (await readJson(res, SegmentsResponse)).segments ?? []
  } catch {
    return null
  }
}

async function fetchMemberships(): Promise<MemberMap | null> {
  try {
    const res = await fetch('/api/admin/contacts/segments/members')
    if (!res.ok) return null
    const map: MemberMap = {}
    for (const m of (await readJson(res, MembersResponse)).members ?? []) {
      const list = map[m.contact_id] ?? []
      list.push(m.segment_id)
      map[m.contact_id] = list
    }
    return map
  } catch {
    return null
  }
}

/** Fetches the contacts into state; a failure becomes the error, and loading ends either way. */
function loadContacts(
  setContacts: (contacts: Contact[]) => void,
  setError: (message: string) => void,
  setLoading: (loading: boolean) => void,
): Promise<void> {
  return fetchContacts()
    .then(setContacts, () => setError('Failed to load contacts.'))
    .finally(() => setLoading(false))
}

/**
 * The contacts, and whether they are still loading. The first load applies in
 * a `.then`, with loading starting true, so the effect sets no state itself.
 */
export function useContacts() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    void loadContacts(setContacts, setError, setLoading)
  }, [])

  async function reload() {
    setLoading(true)
    await loadContacts(setContacts, setError, setLoading)
  }

  /** Removes one contact from the list; false when the reviewer backed out. */
  async function remove(id: string, email: string): Promise<boolean> {
    if (!confirm(`Remove "${email}" from the list?`)) return false
    await fetch(`/api/admin/contacts?id=${id}`, { method: 'DELETE' })
    setContacts((prev) => prev.filter((c) => c.id !== id))
    return true
  }

  async function removeMany(ids: Set<string>): Promise<void> {
    await Promise.all(
      Array.from(ids).map((id) => fetch(`/api/admin/contacts?id=${id}`, { method: 'DELETE' })),
    )
    setContacts((prev) => prev.filter((c) => !ids.has(c.id)))
  }

  async function rename(id: string, first: string, last: string): Promise<boolean> {
    try {
      const res = await fetch('/api/admin/contacts', {
        method: 'PUT',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          id,
          firstName: first === '' ? null : first,
          lastName: last === '' ? null : last,
        }),
      })
      if (!res.ok) throw new Error('Failed to update')
      setContacts((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                first_name: first === '' ? null : first,
                last_name: last === '' ? null : last,
              }
            : c,
        ),
      )
      return true
    } catch {
      setError('Failed to update contact.')
      return false
    }
  }

  /** Adds a contact, then reloads the list; false when it failed (the error is set). */
  async function add(email: string, first: string, last: string): Promise<boolean> {
    try {
      const res = await fetch('/api/admin/contacts', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          email,
          firstName: first === '' ? undefined : first,
          lastName: last === '' ? undefined : last,
        }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Failed to add'))
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add contact.')
      return false
    }
  }

  return {
    contacts,
    loading,
    error,
    dismissError: () => setError(''),
    reload,
    remove,
    removeMany,
    rename,
    add,
  }
}

/** The segments and who is in them. Each keeps what it showed when a fetch fails. */
export function useSegments() {
  const [segments, setSegments] = useState<Segment[]>([])
  const [memberMap, setMemberMap] = useState<MemberMap>({})

  useEffect(() => {
    void fetchSegments().then((s) => {
      if (s !== null) setSegments(s)
    })
    void fetchMemberships().then((m) => {
      if (m !== null) setMemberMap(m)
    })
  }, [])

  const loadSegments = () =>
    fetchSegments().then((s) => {
      if (s !== null) setSegments(s)
    })
  const loadMemberships = () =>
    fetchMemberships().then((m) => {
      if (m !== null) setMemberMap(m)
    })

  async function create(name: string) {
    await fetch('/api/admin/contacts/segments', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ name }),
    })
    await loadSegments()
  }

  async function remove(id: string, name: string): Promise<boolean> {
    if (!confirm(`Delete segment "${name}"?`)) return false
    await fetch(`/api/admin/contacts/segments?id=${id}`, { method: 'DELETE' })
    await Promise.all([loadSegments(), loadMemberships()])
    return true
  }

  async function changeMembers(method: 'POST' | 'DELETE', segmentId: string, ids: Set<string>) {
    await fetch('/api/admin/contacts/segments/members', {
      method,
      headers: JSON_HEADERS,
      body: JSON.stringify({ segmentId, contactIds: Array.from(ids) }),
    })
    await loadMemberships()
  }

  return {
    segments,
    memberMap,
    create,
    remove,
    addMembers: (segmentId: string, ids: Set<string>) => changeMembers('POST', segmentId, ids),
    removeMembers: (segmentId: string, ids: Set<string>) => changeMembers('DELETE', segmentId, ids),
  }
}

/** How many contacts are in each segment. */
export function memberCounts(segments: Segment[], memberMap: MemberMap): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const s of segments) counts[s.id] = 0
  for (const segmentIds of Object.values(memberMap)) {
    for (const sid of segmentIds) {
      if (sid in counts) counts[sid]++
    }
  }
  return counts
}

/** The contacts in `segmentId` (when set) whose email or name contains `search` (when set). */
export function filterContacts(
  contacts: Contact[],
  memberMap: MemberMap,
  segmentId: string | null,
  search: string,
): Contact[] {
  return contacts.filter((c) => {
    if (segmentId !== null && segmentId !== '') {
      const cSegments = memberMap[c.id] ?? []
      if (!cSegments.includes(segmentId)) return false
    }
    if (search === '') return true
    const q = search.toLowerCase()
    return (
      c.email.toLowerCase().includes(q) ||
      (c.first_name?.toLowerCase().includes(q) ?? false) ||
      (c.last_name?.toLowerCase().includes(q) ?? false)
    )
  })
}
