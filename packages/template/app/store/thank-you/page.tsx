'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useState, Suspense } from 'react'
import Link from 'next/link'
import { z } from 'zod'
import { readJson } from '@/lib/json'
import { hasText } from '@/lib/text'
import config from '@/site.config'

const OrderData = z.object({
  amount: z.number(),
  currency: z.string(),
  status: z.string(),
  label: z.string(),
  paidAt: z.string().nullish(),
  method: z.string().nullish(),
  size: z.string().nullish(),
  metadata: z.object({ productName: z.string().nullish() }).nullish(),
})
type OrderData = z.infer<typeof OrderData>

function methodLabel(method: string | null | undefined): string {
  if (!hasText(method)) return '—'
  const map: Record<string, string> = {
    BITCOIN: 'Bitcoin',
    LIGHTNING: 'Lightning',
    LIQUID: 'Liquid',
    CARD: 'Card',
    CASH: 'Cash',
  }
  return map[method] ?? method.toLowerCase()
}

const POLL_MS = 3000
const MAX_ATTEMPTS = 10

/**
 * Polls for the order until it settles: a paid or expired order stops the
 * polling, a pending one keeps it going for ten tries, then gives up.
 */
function useOrder(orderId: string | null) {
  const [order, setOrder] = useState<OrderData | null>(null)
  // With no order id there's nothing to wait for
  const [loading, setLoading] = useState(orderId !== null)
  const [error, setError] = useState(false)
  const [pollingStopped, setPollingStopped] = useState(false)

  useEffect(() => {
    if (!hasText(orderId)) return
    const id: string = orderId

    let attempts = 0
    let foundOrder = false
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>

    async function poll() {
      attempts++
      try {
        const res = await fetch(`/api/store/order?id=${encodeURIComponent(id)}`, {
          signal: controller.signal,
        })
        if (!res.ok) throw new Error('not found')
        const data = await readJson(res, OrderData)
        if (controller.signal.aborted) return
        foundOrder = true
        setOrder(data)
        setLoading(false)

        if (['pending', 'processing', 'underpaid'].includes(data.status)) {
          if (attempts < MAX_ATTEMPTS) timer = setTimeout(() => void poll(), POLL_MS)
          else setPollingStopped(true)
        }
      } catch {
        if (controller.signal.aborted) return
        if (attempts < MAX_ATTEMPTS) {
          timer = setTimeout(() => void poll(), POLL_MS)
        } else {
          if (foundOrder) setPollingStopped(true)
          else setError(true)
          setLoading(false)
        }
      }
    }

    void poll()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [orderId])

  return { order, loading, error, pollingStopped }
}

const PAID_STATUSES = new Set(['paid', 'complete', 'overpaid', 'shipped', 'delivered'])

/** The sentence under the heading: what happened to the order, or what is still happening. */
function statusMessage(order: OrderData, pollingStopped: boolean): string {
  if (PAID_STATUSES.has(order.status)) {
    if (order.status === 'delivered') {
      return `Your order has been delivered. Thank you for supporting ${config.org.shortName}.`
    }
    if (order.status === 'shipped') {
      return `Your order has shipped. Thank you for supporting ${config.org.shortName}.`
    }
    return "Your order has been confirmed. We'll ship it out soon."
  }
  if (order.status === 'expired' || order.status === 'abandoned') {
    return 'This checkout has expired. Return to the store to start a new order.'
  }
  return pollingStopped
    ? 'Payment is still pending. Refresh this page to check again, or contact us if you need help.'
    : 'Your payment is being processed. This page will update automatically.'
}

function BackToStore() {
  return (
    <Link
      href="/store"
      className="inline-block bg-t-accent px-6 py-3 font-mono text-sm font-semibold tracking-[0.06em] text-t-dark lowercase transition-colors hover:bg-t-surface"
    >
      back to store
    </Link>
  )
}

function DetailLabel({ children }: { children: string }) {
  return (
    <p className="mb-1 font-mono text-[0.65rem] tracking-wider text-t-surface/50 uppercase">
      {children}
    </p>
  )
}

function OrderDetails({
  order,
  orderId,
  isPaid,
}: {
  order: OrderData
  orderId: string | null
  isPaid: boolean
}) {
  return (
    <div className="border border-t-accent/20 bg-t-dark-alt">
      <div className="border-b border-t-accent/20 px-6 py-4">
        <h2 className="font-mono text-sm font-semibold tracking-wider text-t-accent uppercase">
          Order Details
        </h2>
      </div>

      <div className="space-y-4 p-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <DetailLabel>Item</DetailLabel>
            <p className="font-mono text-sm text-t-surface">
              {order.metadata?.productName ?? order.label}
            </p>
          </div>
          {hasText(order.size) && (
            <div>
              <DetailLabel>Size</DetailLabel>
              <p className="font-mono text-sm text-t-surface">{order.size}</p>
            </div>
          )}
          <div>
            <DetailLabel>Amount</DetailLabel>
            <p className="font-mono text-sm font-bold text-t-accent">
              ${(order.amount / 100).toFixed(2)} {order.currency}
            </p>
          </div>
          <div>
            <DetailLabel>Status</DetailLabel>
            <p
              className={`font-mono text-sm font-semibold ${isPaid ? 'text-green-400' : 'text-yellow-400'}`}
            >
              {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
            </p>
          </div>
          <div>
            <DetailLabel>Payment Method</DetailLabel>
            <p className="font-mono text-sm text-t-surface">{methodLabel(order.method)}</p>
          </div>
        </div>

        {hasText(orderId) && (
          <div className="border-t border-t-accent/10 pt-4">
            <p className="font-mono text-[0.65rem] text-t-surface/30">Order ID: {orderId}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function OrderSummary({
  order,
  orderId,
  pollingStopped,
}: {
  order: OrderData
  orderId: string | null
  pollingStopped: boolean
}) {
  const isPaid = PAID_STATUSES.has(order.status)
  const isExpired = order.status === 'expired' || order.status === 'abandoned'
  return (
    <div className="space-y-8">
      <div>
        <h1 className="mb-4 font-mono text-[clamp(2rem,5vw,4rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          {isPaid ? (
            <>
              thank you<span className="glow text-t-accent">!</span>
            </>
          ) : (
            <>
              {isExpired ? 'checkout expired' : 'payment pending'}
              <span className="glow text-t-accent">...</span>
            </>
          )}
        </h1>
        <p className="text-lg leading-relaxed text-t-surface/60">
          {statusMessage(order, pollingStopped)}
        </p>
      </div>

      {/* Order details */}
      <OrderDetails order={order} orderId={orderId} isPaid={isPaid} />

      <BackToStore />
    </div>
  )
}

function Loading() {
  return (
    <div className="space-y-4">
      <h1 className="font-mono text-[clamp(2rem,5vw,4rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
        loading<span className="glow text-t-accent">...</span>
      </h1>
      <p className="font-mono text-sm text-t-surface/60">Fetching your order details...</p>
    </div>
  )
}

function NotFound() {
  return (
    <div className="space-y-6">
      <h1 className="font-mono text-[clamp(2rem,5vw,4rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
        order not found<span className="glow text-t-accent">.</span>
      </h1>
      <p className="text-lg leading-relaxed text-t-surface/60">
        We couldn&apos;t locate this order. If you just completed a payment, it may take a moment to
        process.
      </p>
      <BackToStore />
    </div>
  )
}

function ThankYouContent({ orderId }: { orderId: string | null }) {
  const { order, loading, error, pollingStopped } = useOrder(orderId)

  return (
    <main className="min-h-screen bg-t-dark text-t-surface">
      <section className="mx-auto max-w-[800px] px-6 pt-32 pb-16 lg:px-12 lg:pt-44">
        <div className="mb-6 flex items-center gap-2 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span>
          <span className="text-t-surface/70">./order-confirmation.sh</span>
        </div>

        {loading && <Loading />}
        {!loading && (error || !order) && <NotFound />}
        {!loading && !error && order && (
          <OrderSummary order={order} orderId={orderId} pollingStopped={pollingStopped} />
        )}
      </section>
    </main>
  )
}

function OrderConfirmation() {
  const params = useSearchParams()
  const orderId = params.get('order')
  return <ThankYouContent key={orderId} orderId={orderId} />
}

export default function ThankYouPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-t-dark text-t-surface">
          <section className="mx-auto max-w-[800px] px-6 pt-32 pb-16 lg:px-12 lg:pt-44">
            <h1 className="font-mono text-[clamp(2rem,5vw,4rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
              loading<span className="glow text-t-accent">...</span>
            </h1>
          </section>
        </main>
      }
    >
      <OrderConfirmation />
    </Suspense>
  )
}
