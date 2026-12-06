'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Order } from '@/lib/orders'
import { useState } from 'react'
import { readApiError } from '@/lib/json'
import { hasText } from '@/lib/text'

function statusColor(status: string) {
  if (status === 'paid') return 'border-t-warm/40 text-t-warm bg-t-warm/10'
  if (status === 'shipped') return 'border-t-highlight/40 text-t-highlight bg-t-highlight/10'
  if (status === 'delivered') return 'border-green-500/40 text-green-400 bg-green-500/10'
  return 'border-t-surface/30 text-t-surface/55'
}

function Field({ label, value }: { label: string; value: string | null }) {
  if (!hasText(value)) return null
  return (
    <div>
      <p className="mb-1 font-mono text-[0.6rem] tracking-wider text-t-surface/45 uppercase">
        {label}
      </p>
      <p className="font-mono text-sm text-t-surface">{value}</p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border border-t-surface/20 p-6">
      <h2 className="mb-4 font-mono text-[0.7rem] font-semibold tracking-wider text-t-accent uppercase">
        {title}
      </h2>
      {children}
    </div>
  )
}

function TimelineStep({ dot, children }: { dot: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`size-2 rounded-full ${dot}`} />
      <p className="font-mono text-[0.68rem] text-t-surface">{children}</p>
    </div>
  )
}

function Timeline({ order }: { order: Order }) {
  return (
    <Section title="Timeline">
      <div className="space-y-3">
        <TimelineStep dot="bg-t-accent">
          Paid{' '}
          {hasText(order.paid_at)
            ? new Date(order.paid_at).toLocaleString()
            : new Date(order.created_at).toLocaleString()}
        </TimelineStep>
        {hasText(order.shipped_at) && (
          <TimelineStep dot="bg-t-highlight">
            Shipped {new Date(order.shipped_at).toLocaleString()}
          </TimelineStep>
        )}
        {hasText(order.delivered_at) && (
          <TimelineStep dot="bg-green-400">
            Delivered {new Date(order.delivered_at).toLocaleString()}
          </TimelineStep>
        )}
      </div>
    </Section>
  )
}

/** The mailing address as printed on a label, one part per line; blank parts leave no line. */
function shippingAddress(order: Order): string {
  return [
    order.shipping_address_line1,
    order.shipping_address_line2,
    [order.shipping_city, order.shipping_state].filter(Boolean).join(', '),
    order.shipping_zip,
    order.shipping_country,
  ]
    .filter(Boolean)
    .join('\n')
}

function StatusActions({
  status,
  updating,
  onStatus,
}: {
  status: Order['status']
  updating: boolean
  onStatus: (status: 'shipped' | 'delivered') => void
}) {
  return (
    <div className="flex items-center gap-4">
      {status === 'paid' && (
        <button
          onClick={() => onStatus('shipped')}
          disabled={updating}
          className="cursor-pointer bg-t-highlight px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-dark lowercase transition-all duration-200 hover:bg-t-surface disabled:opacity-50"
        >
          {updating ? 'updating...' : 'mark shipped'}
        </button>
      )}
      {status === 'shipped' && (
        <button
          onClick={() => onStatus('delivered')}
          disabled={updating}
          className="cursor-pointer bg-green-500 px-8 py-3 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-dark lowercase transition-all duration-200 hover:bg-t-surface disabled:opacity-50"
        >
          {updating ? 'updating...' : 'mark delivered'}
        </button>
      )}
    </div>
  )
}

function OrderHeader({ order }: { order: Order }) {
  return (
    <div className="mb-8 flex items-start justify-between">
      <div>
        <h1 className="mb-3 font-mono text-[clamp(1.5rem,4vw,2.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          {order.product_name}
          <span className="glow text-t-accent">.</span>
        </h1>
        <div className="flex items-center gap-3">
          <span
            className={`border px-3 py-1 font-mono text-[0.65rem] lowercase ${statusColor(order.status)}`}
          >
            {order.status}
          </span>
          <span className="font-mono text-lg font-bold text-t-accent">
            ${(order.amount / 100).toFixed(2)} {order.currency}
          </span>
        </div>
      </div>
      <Link
        href="/admin/store/orders"
        className="font-mono text-[0.68rem] text-t-surface/55 lowercase transition-colors hover:text-t-surface"
      >
        back to orders
      </Link>
    </div>
  )
}

export default function OrderDetail({ order }: { order: Order }) {
  const router = useRouter()
  const [updating, setUpdating] = useState(false)

  async function handleStatusUpdate(status: 'shipped' | 'delivered') {
    setUpdating(true)
    const res = await fetch(`/api/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    setUpdating(false)
    if (!res.ok) {
      alert(await readApiError(res, 'Failed to update status. Please try again.'))
      return
    }
    router.refresh()
  }

  const address = shippingAddress(order)

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[900px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">cat ./orders/{order.id.slice(0, 8)}</span>
        </div>

        <OrderHeader order={order} />

        <div className="space-y-8">
          <Section title="Customer">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Name" value={order.customer_name} />
              <Field label="Email" value={order.customer_email} />
              <Field label="Phone" value={order.customer_phone} />
              <Field label="Payment" value={order.payment_method?.toLowerCase() ?? null} />
              <Field label="Size" value={order.size} />
            </div>
          </Section>

          {address !== '' && (
            <Section title="Shipping Address">
              <pre className="font-mono text-sm leading-relaxed whitespace-pre-wrap text-t-surface">
                {address}
              </pre>
            </Section>
          )}

          <Timeline order={order} />

          <Section title="Details">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Order ID" value={order.id} />
              <Field label="External ID" value={order.external_id} />
              <Field label="Zaprite ID" value={order.zaprite_order_id} />
              <Field label="Created" value={new Date(order.created_at).toLocaleString()} />
            </div>
          </Section>

          <StatusActions
            status={order.status}
            updating={updating}
            onStatus={(status) => void handleStatusUpdate(status)}
          />
        </div>
      </div>
    </main>
  )
}
