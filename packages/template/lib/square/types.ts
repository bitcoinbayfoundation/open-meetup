/**
 * Schemas for the subset of the Square Connect v2 API we use, hand-rolled
 * from live payloads so we don't pull in the full official SDK for a
 * handful of endpoints. Each schema
 * covers the fields we read; the type of the same name is what it parses to.
 * Optional fields also accept null, which every reader already tolerates.
 */

import { z } from 'zod'

/**
 * Integer amount in the smallest currency unit (cents for USD). Both fields
 * are optional here so a partial amount still formats (see formatMoney).
 */
export const SquareMoney = z.object({
  amount: z.number().nullish(),
  currency: z.string().nullish(),
})
export type SquareMoney = z.infer<typeof SquareMoney>

export const SquareEventEnvelope = z.object({
  merchant_id: z.string(),
  type: z.string(),
  event_id: z.string(),
  created_at: z.string(),
  data: z.object({
    type: z.string(),
    id: z.string(),
    /** The event's object, parsed by the handler for its type. */
    object: z.unknown(),
  }),
})
export type SquareEventEnvelope = z.infer<typeof SquareEventEnvelope>

// ---- Payment ---------------------------------------------------------------
export const SquarePayment = z.object({
  id: z.string(),
  /** APPROVED | COMPLETED | CANCELED | FAILED | PENDING */
  status: z.string(),
  source_type: z.string().nullish(),
  amount_money: SquareMoney.nullish(),
  total_money: SquareMoney.nullish(),
  location_id: z.string().nullish(),
  order_id: z.string().nullish(),
  note: z.string().nullish(),
  buyer_email_address: z.string().nullish(),
  customer_id: z.string().nullish(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
  receipt_url: z.string().nullish(),
})
export type SquarePayment = z.infer<typeof SquarePayment>

export const SquarePaymentEventData = z.object({ payment: SquarePayment.nullish() })

// ---- Invoice ---------------------------------------------------------------
export const SquareInvoicePaymentRequest = z.object({
  request_type: z.string().nullish(),
  computed_amount_money: SquareMoney.nullish(),
  total_completed_amount_money: SquareMoney.nullish(),
})
export type SquareInvoicePaymentRequest = z.infer<typeof SquareInvoicePaymentRequest>

export const SquareInvoice = z.object({
  id: z.string(),
  status: z.string(),
  title: z.string().nullish(),
  description: z.string().nullish(),
  primary_recipient: z
    .object({
      customer_id: z.string().nullish(),
      email_address: z.string().nullish(),
      given_name: z.string().nullish(),
      family_name: z.string().nullish(),
    })
    .nullish(),
  subscription_id: z.string().nullish(),
  location_id: z.string().nullish(),
  payment_requests: z.array(SquareInvoicePaymentRequest).nullish(),
  order_id: z.string().nullish(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
})
export type SquareInvoice = z.infer<typeof SquareInvoice>

export const SquareInvoiceEventData = z.object({ invoice: SquareInvoice.nullish() })

// ---- Subscription ----------------------------------------------------------
export const SquareSubscription = z.object({
  id: z.string(),
  location_id: z.string().nullish(),
  plan_variation_id: z.string().nullish(),
  plan_id: z.string().nullish(),
  customer_id: z.string().nullish(),
  start_date: z.string().nullish(),
  charged_through_date: z.string().nullish(),
  /** PENDING | ACTIVE | CANCELED | DEACTIVATED | PAUSED */
  status: z.string().nullish(),
  invoice_ids: z.array(z.string()).nullish(),
  created_at: z.string().nullish(),
})
export type SquareSubscription = z.infer<typeof SquareSubscription>

export const SquareSubscriptionEventData = z.object({
  subscription: SquareSubscription.nullish(),
})

// ---- Order -----------------------------------------------------------------
export const SquareOrderLineItem = z.object({
  uid: z.string().nullish(),
  name: z.string().nullish(),
  quantity: z.string().nullish(),
  catalog_object_id: z.string().nullish(),
  variation_name: z.string().nullish(),
  base_price_money: SquareMoney.nullish(),
  total_money: SquareMoney.nullish(),
})
export type SquareOrderLineItem = z.infer<typeof SquareOrderLineItem>

export const SquareOrder = z.object({
  id: z.string(),
  location_id: z.string().nullish(),
  state: z.string().nullish(),
  line_items: z.array(SquareOrderLineItem).nullish(),
  total_money: SquareMoney.nullish(),
  net_amounts: z.object({ total_money: SquareMoney.nullish() }).nullish(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
})
export type SquareOrder = z.infer<typeof SquareOrder>

// ---- Customer --------------------------------------------------------------
export const SquareCustomer = z.object({
  id: z.string(),
  given_name: z.string().nullish(),
  family_name: z.string().nullish(),
  email_address: z.string().nullish(),
  phone_number: z.string().nullish(),
  created_at: z.string().nullish(),
})
export type SquareCustomer = z.infer<typeof SquareCustomer>
