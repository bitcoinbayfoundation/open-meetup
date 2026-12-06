'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { OrderDetails } from './order-details'
import type { useContacts, useOrders } from './zaprite-data'
import {
  STATUSES,
  customerName,
  formatAmount,
  isBtcMethod,
  orderDate,
  orderLabel,
  primaryMethod,
  statusColor,
} from './zaprite-format'
import type { Order, PaginationMeta } from './zaprite-types'

const headerCell = 'font-mono text-[0.6rem] tracking-wider text-t-surface/45 uppercase'

const pagerButton =
  'cursor-pointer border border-t-surface/20 px-4 py-2 font-mono text-[0.72rem] text-t-surface/65 transition-colors hover:border-t-surface/40 disabled:cursor-not-allowed disabled:opacity-30'

function ErrorNote({ message }: { message: string }) {
  if (message === '') return null
  return (
    <div className="mb-6 border border-t-accent-alt/30 bg-t-accent-alt/5 px-4 py-3">
      <p className="font-mono text-[0.75rem] text-t-accent-alt">{message}</p>
    </div>
  )
}

function LoadingNote({ what }: { what: string }) {
  return (
    <p className="mb-6 animate-pulse font-mono text-[0.8rem] text-t-surface/55">
      loading {what}...
    </p>
  )
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="font-mono text-[0.8rem] text-t-surface/45">{children}</p>
}

/** Pagination */
function Pager({
  meta,
  page,
  onPage,
}: {
  meta: PaginationMeta | null
  page: number
  onPage: (page: number) => void
}) {
  if (meta === null || meta.pagesCount <= 1) return null
  return (
    <div className="mt-6 flex items-center justify-between">
      <button
        onClick={() => onPage(Math.max(1, page - 1))}
        disabled={page <= 1}
        className={pagerButton}
      >
        ← prev
      </button>
      <span className="font-mono text-[0.7rem] text-t-surface/45">
        page {meta.page} of {meta.pagesCount}
      </span>
      <button
        onClick={() => onPage(Math.min(meta.pagesCount, page + 1))}
        disabled={page >= meta.pagesCount}
        className={pagerButton}
      >
        next →
      </button>
    </div>
  )
}

