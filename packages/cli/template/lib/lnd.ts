import { z } from 'zod'
import { readJson } from './json'
import { hasText } from './text'

/**
 * Your own LND node over its REST API. It issues the invoices for the
 * Lightning Address and the L402 tip jar; nothing else pays through it.
 */

const restUrl = process.env.LND_REST_URL ?? ''
const macaroon = process.env.LND_MACAROON_HEX ?? ''

export const isLndConfigured = hasText(restUrl) && hasText(macaroon)

function lndFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('Grpc-Metadata-macaroon', macaroon)
  headers.set('Content-Type', 'application/json')
  return fetch(`${restUrl}${path}`, { ...init, headers })
}

export interface CreatedInvoice {
  /** bolt11 */
  paymentRequest: string
  paymentHashHex: string
}

const AddedInvoice = z.object({
  payment_request: z.string(),
  /** base64 */
  r_hash: z.string(),
})

/**
 * Creates an invoice. A `descriptionHash` (base64 SHA-256, as LNURL-pay
 * requires) commits the invoice to metadata the payer already has.
 */
export async function createInvoice(invoice: {
  amountMsat: number
  expirySeconds: number
  memo?: string
  descriptionHash?: string
}): Promise<CreatedInvoice> {
  const res = await lndFetch('/v1/invoices', {
    method: 'POST',
    body: JSON.stringify({
      value_msat: String(invoice.amountMsat),
      expiry: String(invoice.expirySeconds),
      ...(invoice.memo === undefined ? {} : { memo: invoice.memo }),
      ...(invoice.descriptionHash === undefined
        ? {}
        : { description_hash: invoice.descriptionHash }),
    }),
  })
  if (!res.ok) {
    throw new Error(`LND invoice creation failed: ${res.status} ${await res.text()}`)
  }
  const data = await readJson(res, AddedInvoice)
  return {
    paymentRequest: data.payment_request,
    paymentHashHex: Buffer.from(data.r_hash, 'base64').toString('hex'),
  }
}

/**
 * LND sends `settled` (older versions), `state` (newer), or both. Only `true`
 * and 'SETTLED' count, so a missing or other value reads as unsettled.
 */
const LookedUpInvoice = z.object({ settled: z.unknown(), state: z.unknown() }).partial()

export async function isInvoiceSettled(paymentHashHex: string): Promise<boolean> {
  const res = await lndFetch(`/v1/invoice/${paymentHashHex}`)
  if (!res.ok) throw new Error(`LND invoice lookup failed: ${res.status}`)
  const data = await readJson(res, LookedUpInvoice)
  return data.settled === true || data.state === 'SETTLED'
}
