import 'server-only'

import { lookup as dnsLookup } from 'node:dns'
import { BlockList, isIP, type LookupFunction } from 'node:net'
import type { ReadableStreamDefaultReader } from 'node:stream/web'
import { Agent, fetch as undiciFetch, WebSocket } from 'undici'

/**
 * The only way the server reaches a host a user chose: Lightning address
 * servers and their callbacks, NWC relays, DM relays. Rules, in one place:
 * - https / wss only, port 443, no credentials in the URL, no redirects;
 * - every address the name resolves to must be public. The check runs in the
 *   connection's own DNS lookup, so a name can't pass the check and then
 *   resolve somewhere private (DNS rebinding);
 * - 8 s and 64 KB per response.
 * On regtest (LIGHTNING_NETWORK=regtest) local hosts and plain http/ws are
 * allowed, because the test wallets and relays run on this machine.
 */

const TIMEOUT_MS = 8000
const MAX_BYTES = 64 * 1024

const local = () => process.env.LIGHTNING_NETWORK === 'regtest'

const blocked = new BlockList()
for (const [net, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(net, bits, 'ipv4')
}
for (const [net, bits] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001:db8::', 32],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  blocked.addSubnet(net, bits, 'ipv6')
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address)
  if (family === 4) return !blocked.check(address, 'ipv4')
  if (family !== 6) return false
  // ::ffff:a.b.c.d carries an IPv4 address; judge that one
  const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return !blocked.check(mapped[1], 'ipv4')
  return !blocked.check(address, 'ipv6')
}

class BlockedAddressError extends Error {
  constructor(host: string) {
    super(`${host} does not resolve to a public address`)
  }
}

/** DNS lookup for the connection itself: refuses the host if any address is private. */
const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 4)
    const list = addresses as { address: string; family: number }[]
    if (!local() && (list.length === 0 || !list.every((a) => isPublicAddress(a.address)))) {
      return callback(new BlockedAddressError(hostname), '', 4)
    }
    if (options.all) return callback(null, list)
    callback(null, list[0].address, list[0].family)
  })
}

const agent = new Agent({ connect: { lookup: guardedLookup, timeout: TIMEOUT_MS } })

/** Throws unless the URL is one this module may reach. Returns it parsed. */
function checkUrl(raw: string, schemes: ['https:', 'http:'] | ['wss:', 'ws:']): URL {
  const url = new URL(raw)
  const [secure, plain] = schemes
  const allowed = local() ? [secure, plain] : [secure]
  if (!allowed.some((scheme) => scheme === url.protocol))
    throw new Error(`${url.protocol} is not allowed`)
  if (url.username !== '' || url.password !== '')
    throw new Error('credentials in URLs are not allowed')
  if (!local() && url.port !== '' && url.port !== '443') throw new Error('only port 443 is allowed')
  if (
    !local() &&
    isIP(url.hostname.replace(/^\[|\]$/g, '')) !== 0 &&
    !isPublicAddress(url.hostname.replace(/^\[|\]$/g, ''))
  ) {
    throw new Error('private addresses are not allowed')
  }
  return url
}

export interface PublicResponse {
  status: number
  text: string
}

/** GET a user-chosen https URL. Throws on a refused URL, a redirect, a timeout, or a body over 64 KB. */
export async function publicFetch(raw: string): Promise<PublicResponse> {
  const url = checkUrl(raw, ['https:', 'http:'])
  const res = await undiciFetch(url, {
    dispatcher: agent,
    redirect: 'error',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const reader = res.body?.getReader()
  const chunks = reader ? await readCapped(reader, [], 0) : []
  return { status: res.status, text: Buffer.concat(chunks).toString('utf8') }
}

/** Reads a body to its end, one chunk after another; over 64 KB it cancels the rest and throws. */
async function readCapped(
  reader: ReadableStreamDefaultReader<unknown>,
  chunks: Uint8Array[],
  size: number,
): Promise<Uint8Array[]> {
  const result = await reader.read()
  if (result.done) return chunks
  const value: unknown = result.value
  if (!(value instanceof Uint8Array)) throw new TypeError('response body is not bytes')
  const total = size + value.byteLength
  if (total > MAX_BYTES) {
    await reader.cancel()
    throw new Error('response too large')
  }
  chunks.push(value)
  return readCapped(reader, chunks, total)
}

/** A WebSocket to a user-chosen relay, through the same address check. */
export function publicSocket(raw: string): WebSocket {
  const url = checkUrl(raw, ['wss:', 'ws:'])
  return new WebSocket(url, { dispatcher: agent })
}

export const OUTBOUND_TIMEOUT_MS = TIMEOUT_MS
export const OUTBOUND_MAX_BYTES = MAX_BYTES
