import 'server-only'

import { connect, constants, type ClientHttp2Session, type IncomingHttpHeaders } from 'node:http2'
import {
  create,
  fromBinary,
  toBinary,
  type DescMessage,
  type MessageShape,
} from '@bufbuild/protobuf'
import * as api from './gen/api_pb'
import * as types from './gen/types_pb'
import { hasText } from '../text'
import { bindToRequest, grpcFrame } from './macaroon'

/**
 * The only code that talks to LDK Server: gRPC over HTTP/2 with TLS, every
 * request bound to its method and body.
 *
 * Env:
 * - LDK_SERVER_URL (https://host:port).
 * - LDK_SERVER_MACAROON (hex; payments:send, payments:read, utilities:read,
 *   optionally a time-before, nothing else).
 * - LDK_SERVER_CA (PEM, optional): the only certificate trusted for the
 *   server. Set it to the node's own tls.crt when connecting to the node
 *   directly. Leave it unset behind a proxy with a public certificate, which
 *   is then checked against the public roots and the URL's host name.
 * - LDK_SERVER_CLIENT_CERT and LDK_SERVER_CLIENT_KEY (PEM, optional, both or
 *   neither): the client certificate a proxy in front of the node requires
 *   before it forwards anything.
 *
 * Sends go out once. A send whose outcome we can't read is "unknown", never
 * "refused": the payment may be in flight, and only the node's own record
 * (find) can settle it.
 */

const CALL_TIMEOUT_MS = 20_000

/** gRPC codes that mean the node refused the request before sending anything. */
const REFUSED = new Set([
  3 /* INVALID_ARGUMENT */, 7 /* PERMISSION_DENIED */, 16 /* UNAUTHENTICATED */,
])

/** LDK Server didn't answer, or answered with an error. `code` is the gRPC code, or null when none came back. */
export class NodeError extends Error {
  constructor(
    readonly code: number | null,
    message: string,
  ) {
    super(message)
  }
}

/** The node read the request and found it malformed: an invoice or offer it can't decode. */
export const isInvalidArgument = (err: unknown) => err instanceof NodeError && err.code === 3

/** A PEM from the environment, where newlines may arrive escaped. */
function pem(name: string): string | undefined {
  const value = process.env[name]?.trim().replace(/\\n/g, '\n')
  return value === '' ? undefined : value
}

function config() {
  const url = process.env.LDK_SERVER_URL
  const macaroon = process.env.LDK_SERVER_MACAROON?.trim()
  // NodeError, so every caller treats a server that isn't set up like one that isn't answering
  if (!hasText(url) || !hasText(macaroon))
    throw new NodeError(null, 'LDK_SERVER_URL and LDK_SERVER_MACAROON are required for payouts')
  const [cert, key] = [pem('LDK_SERVER_CLIENT_CERT'), pem('LDK_SERVER_CLIENT_KEY')]
  if (Boolean(cert) !== Boolean(key))
    throw new NodeError(null, 'LDK_SERVER_CLIENT_CERT and LDK_SERVER_CLIENT_KEY go together')
  // Node's TLS checks the chain against `ca` (or the public roots) and the host name.
  return { url, macaroon, tls: { ca: pem('LDK_SERVER_CA'), cert, key } }
}

export function isConfigured(): boolean {
  return hasText(process.env.LDK_SERVER_URL) && hasText(process.env.LDK_SERVER_MACAROON)
}

