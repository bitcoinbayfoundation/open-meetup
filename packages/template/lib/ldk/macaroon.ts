import { createHash, createHmac } from 'node:crypto'

/**
 * LDK Server request binding (docs/request-binding.md at the pinned commit):
 * every request carries a copy of our reusable macaroon with one final
 * first-party caveat, `request = <unix-seconds> <RpcMethod> <body-sha256>`,
 * signed by chaining HMAC-SHA256 from the macaroon's signature. The node
 * refuses it for any other method or body, or more than 60 s from its clock.
 *
 * A v2 macaroon is a list of packets (field type varint, length varint, data).
 * The token ends with an end-of-caveats marker (0) and the signature packet
 * (type 6, 32 bytes); a caveat is an identifier packet (type 2) followed by
 * an end-of-section marker (0).
 */

const FIELD_IDENTIFIER = 2
const FIELD_SIGNATURE = 6

function varint(n: number): Buffer {
  const out: number[] = []
  do {
    let byte = n & 0x7f
    n >>>= 7
    if (n !== 0) byte |= 0x80
    out.push(byte)
  } while (n !== 0)
  return Buffer.from(out)
}

/** Splits a token into everything before the final end-of-caveats marker, and its signature. */
function split(token: Buffer): { body: Buffer; signature: Buffer } {
  // ... 0x00 (end of caveats) 0x06 0x20 <32-byte signature>
  const tail = 1 + 1 + 1 + 32
  if (token.length < tail + 1 || token[0] !== 2) throw new Error('not a v2 macaroon')
  const at = token.length - tail
  if (token[at] !== 0 || token[at + 1] !== FIELD_SIGNATURE || token[at + 2] !== 32)
    throw new Error('unexpected macaroon layout')
  return { body: token.subarray(0, at), signature: token.subarray(at + 3) }
}

/** Adds one first-party caveat and re-signs. */
export function addCaveat(token: Buffer, caveat: string): Buffer {
  const { body, signature } = split(token)
  const text = Buffer.from(caveat, 'ascii')
  const next = createHmac('sha256', signature).update(text).digest()
  return Buffer.concat([
    body,
    Buffer.from([FIELD_IDENTIFIER]),
    varint(text.length),
    text,
    Buffer.from([0]),
    Buffer.from([0, FIELD_SIGNATURE, 32]),
    next,
  ])
}

/** The gRPC body LDK hashes: uncompressed flag, 4-byte big-endian length, protobuf bytes. */
export function grpcFrame(message: Uint8Array): Buffer {
  const head = Buffer.alloc(5)
  head.writeUInt32BE(message.length, 1)
  return Buffer.concat([head, message])
}

/** The hex `macaroon` header for one request. */
export function bindToRequest(
  macaroonHex: string,
  method: string,
  frame: Buffer,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const proof = `request = ${nowSeconds} ${method} ${createHash('sha256').update(frame).digest('hex')}`
  return addCaveat(Buffer.from(macaroonHex, 'hex'), proof).toString('hex')
}
