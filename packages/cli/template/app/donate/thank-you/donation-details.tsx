'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { z } from 'zod'
import { gaEventOnce } from '@/lib/gtag'
import { readJson } from '@/lib/json'
import { hasText } from '@/lib/text'

const BTC_METHODS = new Set(['BITCOIN', 'LIGHTNING', 'LIQUID'])
// The webhook's paid set plus PROCESSING (payment sent, on-chain 0-conf or
// bank transfer pending): the donor has given, and the page loads only once.
const CONVERSION_STATUSES = new Set(['PROCESSING', 'PAID', 'COMPLETE', 'OVERPAID'])

function methodLabel(method: string): string {
  const map: Record<string, string> = {
    BITCOIN: 'bitcoin (on-chain)',
    LIGHTNING: 'lightning',
    LIQUID: 'liquid',
    CARD: 'card',
    BANK: 'bank transfer',
    CASH: 'cash',
    CASHAPP_PAY: 'cash app',
    APPLEPAY: 'apple pay',
    GOOGLEPAY: 'google pay',
    ACH: 'ach',
  }
  return map[method] ?? method.toLowerCase()
}

const OrderInfo = z.object({
  amount: z.number(),
  currency: z.string(),
  status: z.string(),
  label: z.string().nullish(),
  paidAt: z.string().nullish(),
  method: z.string().nullish(),
})
type OrderInfo = z.infer<typeof OrderInfo>

export function DonationDetails() {
  const searchParams = useSearchParams()
  const orderId = searchParams.get('order')
  const [order, setOrder] = useState<OrderInfo | null>(null)

  useEffect(() => {
    if (!hasText(orderId)) return
    fetch(`/api/donate/order?id=${encodeURIComponent(orderId)}`)
      .then((r) => (r.ok ? readJson(r, OrderInfo) : null))
      .then((data) => {
        if (data) setOrder(data)
      })
      .catch(() => {})
  }, [orderId])

  // Ad Grants conversion. Once per order, so reloading the page doesn't recount.
  useEffect(() => {
    if (!hasText(orderId) || !order || !CONVERSION_STATUSES.has(order.status)) return
    gaEventOnce(
      `donation_${orderId}`,
      'donation_complete',
      order.currency === 'USD' ? { value: order.amount / 100, currency: 'USD' } : {},
    )
  }, [orderId, order])

  if (!order) return null

  const dollars = (order.amount / 100).toFixed(2)
  const isBtc = hasText(order.method) ? BTC_METHODS.has(order.method) : false

  return (
    <div className="mb-12 border border-t-accent/25 bg-t-accent/[0.03]">
      <div className="border-b border-t-accent/15 p-5">
        <p className="mb-2 font-mono text-[0.6rem] tracking-wider text-t-accent/50 uppercase">
          your donation
        </p>
        <p className="font-mono text-[2rem] font-bold tracking-tight text-t-accent">${dollars}</p>
      </div>
      <div className="flex flex-wrap gap-x-8 gap-y-3 p-5">
        {hasText(order.method) && (
          <div>
            <p className="mb-0.5 font-mono text-[0.55rem] tracking-wider text-t-surface/35 uppercase">
              paid via
            </p>
            <p
              className={`font-mono text-[0.8rem] ${isBtc ? 'text-t-accent' : 'text-t-surface/70'}`}
            >
              {methodLabel(order.method)}
            </p>
          </div>
        )}
        {hasText(order.paidAt) && (
          <div>
            <p className="mb-0.5 font-mono text-[0.55rem] tracking-wider text-t-surface/35 uppercase">
              date
            </p>
            <p className="font-mono text-[0.8rem] text-t-surface/70">
              {new Date(order.paidAt).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
          </div>
        )}
        <div>
          <p className="mb-0.5 font-mono text-[0.55rem] tracking-wider text-t-surface/35 uppercase">
            status
          </p>
          <p className="font-mono text-[0.8rem] text-green-400">{order.status.toLowerCase()}</p>
        </div>
      </div>
    </div>
  )
}