/** One unary call. Throws NodeError with the gRPC code, or null when the outcome is unreadable. */
async function call<I extends DescMessage, O extends DescMessage>(
  method: string,
  input: I,
  output: O,
  request: MessageShape<I>,
): Promise<MessageShape<O>> {
  const { url, macaroon, tls } = config()
  const frame = grpcFrame(toBinary(input, request))
  const session: ClientHttp2Session = connect(url, tls)
  try {
    return await new Promise<MessageShape<O>>((resolve, reject) => {
      const timer = setTimeout(() => {
        req.close(constants.NGHTTP2_CANCEL)
        reject(new NodeError(null, `${method} timed out`))
      }, CALL_TIMEOUT_MS)
      session.on('error', (err: Error) => {
        clearTimeout(timer)
        reject(new NodeError(null, `${method}: ${err.message}`))
      })
      const req = session.request({
        ':method': 'POST',
        ':path': `/api.LightningNode/${method}`,
        'content-type': 'application/grpc+proto',
        te: 'trailers',
        macaroon: bindToRequest(macaroon, method, frame),
      })
      const chunks: Buffer[] = []
      let status: number | null = null
      let message = ''
      const readStatus = (h: IncomingHttpHeaders) => {
        if (h['grpc-status'] !== undefined) {
          status = Number(h['grpc-status'])
          message = decodeURIComponent(String(h['grpc-message'] ?? ''))
        }
      }
      req.on('response', readStatus)
      req.on('trailers', readStatus)
      req.on('data', (c: Buffer) => chunks.push(c))
      req.on('error', (err: Error) => {
        clearTimeout(timer)
        reject(new NodeError(null, `${method}: ${err.message}`))
      })
      req.on('end', () => {
        clearTimeout(timer)
        if (status === null) return reject(new NodeError(null, `${method}: no gRPC status`))
        if (status !== 0)
          return reject(new NodeError(status, message !== '' ? message : `${method} failed`))
        const body = Buffer.concat(chunks)
        if (body.length < 5 || body[0] !== 0)
          return reject(new NodeError(null, `${method}: unreadable response`))
        resolve(fromBinary(output, body.subarray(5, 5 + body.readUInt32BE(1))))
      })
      req.end(frame)
    })
  } finally {
    session.close()
  }
}

/* ── What the rest of the site sees ── */

export type Target =
  | { rail: 'bolt11'; invoice: string; hash: string }
  | { rail: 'bolt12'; offer: string }

export type Sent =
  | { outcome: 'accepted'; paymentId: string }
  | { outcome: 'refused'; code: number; message: string }
  | { outcome: 'unknown'; code: number | null; message: string }

export interface Payment {
  id: string
  status: 'pending' | 'succeeded' | 'failed'
  outbound: boolean
  rail: 'bolt11' | 'bolt12' | 'other'
  hash: string | null
  preimage: string | null
  payerNote: string | null
  amountMsat: bigint | null
  feeMsat: bigint | null
  /** seconds */
  updatedAt: number
}

const STATUS = {
  [types.PaymentStatus.PENDING]: 'pending',
  [types.PaymentStatus.SUCCEEDED]: 'succeeded',
  [types.PaymentStatus.FAILED]: 'failed',
} as const

/** What a payment's kind says about its rail: the hash, preimage and payer note it carries. */
function railOf(
  k: types.PaymentKind['kind'] | undefined,
): Pick<Payment, 'rail' | 'hash' | 'preimage' | 'payerNote'> {
  if (k?.case === 'bolt11') {
    return {
      rail: 'bolt11',
      hash: k.value.hash,
      preimage: k.value.preimage ?? null,
      payerNote: null,
    }
  }
  if (k?.case === 'bolt12Offer') {
    return {
      rail: 'bolt12',
      hash: k.value.hash ?? null,
      preimage: k.value.preimage ?? null,
      payerNote: k.value.payerNote ?? null,
    }
  }
  return { rail: 'other', hash: null, preimage: null, payerNote: null }
}

function toPayment(p: types.Payment): Payment {
  return {
    id: p.paymentId,
    status: STATUS[p.status],
    outbound: p.direction === types.PaymentDirection.OUTBOUND,
    ...railOf(p.kind?.kind),
    amountMsat: p.amountMsat ?? null,
    feeMsat: p.feePaidMsat ?? null,
    updatedAt: Number(p.latestUpdateTimestamp),
  }
}

/**
 * Pays a target once. BOLT11 invoices carry their own amount; the caller has
 * already checked it equals `sats`. BOLT12 offers get `sats` and the attempt's
 * random reference as the payer note, so the payment can be found later.
 */
export async function send(target: Target, sats: number, ref: string): Promise<Sent> {
  try {
    const res =
      target.rail === 'bolt11'
        ? await call(
            'Bolt11Send',
            api.Bolt11SendRequestSchema,
            api.Bolt11SendResponseSchema,
            create(api.Bolt11SendRequestSchema, { invoice: target.invoice }),
          )
        : await call(
            'Bolt12Send',
            api.Bolt12SendRequestSchema,
            api.Bolt12SendResponseSchema,
            create(api.Bolt12SendRequestSchema, {
              offer: target.offer,
              amountMsat: BigInt(sats) * BigInt(1000),
              payerNote: ref,
            }),
          )
    return { outcome: 'accepted', paymentId: res.paymentId }
  } catch (err) {
    const e = err instanceof NodeError ? err : new NodeError(null, String(err))
    return e.code !== null && REFUSED.has(e.code)
      ? { outcome: 'refused', code: e.code, message: e.message }
      : { outcome: 'unknown', code: e.code, message: e.message }
  }
}

