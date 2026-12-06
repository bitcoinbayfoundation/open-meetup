import 'server-only'

import { verifyEvent, type Event } from 'nostr-tools/pure'
import { matchFilter, type Filter } from 'nostr-tools/filter'
import { z } from 'zod'
import { OUTBOUND_MAX_BYTES, publicSocket } from './outbound'

/**
 * Relay calls over lib/outbound.ts. Each opens its own socket and always
 * closes it. Nothing here retries. A relay is not trusted: an event it hands
 * back counts only if its signature checks out and it matches what we asked for.
 */

/** NIP-01's event fields: what the signature covers. */
const NostrEvent = z.object({
  id: z.string(),
  pubkey: z.string(),
  created_at: z.number(),
  kind: z.number(),
  tags: z.array(z.array(z.string())),
  content: z.string(),
  sig: z.string(),
})

/** The relay's event when it is well formed, signed, and matches `filter`; else null. */
function genuine(e: unknown, filter: Filter): Event | null {
  const parsed = NostrEvent.safeParse(e)
  if (!parsed.success) return null
  try {
    return verifyEvent(parsed.data) && matchFilter(filter, parsed.data) ? parsed.data : null
  } catch {
    return null
  }
}

function withSocket<T>(
  url: string,
  timeoutMs: number,
  onOpen: (send: (msg: unknown[]) => void) => void,
  onMessage: (msg: unknown[], done: (value: T) => void) => void,
  fallback: T,
): Promise<T> {
  return new Promise((resolve) => {
    let ws: ReturnType<typeof publicSocket> | undefined
    let settled = false
    const done = (value: T) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        ws?.close()
      } catch {
        // already closing: nothing left to release
      }
      resolve(value)
    }
    const timer = setTimeout(() => done(fallback), timeoutMs)
    try {
      ws = publicSocket(url)
    } catch {
      return done(fallback)
    }
    const socket = ws
    socket.addEventListener('open', () => onOpen((msg) => socket.send(JSON.stringify(msg))))
    socket.addEventListener('message', (e) => {
      const data = typeof e.data === 'string' ? e.data : ''
      if (data.length > OUTBOUND_MAX_BYTES) return done(fallback)
      try {
        const msg: unknown = JSON.parse(data)
        if (Array.isArray(msg)) onMessage(msg, done)
      } catch {
        // not JSON: a relay's noise, skipped like any message we don't expect
      }
    })
    socket.addEventListener('error', () => done(fallback))
    socket.addEventListener('close', () => done(fallback))
  })
}

/** Events matching `filter`, up to the relay's EOSE. Empty on any failure. */
export function queryRelay(url: string, filter: Filter, timeoutMs = 3000): Promise<Event[]> {
  const events: Event[] = []
  const sub = Math.random().toString(36).slice(2, 10)
  return withSocket<Event[]>(
    url,
    timeoutMs,
    (send) => send(['REQ', sub, filter]),
    (msg, done) => {
      if (msg[0] === 'EVENT' && msg[1] === sub && events.length < 50) {
        const event = genuine(msg[2], filter)
        if (event) events.push(event)
      }
      if (msg[0] === 'EOSE' && msg[1] === sub) done(events)
    },
    events,
  )
}

/**
 * Publishes `event` and waits for the first event matching `reply`, on one
 * socket: the subscription opens first, so a fast answer isn't missed. Used
 * for NWC requests. Null on timeout or any failure.
 */
export function relayRequest(
  url: string,
  event: Event,
  reply: Filter,
  timeoutMs = 8000,
): Promise<Event | null> {
  const sub = Math.random().toString(36).slice(2, 10)
  return withSocket<Event | null>(
    url,
    timeoutMs,
    (send) => {
      send(['REQ', sub, reply])
      send(['EVENT', event])
    },
    (msg, done) => {
      if (msg[0] === 'EVENT' && msg[1] === sub) {
        const answer = genuine(msg[2], reply)
        if (answer) done(answer)
      }
      if (msg[0] === 'OK' && msg[1] === event.id && msg[2] !== true) done(null)
    },
    null,
  )
}

/** True when the relay answers OK for this event. */
export function publishToRelay(url: string, event: Event, timeoutMs = 5000): Promise<boolean> {
  return withSocket<boolean>(
    url,
    timeoutMs,
    (send) => send(['EVENT', event]),
    (msg, done) => {
      if (msg[0] === 'OK' && msg[1] === event.id) done(msg[2] === true)
    },
    false,
  )
}
