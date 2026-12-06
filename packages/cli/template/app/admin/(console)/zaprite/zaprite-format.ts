import { hasText } from '@/lib/text'
import type { Order } from './zaprite-types'

const BTC_CURRENCIES = new Set(['BTC', 'LBTC'])

export function formatAmount(amount: number, currency: string): string {
  if (BTC_CURRENCIES.has(currency)) {
    if (amount >= 100_000_000) {
      return `${(amount / 100_000_000).toFixed(8)} ${currency}`
    }
    return `${amount.toLocaleString()} sats`
  }
  return `$${(amount / 100).toFixed(2)} ${currency}`
}

/** "$1,234.50" from cents. */
export function formatUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatDate(iso: string | null | undefined): string {
  if (!hasText(iso)) return '---'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!hasText(iso)) return '---'
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function statusColor(status: string) {
  switch (status) {
    case 'PAID':
    case 'COMPLETE':
    case 'CONFIRMED':
      return 'border-green-500/30 text-green-400'
    case 'PENDING':
    case 'PROCESSING':
      return 'border-t-accent/40 text-t-accent'
    case 'OVERPAID':
    case 'UNDERPAID':
      return 'border-t-accent-alt/40 text-t-accent-alt'
    case 'CANCELED':
    case 'ABANDONED':
      return 'border-t-surface/20 text-t-surface/45'
    default:
      return 'border-t-surface/20 text-t-surface/55'
  }
}

const METHOD_LABELS: Record<string, string> = {
  BITCOIN: 'bitcoin',
  LIGHTNING: 'lightning',
  LIQUID: 'liquid',
  BANK: 'bank',
  CARD: 'card',
  CASH: 'cash',
  CHECK: 'check',
  CASHAPP_PAY: 'cashapp',
  APPLEPAY: 'apple pay',
  GOOGLEPAY: 'google pay',
  ACH: 'ach',
  SEPA: 'sepa',
  WIRE_TRANSFER: 'wire',
  VENMO: 'venmo',
  PAYPAL: 'paypal',
  NO_CHARGE: 'no charge',
  TETHER: 'usdt',
  USDCIRCLE: 'usdc',
}

export function methodLabel(method: string): string {
  return METHOD_LABELS[method] ?? method.toLowerCase()
}

export function isBtcMethod(method: string): boolean {
  return ['BITCOIN', 'LIGHTNING', 'LIQUID'].includes(method)
}

/** The first of `candidates` with text in it, else `fallback`. */
export function firstText(fallback: string, ...candidates: (string | null | undefined)[]): string {
  return candidates.find(hasText) ?? fallback
}

export function customerName(order: Order): string {
  return firstText(
    '---',
    order.customerData.name,
    order.contact?.displayName,
    order.contact?.contactName,
    order.contact?.legalName,
    order.customerData.email,
    order.contact?.email,
  )
}

export function orderLabel(order: Order): string {
  return firstText(order.orderType, order.label, order.paymentLink?.title, order.invoice?.title)
}

/** When the order was paid, else when its first payment came in. */
export function orderDate(order: Order): string {
  return formatDate(hasText(order.paidAt) ? order.paidAt : order.transactions.at(0)?.date)
}

export function primaryMethod(order: Order): string {
  if (order.transactions.length === 0) return '---'
  const methods = [...new Set(order.transactions.map((t) => t.method))]
  return methods.map(methodLabel).join(', ')
}

export const STATUSES = [
  '',
  'PENDING',
  'PROCESSING',
  'PAID',
  'COMPLETE',
  'OVERPAID',
  'UNDERPAID',
  'ABANDONED',
] as const
