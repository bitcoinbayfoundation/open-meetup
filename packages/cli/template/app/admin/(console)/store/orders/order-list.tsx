'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import type { Order } from '@/lib/orders'
import { useState } from 'react'
import { hasText } from '@/lib/text'

const STATUS_FILTERS = [
  { label: 'all', value: '' },
  { label: 'paid', value: 'paid' },
  { label: 'shipped', value: 'shipped' },
  { label: 'delivered', value: 'delivered' },
]

function statusColor(status: string) {
  if (status === 'paid') return 'border-t-warm/40 text-t-warm'
  if (status === 'shipped') return 'border-t-highlight/40 text-t-highlight'
  if (status === 'delivered') return 'border-green-500/40 text-green-400'
  return 'border-t-surface/30 text-t-surface/55'
}

function OrderRow({
  order,
  updating,
  onStatus,
}: {
  order: Order
  updating: boolean
  onStatus: (status: 'shipped' | 'delivered') => void
}) {
  return (
    <div className="border border-t-surface/20 p-5 transition-colors hover:border-t-surface/30">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h2 className="truncate font-mono font-bold text-t-surface lowercase">
              {order.product_name}
            </h2>
            <span
              className={`shrink-0 border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${statusColor(order.status)}`}
            >
              {order.status}
            </span>
            <span className="font-mono text-[0.65rem] font-bold text-t-accent">
              ${(order.amount / 100).toFixed(2)}
            </span>
            {hasText(order.size) && (
              <span className="shrink-0 border border-t-surface/25 px-2 py-0.5 font-mono text-[0.6rem] text-t-surface/65 lowercase">
                size {order.size}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[0.65rem] text-t-surface/55">
              {order.customer_name ?? 'Anonymous'}{' '}
              {hasText(order.customer_email) && (
                <span className="text-t-surface/40">&middot; {order.customer_email}</span>
              )}{' '}
              &middot; {new Date(order.created_at).toLocaleDateString()}{' '}
              {hasText(order.payment_method) && (
                <span className="text-t-surface/40">
                  &middot; {order.payment_method.toLowerCase()}
                </span>
              )}
            </p>
          </div>

          {hasText(order.shipping_city) && (
            <p className="mt-1 font-mono text-[0.6rem] text-t-surface/40">
              {[order.shipping_city, order.shipping_state].filter(Boolean).join(', ')}{' '}
              {order.shipping_zip}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            href={`/admin/store/orders/${order.id}`}
            className="cursor-pointer border border-t-surface/25 px-3 py-1 font-mono text-[0.68rem] text-t-surface/65 lowercase transition-colors hover:border-t-accent/40 hover:text-t-accent"
          >
            view
          </Link>
          {order.status === 'paid' && (
            <button
              onClick={() => onStatus('shipped')}
              disabled={updating}
              className="cursor-pointer border border-t-highlight/30 px-3 py-1 font-mono text-[0.68rem] text-t-highlight/70 lowercase transition-colors hover:border-t-highlight hover:bg-t-highlight/10 hover:text-t-highlight disabled:opacity-50"
            >
              {updating ? '...' : 'mark shipped'}
            </button>
          )}
          {order.status === 'shipped' && (
            <button
              onClick={() => onStatus('delivered')}
              disabled={updating}
              className="cursor-pointer border border-green-500/30 px-3 py-1 font-mono text-[0.68rem] text-green-400/70 lowercase transition-colors hover:border-green-500 hover:bg-green-500/10 hover:text-green-400 disabled:opacity-50"
            >
              {updating ? '...' : 'mark delivered'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function AdminOrderList({ orders, total }: { orders: Order[]; total: number }) {
  const router = useRouter()
  const params = useSearchParams()
  const currentFilter = params.get('status') ?? ''
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  function handleFilter(status: string) {
    const url = status !== '' ? `/admin/store/orders?status=${status}` : '/admin/store/orders'
    router.push(url)
    router.refresh()
  }

  async function handleStatusUpdate(id: string, status: 'shipped' | 'delivered') {
    setUpdatingId(id)
    await fetch(`/api/orders/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    setUpdatingId(null)
    router.refresh()
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">ls ./store/orders</span>
        </div>

        <div className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="font-mono text-[clamp(2rem,5vw,3.5rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
              orders<span className="glow text-t-accent">.</span>
            </h1>
            <p className="mt-2 font-mono text-[0.65rem] text-t-surface/45">{total} total</p>
          </div>
          <Link
            href="/admin/store"
            className="font-mono text-[0.78rem] text-t-surface/55 lowercase transition-colors hover:text-t-surface"
          >
            back to products
          </Link>
        </div>

        {/* Status filters */}
        <div className="mb-8 flex items-center gap-3">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => handleFilter(f.value)}
              className={`cursor-pointer border px-3 py-1.5 font-mono text-[0.65rem] lowercase transition-colors ${
                currentFilter === f.value
                  ? 'border-t-accent/50 bg-t-accent/10 text-t-accent'
                  : 'border-t-surface/20 text-t-surface/55 hover:border-t-surface/40'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {orders.length === 0 ? (
          <p className="font-mono text-sm text-t-surface/55">no orders yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {orders.map((order) => (
              <OrderRow
                key={order.id}
                order={order}
                updating={updatingId === order.id}
                onStatus={(status) => void handleStatusUpdate(order.id, status)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