function StatusDropdown({
  statusFilter,
  onSelect,
}: {
  statusFilter: string
  onSelect: (status: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full min-w-[160px] cursor-pointer items-center justify-between gap-2 border border-t-surface/20 bg-transparent px-4 py-2.5 font-mono text-[0.75rem] text-t-surface/70 transition-colors hover:border-t-surface/40 sm:w-auto"
      >
        <span>{statusFilter === '' ? 'all statuses' : statusFilter}</span>
        <span className="text-[0.6rem] text-t-surface/35">▼</span>
      </button>
      {open && (
        <div className="absolute top-full right-0 left-0 z-20 mt-1 border border-t-surface/20 bg-t-dark">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => {
                onSelect(s)
                setOpen(false)
              }}
              className={`w-full cursor-pointer px-4 py-2 text-left font-mono text-[0.72rem] transition-colors hover:bg-t-surface/5 ${
                statusFilter === s ? 'text-t-accent' : 'text-t-surface/65'
              }`}
            >
              {s === '' ? 'all statuses' : s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function OrderRow({
  order,
  expanded,
  onToggle,
}: {
  order: Order
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <div>
      <button
        onClick={onToggle}
        className="grid w-full cursor-pointer grid-cols-2 gap-2 border-b border-t-surface/10 px-4 py-3 text-left transition-colors hover:bg-t-surface/3 md:grid-cols-12"
      >
        <div className="col-span-1 flex items-center md:col-span-1">
          <span
            className={`border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${statusColor(order.status)}`}
          >
            {order.status.toLowerCase()}
          </span>
        </div>
        <div className="col-span-1 flex items-center md:col-span-2">
          <span className="font-mono text-[0.8rem] font-semibold text-t-surface">
            {formatAmount(order.totalAmount, order.currency)}
          </span>
        </div>
        <div className="col-span-2 flex items-center md:col-span-3">
          <span className="truncate font-mono text-[0.75rem] text-t-surface/70">
            {orderLabel(order)}
          </span>
        </div>
        <div className="col-span-2 hidden items-center md:flex">
          <span className="truncate font-mono text-[0.72rem] text-t-surface/55">
            {customerName(order)}
          </span>
        </div>
        <div className="col-span-2 hidden items-center md:flex">
          <span
            className={`font-mono text-[0.7rem] ${
              order.transactions.some((t) => isBtcMethod(t.method))
                ? 'text-t-accent'
                : 'text-t-surface/55'
            }`}
          >
            {primaryMethod(order)}
          </span>
        </div>
        <div className="col-span-2 hidden items-center md:flex">
          <span className="font-mono text-[0.7rem] text-t-surface/55">{orderDate(order)}</span>
        </div>
      </button>

      {/* Expanded details */}
      {expanded && <OrderDetails order={order} />}
    </div>
  )
}

function OrdersTable({ orders }: { orders: ReturnType<typeof useOrders> }) {
  return (
    <div className="border border-t-surface/20">
      {/* Header */}
      <div className="hidden grid-cols-12 gap-2 border-b border-t-surface/15 bg-t-surface/3 px-4 py-3 md:grid">
        <span className={`col-span-1 ${headerCell}`}>status</span>
        <span className={`col-span-2 ${headerCell}`}>amount</span>
        <span className={`col-span-3 ${headerCell}`}>label</span>
        <span className={`col-span-2 ${headerCell}`}>customer</span>
        <span className={`col-span-2 ${headerCell}`}>method</span>
        <span className={`col-span-2 ${headerCell}`}>date</span>
      </div>

      {orders.orders.map((order) => (
        <OrderRow
          key={order.id}
          order={order}
          expanded={orders.expandedId === order.id}
          onToggle={() => orders.toggleExpanded(order.id)}
        />
      ))}
    </div>
  )
}

/** The orders: summary, filters, the list, and paging. */
export function OrdersTab({
  orders,
  summary,
}: {
  orders: ReturnType<typeof useOrders>
  summary: ReactNode
}) {
  return (
    <div>
      {summary}

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          placeholder="search orders..."
          onChange={(e) => orders.search(e.target.value)}
          className="flex-1 border border-t-surface/20 bg-transparent px-4 py-2.5 font-mono text-[0.75rem] text-t-surface placeholder:text-t-surface/35 focus:border-t-accent/50 focus:outline-none"
        />
        <StatusDropdown statusFilter={orders.statusFilter} onSelect={orders.setStatus} />
      </div>

      <ErrorNote message={orders.error} />
      {orders.loading && <LoadingNote what="orders" />}
      {!orders.loading && orders.orders.length === 0 && <EmptyNote>no orders found.</EmptyNote>}
      {!orders.loading && orders.orders.length > 0 && <OrdersTable orders={orders} />}

      <Pager meta={orders.meta} page={orders.page} onPage={orders.goToPage} />
    </div>
  )
}

function ContactsTable({ contacts }: { contacts: ReturnType<typeof useContacts> }) {
  return (
    <div className="border border-t-surface/20">
      {/* Header */}
      <div className="hidden grid-cols-12 gap-2 border-b border-t-surface/15 bg-t-surface/3 px-4 py-3 md:grid">
        <span className={`col-span-4 ${headerCell}`}>name</span>
        <span className={`col-span-4 ${headerCell}`}>email</span>
        <span className={`col-span-2 ${headerCell}`}>currency</span>
        <span className={`col-span-2 ${headerCell}`}>tax id</span>
      </div>

      {contacts.shown.map((contact) => (
        <div
          key={contact.id}
          className="grid grid-cols-2 gap-2 border-b border-t-surface/10 px-4 py-3 md:grid-cols-12"
        >
          <div className="col-span-1 md:col-span-4">
            <span className="font-mono text-[0.8rem] text-t-surface">
              {contact.displayName ?? contact.contactName ?? contact.legalName}
            </span>
          </div>
          <div className="col-span-1 md:col-span-4">
            <span className="font-mono text-[0.75rem] text-t-surface/65">
              {contact.email ?? '---'}
            </span>
          </div>
          <div className="col-span-2 hidden md:block">
            <span className="font-mono text-[0.7rem] text-t-surface/55">
              {contact.defaultCurrency ?? '---'}
            </span>
          </div>
          <div className="col-span-2 hidden md:block">
            <span className="font-mono text-[0.7rem] text-t-surface/55">
              {contact.taxId ?? '---'}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

/** The contacts: search, the list, and paging. */
export function ContactsTab({ contacts }: { contacts: ReturnType<typeof useContacts> }) {
  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          placeholder="search contacts..."
          value={contacts.contactSearch}
          onChange={(e) => contacts.setContactSearch(e.target.value)}
          className="flex-1 border border-t-surface/20 bg-transparent px-4 py-2.5 font-mono text-[0.75rem] text-t-surface placeholder:text-t-surface/35 focus:border-t-accent/50 focus:outline-none"
        />
        <div className="flex items-center px-2 font-mono text-[0.7rem] text-t-surface/45">
          {contacts.meta?.itemsCount ?? '---'} contacts
        </div>
      </div>

      <ErrorNote message={contacts.error} />
      {contacts.loading && <LoadingNote what="contacts" />}
      {!contacts.loading && contacts.shown.length === 0 && (
        <EmptyNote>no contacts found.</EmptyNote>
      )}
      {!contacts.loading && contacts.shown.length > 0 && <ContactsTable contacts={contacts} />}

      <Pager meta={contacts.meta} page={contacts.page} onPage={contacts.goToPage} />
    </div>
  )
}
