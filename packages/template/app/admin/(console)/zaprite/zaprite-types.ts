import { z } from 'zod'

/*
 * What the admin pages read from /api/admin/zaprite/*: the fields the UI shows,
 * as Zaprite sends them. A field Zaprite leaves out or sends as null reads as
 * null (or an empty list), so the pages need no guards of their own.
 */

const nullable = <S extends z.ZodType>(schema: S) =>
  schema.nullish().transform((v): z.output<S> | null => v ?? null)

const list = <S extends z.ZodType>(schema: S) =>
  z
    .array(schema)
    .nullish()
    .transform((v) => v ?? [])

const Address = z.object({
  line1: nullable(z.string()),
  line2: nullable(z.string()),
  zipCode: nullable(z.string()),
  city: nullable(z.string()),
  state: nullable(z.string()),
})

export const Contact = z.object({
  id: z.string(),
  legalName: z.string(),
  contactName: nullable(z.string()),
  displayName: nullable(z.string()),
  email: nullable(z.string()),
  taxId: nullable(z.string()),
  defaultCurrency: nullable(z.string()),
})
export type Contact = z.infer<typeof Contact>

const Transaction = z.object({
  id: z.string().optional(),
  // Zaprite types this field loosely; anything but a string reads as no date
  date: z.unknown().transform((v) => (typeof v === 'string' ? v : null)),
  amount: z.number(),
  currency: z.string(),
  method: z.string(),
  externalRef: nullable(z.string()),
  status: z.string(),
})
export type Transaction = z.infer<typeof Transaction>

const LineItem = z.object({
  id: z.string(),
  name: z.string(),
  unitPrice: z.number(),
  quantity: z.number(),
})

const CustomerData = z.object({
  email: nullable(z.string()),
  name: nullable(z.string()),
  phone: nullable(z.string()),
  address: nullable(Address),
  note: nullable(z.string()),
  company: nullable(z.string()),
})

const EMPTY_CUSTOMER = CustomerData.parse({})

export const Order = z.object({
  id: z.string(),
  orderType: z.string(),
  totalAmount: z.number(),
  currency: z.string(),
  externalUniqId: nullable(z.string()),
  status: z.string(),
  paidAt: nullable(z.string()),
  label: nullable(z.string()),
  checkoutUrl: z.string(),
  receiptPdfUrl: nullable(z.string()),
  contact: nullable(Contact),
  invoice: nullable(
    z.object({
      number: z.string(),
      title: nullable(z.string()),
      status: z.string(),
      publicUrl: z.string(),
      lineItems: list(LineItem),
    }),
  ),
  paymentLink: nullable(z.object({ title: z.string() })),
  transactions: list(Transaction),
  customerData: CustomerData.nullish().transform((v) => v ?? EMPTY_CUSTOMER),
  metadata: z
    .record(z.string(), z.string())
    .nullish()
    .transform((v) => v ?? {}),
  tags: list(z.string()),
  eventTickets: list(
    z.object({ id: z.string(), paymentLinkItem: z.object({ title: nullable(z.string()) }) }),
  ),
  orderItems: list(
    z.object({
      id: z.string(),
      label: nullable(z.string()),
      quantity: z.number(),
      paymentLinkItem: nullable(z.object({ title: nullable(z.string()) })),
    }),
  ),
})
export type Order = z.infer<typeof Order>

const PaginationMeta = z.object({
  itemsCount: z.number(),
  pagesCount: z.number(),
  page: z.number(),
})
export type PaginationMeta = z.infer<typeof PaginationMeta>

/** One page of a Zaprite listing. */
export const pageOf = <S extends z.ZodType>(item: S) =>
  z.object({ items: list(item), meta: nullable(PaginationMeta) })

export const Summary = z.object({
  totalOrders: z.number(),
  pendingCount: z.number(),
  paidOrderCount: z.number(),
  totalRevenueCents: z.number(),
  fiatRevenueCents: z.number(),
  btcRevenueSats: z.number(),
  byStatus: z.record(z.string(), z.object({ count: z.number(), amount: z.number() })),
  byMethod: z.record(z.string(), z.number()),
  btcRevenueCents: z.number(),
  btcTxCount: z.number(),
  fiatTxCount: z.number(),
  btcRatio: z.number(),
})
export type Summary = z.infer<typeof Summary>
