/**
 * Square webhook event router.
 *
 * The route handler (`app/api/webhooks/square/route.ts`) verifies the
 * signature, dedups by `event.event_id`, then calls `handleSquareEvent`
 * here. This module is where the notification + Resend side effects live
 * so the route handler stays thin.
 *
 *   - Every Square payment notifies the operators (lib/notify), as Zaprite does.
 *   - Payments whose note starts with `Zaprite Order ` are Zaprite
 *     pass-throughs — Zaprite's own webhook already covers them. We skip
 *     the notification and email on those to avoid double posting / double thanking.
 */

import { render } from '@react-email/render'
import { z } from 'zod'
import { sendNotification } from '@/lib/notify'
import { FROM, REPLY_TO, isResendConfigured, resend } from '@/lib/resend'
import { log, maskEmail } from '@/lib/logger'
import { trackServer } from '@/lib/analytics'
import { hasText } from '@/lib/text'
import { squareFetch } from './client'
import {
  formatMoney,
  isZapritePassThrough,
  extractZapriteOrderId,
  isDonationItem,
  orderIsDonation,
} from './format'
import { SquareDonationThanksEmail } from '@/emails/square-donation-thanks'
import { SquareMonthlyDonationThanksEmail } from '@/emails/square-monthly-donation-thanks'
import {
  type SquareEventEnvelope,
  type SquareInvoice,
  type SquareMoney,
  type SquareOrderLineItem,
  type SquarePayment,
  SquareCustomer,
  SquareInvoiceEventData,
  SquareOrder,
  SquarePaymentEventData,
  SquareSubscriptionEventData,
} from './types'

const logger = log('webhook/square')

const BatchRetrieveOrders = z.object({ orders: z.array(SquareOrder).nullish() })
const RetrieveCustomer = z.object({ customer: SquareCustomer.nullish() })

// -- helpers ---------------------------------------------------------------

function errorMessage(err: unknown): string | undefined {
  return err instanceof Error ? err.message : undefined
}

/** The event's object parsed through `schema`; null when it doesn't match. */
function eventObject<S extends z.ZodType>(evt: SquareEventEnvelope, schema: S): z.output<S> | null {
  const parsed = schema.safeParse(evt.data.object)
  return parsed.success ? parsed.data : null
}

async function fetchOrder(
  orderId: string,
  locationId?: string | null,
): Promise<SquareOrder | null> {
  try {
    const body: { order_ids: string[]; location_id?: string } = { order_ids: [orderId] }
    if (hasText(locationId)) body.location_id = locationId
    const res = await squareFetch('/orders/batch-retrieve', BatchRetrieveOrders, {
      method: 'POST',
      body,
    })
    return res.orders?.at(0) ?? null
  } catch (err) {
    logger.warn('failed to fetch order', { orderId, err: errorMessage(err) })
    return null
  }
}

async function fetchCustomer(customerId?: string | null): Promise<SquareCustomer | null> {
  if (!hasText(customerId)) return null
  try {
    const res = await squareFetch(`/customers/${customerId}`, RetrieveCustomer)
    return res.customer ?? null
  } catch (err) {
    logger.warn('failed to fetch customer', { customerId, err: errorMessage(err) })
    return null
  }
}

function customerDisplayName(
  customer: SquareCustomer | null,
  fallbackEmail?: string | null,
): string {
  if (customer) {
    const parts = [customer.given_name, customer.family_name].filter(Boolean)
    if (parts.length > 0) return parts.join(' ')
    if (hasText(customer.email_address)) return customer.email_address
  }
  return hasText(fallbackEmail) ? fallbackEmail : 'Anonymous'
}