/** One payment by id, or null if the node has none. Throws when the node can't be asked. */
export async function getPayment(paymentId: string): Promise<Payment | null> {
  try {
    const res = await call(
      'GetPaymentDetails',
      api.GetPaymentDetailsRequestSchema,
      api.GetPaymentDetailsResponseSchema,
      create(api.GetPaymentDetailsRequestSchema, { paymentId }),
    )
    return res.payment ? toPayment(res.payment) : null
  } catch (err) {
    if (err instanceof NodeError && err.code === 5 /* NOT_FOUND */) return null
    throw err
  }
}

/**
 * Every outbound payment the node made since `since` (seconds), newest
 * created first. Pages are ordered by creation and an update doesn't move a
 * payment, so the scan stops at the first one last touched well before
 * `since`: it and everything after it are older. Throws if any page fails,
 * so a partial scan is never mistaken for "not there".
 */
export async function outboundSince(since: number): Promise<Payment[]> {
  return outboundPages(since, 0, undefined, [])
}

/** One page of `outboundSince`, then the next, in order; at most 200 pages. */
async function outboundPages(
  since: number,
  page: number,
  pageToken: string | undefined,
  found: Payment[],
): Promise<Payment[]> {
  if (page >= 200) throw new Error('ListPayments did not end')
  const res = await call(
    'ListPayments',
    api.ListPaymentsRequestSchema,
    api.ListPaymentsResponseSchema,
    create(api.ListPaymentsRequestSchema, { pageToken }),
  )
  for (const p of res.payments.map(toPayment)) {
    if (p.updatedAt < since - 300) return found
    if (p.outbound) found.push(p)
  }
  if (!hasText(res.nextPageToken)) return found
  return outboundPages(since, page + 1, res.nextPageToken, found)
}

/** The node's record of a target: by hash for BOLT11, by payer note for BOLT12. Every match. */
export async function find(target: Target, ref: string, since: number): Promise<Payment[]> {
  if (target.rail === 'bolt11') {
    // ldk-node uses the payment hash as a BOLT11 payment's id
    const p = await getPayment(target.hash)
    return p && p.outbound ? [p] : []
  }
  return (await outboundSince(since)).filter((p) => p.rail === 'bolt12' && p.payerNote === ref)
}

export interface DecodedInvoice {
  hash: string
  amountMsat: bigint | null
  descriptionHash: string | null
  currency: string
  expired: boolean
  /** seconds */
  expiresAt: number
}

export async function decodeInvoice(invoice: string): Promise<DecodedInvoice> {
  const r = await call(
    'DecodeInvoice',
    api.DecodeInvoiceRequestSchema,
    api.DecodeInvoiceResponseSchema,
    create(api.DecodeInvoiceRequestSchema, { invoice }),
  )
  return {
    hash: r.paymentHash,
    amountMsat: r.amountMsat ?? null,
    descriptionHash: r.descriptionHash ?? null,
    currency: r.currency,
    expired: r.isExpired,
    expiresAt: Number(r.timestamp + r.expiry),
  }
}

export interface DecodedOffer {
  /** null when the offer leaves the amount to the payer */
  amountMsat: bigint | null
  /** true when the amount is in a fiat currency, which we don't pay */
  foreignCurrency: boolean
  chains: string[]
  expired: boolean
  singleItem: boolean
}

export async function decodeOffer(offer: string): Promise<DecodedOffer> {
  const r = await call(
    'DecodeOffer',
    api.DecodeOfferRequestSchema,
    api.DecodeOfferResponseSchema,
    create(api.DecodeOfferRequestSchema, { offer }),
  )
  const amount = r.amount?.amount
  const q = r.quantity?.quantity
  return {
    amountMsat: amount?.case === 'bitcoinAmountMsats' ? amount.value : null,
    foreignCurrency: amount?.case === 'currencyAmount',
    chains: r.chains,
    expired: r.isExpired,
    singleItem: !q || q.case === 'one',
  }
}

/** The macaroon's own caveats, for the audit's "days left" line. */
export async function permissions(): Promise<{ permissions: string[]; caveats: string[] }> {
  const r = await call(
    'GetPermissions',
    api.GetPermissionsRequestSchema,
    api.GetPermissionsResponseSchema,
    create(api.GetPermissionsRequestSchema, {}),
  )
  return { permissions: r.macaroon?.permissions ?? [], caveats: r.macaroon?.caveats ?? [] }
}