/** Text from Square (names, item titles), safe in Slack mrkdwn and Telegram Markdown. */
function plain(text: string): string {
  return text.replace(/[*_~`<>[\]]/g, '')
}

/** A `*Label:* value` line, or none when there is no value to show. */
function optionalLine(label: string, value: string | null | undefined): string[] {
  return hasText(value) ? [`*${label}:* ${value}`] : []
}

/** An email address in a code span, so neither provider reads it as formatting. */
function emailLine(email: string | null | undefined): string[] {
  return hasText(email) ? [`*Email:* \`${email}\``] : []
}

async function notify(lines: string[]) {
  try {
    await sendNotification(lines.join('\n'))
  } catch (err) {
    logger.error('failed to send notification', { err })
  }
}

async function safeSendEmail(params: { to: string; subject: string; html: string }) {
  if (resend === null) return
  try {
    const { error } = await resend.emails.send({
      from: FROM,
      replyTo: REPLY_TO,
      to: params.to,
      subject: params.subject,
      html: params.html,
    })
    if (error) {
      logger.warn('resend returned error', { error: error.message, to: maskEmail(params.to) })
    }
  } catch (err) {
    logger.error('failed to send donation email', { err })
  }
}

// -- handlers --------------------------------------------------------------

async function sendDonationThanks(
  email: string,
  firstName: string | null,
  amountStr: string,
  itemName: string | null,
  receiptUrl: string | null,
) {
  const html = await render(
    SquareDonationThanksEmail({ firstName, amount: amountStr, itemName, receiptUrl }),
  )
  await safeSendEmail({
    to: email,
    subject: hasText(firstName)
      ? `Thank you, ${firstName} — donation confirmed`
      : 'Thank you — donation confirmed',
    html,
  })
  logger.info('donation thanks email sent', { to: maskEmail(email), amount: amountStr })
}

/** What the payment was for: the donation item, else the first item, else the note. */
function paymentPurpose(
  donationItemName: string | null,
  lineItems: SquareOrderLineItem[] | undefined,
  note: string | null | undefined,
): string {
  return donationItemName ?? lineItems?.at(0)?.name ?? note ?? 'Square payment'
}

/** Who paid and for what: the payment, its order and its customer, read together. */
function describePayment(
  payment: SquarePayment,
  order: SquareOrder | null,
  customer: SquareCustomer | null,
) {
  const email = customer?.email_address ?? payment.buyer_email_address ?? null
  const lineItems = order?.line_items ?? undefined
  const donationItemName = lineItems?.find((li) => isDonationItem(li.name))?.name ?? null
  return {
    email,
    name: customerDisplayName(customer, email),
    firstName: customer?.given_name ?? null,
    lineItems,
    donationItemName,
    purposeLabel: paymentPurpose(donationItemName, lineItems, payment.note),
    receiptUrl: payment.receipt_url ?? null,
  }
}

function fetchPaymentOrder(payment: SquarePayment): Promise<SquareOrder | null> {
  return hasText(payment.order_id)
    ? fetchOrder(payment.order_id, payment.location_id)
    : Promise.resolve(null)
}

/** Notification, analytics and (for a donation) the thank-you for a completed payment. */
async function announcePayment(payment: SquarePayment) {
  const money = payment.total_money ?? payment.amount_money
  const amountStr = formatMoney(money)

  const [order, customer] = await Promise.all([
    fetchPaymentOrder(payment),
    fetchCustomer(payment.customer_id),
  ])
  const { email, name, firstName, lineItems, donationItemName, purposeLabel, receiptUrl } =
    describePayment(payment, order, customer)

  await notify([
    `💳 *Square payment* · *${amountStr}*`,
    '',
    `*Customer:* ${plain(name)}`,
    `*Item:* ${plain(purposeLabel)}`,
    ...emailLine(email),
    ...optionalLine('Receipt', receiptUrl),
  ])

  // Send donation thank-you if the order contained a donation item.
  const isDonationOrder = orderIsDonation(lineItems)
  await trackServer('payment_completed', {
    provider: 'square',
    kind: isDonationOrder ? 'donation' : 'other',
    method: (payment.source_type ?? 'unknown').toLowerCase(),
    currency: money?.currency ?? 'USD',
    amount: money?.amount ?? 0,
  })
  if (isDonationOrder && isResendConfigured && hasText(email)) {
    await sendDonationThanks(email, firstName, amountStr, donationItemName, receiptUrl)
  }
}

async function handlePaymentEvent(evt: SquareEventEnvelope) {
  const payment = eventObject(evt, SquarePaymentEventData)?.payment
  if (!payment) {
    logger.warn('payment event with no payment object', { eventId: evt.event_id })
    return
  }
  if (payment.status !== 'COMPLETED') {
    logger.info('skipping non-completed payment', {
      paymentId: payment.id,
      status: payment.status,
    })
    return
  }

  if (isZapritePassThrough(payment.note)) {
    logger.info('skipping Zaprite pass-through payment', {
      paymentId: payment.id,
      zapriteOrderId: extractZapriteOrderId(payment.note),
    })
    return
  }

  await announcePayment(payment)
}

async function sendMonthlyDonationThanks(
  email: string,
  firstName: string | null,
  amountStr: string,
) {
  const html = await render(
    SquareMonthlyDonationThanksEmail({
      firstName,
      amount: amountStr,
      receiptUrl: null,
    }),
  )
  await safeSendEmail({
    to: email,
    subject: hasText(firstName)
      ? `Thanks again, ${firstName} — recurring donation received`
      : 'Thanks again — recurring donation received',
    html,
  })
  logger.info('monthly donation thanks email sent', { to: maskEmail(email), amount: amountStr })
}

/** What the invoice's first payment request completed (or was computed) for. */
function invoiceAmount(invoice: SquareInvoice): SquareMoney | null | undefined {
  const firstRequest = invoice.payment_requests?.at(0)
  return firstRequest?.total_completed_amount_money ?? firstRequest?.computed_amount_money
}

/** The customer's email and first name, else the invoice recipient's. */
function invoiceContact(
  customer: SquareCustomer | null,
  recipient: SquareInvoice['primary_recipient'],
): { email: string | null; firstName: string | null } {
  return {
    email: customer?.email_address ?? recipient?.email_address ?? null,
    firstName: customer?.given_name ?? recipient?.given_name ?? null,
  }
}

async function handleInvoicePaymentMade(evt: SquareEventEnvelope) {
  const invoice = eventObject(evt, SquareInvoiceEventData)?.invoice
  if (!invoice) return

  const amountStr = formatMoney(invoiceAmount(invoice))

  const isSubscription = hasText(invoice.subscription_id)
  const recipient = invoice.primary_recipient
  const customer = await fetchCustomer(recipient?.customer_id ?? null)
  const { email, firstName } = invoiceContact(customer, recipient)
  const name = customerDisplayName(customer, email)

  const icon = isSubscription ? '🔁' : '🧾'
  const heading = isSubscription ? 'Recurring donation' : 'Invoice paid'
  await notify([
    `${icon} *${heading}* · *${amountStr}*`,
    '',
    `*Customer:* ${plain(name)}`,
    `*Invoice:* ${plain(invoice.title ?? invoice.id)}`,
    ...emailLine(email),
  ])

  if (isSubscription && isResendConfigured && hasText(email)) {
    await sendMonthlyDonationThanks(email, firstName, amountStr)
  }
}

async function handleSubscriptionEvent(evt: SquareEventEnvelope) {
  const sub = eventObject(evt, SquareSubscriptionEventData)?.subscription
  if (!sub) return

  const customer = await fetchCustomer(sub.customer_id)
  const name = plain(customerDisplayName(customer, null))
  const email = customer?.email_address ?? null

  if (evt.type === 'subscription.created') {
    await notify([
      `🎉 *New recurring donor* · ${name}`,
      '',
      ...emailLine(email),
      `*Plan variation:* ${sub.plan_variation_id ?? 'unknown'}`,
      `*Start:* ${sub.start_date ?? '—'}`,
    ])
    return
  }

  // Non-terminal updates are noisy — skip them.
  if (
    evt.type === 'subscription.updated' &&
    (sub.status === 'CANCELED' || sub.status === 'DEACTIVATED')
  ) {
    await notify([
      `⚠️ *Recurring donor ${sub.status.toLowerCase()}* · ${name}`,
      ...emailLine(email),
    ])
  }
}

// -- entry point -----------------------------------------------------------

export async function handleSquareEvent(evt: SquareEventEnvelope): Promise<void> {
  logger.info('routing event', { eventId: evt.event_id, type: evt.type })
  switch (evt.type) {
    case 'payment.updated':
    case 'payment.created':
      await handlePaymentEvent(evt)
      return
    case 'invoice.payment_made':
      await handleInvoicePaymentMade(evt)
      return
    case 'subscription.created':
    case 'subscription.updated':
      await handleSubscriptionEvent(evt)
      return
    default:
      logger.info('event type not handled — acking', { type: evt.type })
  }
}
