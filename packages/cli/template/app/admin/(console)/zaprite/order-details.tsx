import type { ReactNode } from 'react'
import { hasText } from '@/lib/text'
import {
  formatAmount,
  formatDateTime,
  isBtcMethod,
  methodLabel,
  statusColor,
} from './zaprite-format'
import type { Order, Transaction } from './zaprite-types'

function DetailSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 font-mono text-[0.55rem] tracking-wider text-t-surface/40 uppercase">
        {label}
      </p>
      {children}
    </div>
  )
}

function CustomerSection({ order }: { order: Order }) {
  const { name, email, phone, company, address, note } = order.customerData
  if (!hasText(name) && !hasText(email) && !hasText(phone)) return null
  return (
    <DetailSection label="customer">
      <div className="space-y-1">
        {hasText(name) && <p className="font-mono text-[0.8rem] text-t-surface">{name}</p>}
        {hasText(email) && <p className="font-mono text-[0.75rem] text-t-surface/65">{email}</p>}
        {hasText(phone) && <p className="font-mono text-[0.75rem] text-t-surface/55">{phone}</p>}
        {hasText(company) && (
          <p className="font-mono text-[0.75rem] text-t-surface/55">{company}</p>
        )}
        {address !== null && (
          <p className="font-mono text-[0.7rem] text-t-surface/45">
            {[address.line1, address.line2, address.city, address.state, address.zipCode]
              .filter(Boolean)
              .join(', ')}
          </p>
        )}
        {hasText(note) && (
          <p className="font-mono text-[0.7rem] text-t-surface/45 italic">&quot;{note}&quot;</p>
        )}
      </div>
    </DetailSection>
  )
}

function ContactSection({ order }: { order: Order }) {
  const { contact } = order
  if (contact === null || hasText(order.customerData.name)) return null
  return (
    <DetailSection label="contact">
      <p className="font-mono text-[0.8rem] text-t-surface">
        {contact.displayName ?? contact.contactName ?? contact.legalName}
      </p>
      {hasText(contact.email) && (
        <p className="font-mono text-[0.75rem] text-t-surface/65">{contact.email}</p>
      )}
    </DetailSection>
  )
}

function transactionKey(tx: Transaction): string {
  return tx.id ?? [tx.method, tx.date ?? '', tx.amount].join(':')
}

function TransactionsSection({ transactions }: { transactions: Transaction[] }) {
  if (transactions.length === 0) return null
  return (
    <DetailSection label="transactions">
      <div className="space-y-2">
        {transactions.map((tx) => (
          <div key={transactionKey(tx)} className="flex flex-wrap items-center gap-3">
            <span
              className={`border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${statusColor(tx.status)}`}
            >
              {tx.status.toLowerCase()}
            </span>
            <span className="font-mono text-[0.8rem] font-semibold text-t-surface">
              {formatAmount(tx.amount, tx.currency)}
            </span>
            <span
              className={`font-mono text-[0.7rem] ${isBtcMethod(tx.method) ? 'text-t-accent' : 'text-t-surface/55'}`}
            >
              {methodLabel(tx.method)}
            </span>
            <span className="font-mono text-[0.65rem] text-t-surface/40">
              {formatDateTime(tx.date)}
            </span>
            {hasText(tx.externalRef) && (
              <span className="max-w-[200px] truncate font-mono text-[0.6rem] text-t-surface/35">
                ref: {tx.externalRef}
              </span>
            )}
          </div>
        ))}
      </div>
    </DetailSection>
  )
}

function InvoiceSection({ order }: { order: Order }) {
  const { invoice } = order
  if (invoice === null) return null
  return (
    <DetailSection label="invoice">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[0.8rem] text-t-surface">#{invoice.number}</span>
          {hasText(invoice.title) && (
            <span className="font-mono text-[0.75rem] text-t-surface/55">{invoice.title}</span>
          )}
          <span
            className={`border px-2 py-0.5 font-mono text-[0.6rem] lowercase ${statusColor(invoice.status)}`}
          >
            {invoice.status.toLowerCase()}
          </span>
        </div>
        {invoice.lineItems.length > 0 && (
          <div className="mt-2 space-y-1">
            {invoice.lineItems.map((item) => (
              <div key={item.id} className="flex items-center gap-3 font-mono text-[0.72rem]">
                <span className="text-t-surface/70">{item.name}</span>
                <span className="text-t-surface/45">× {item.quantity}</span>
                <span className="text-t-surface/65">
                  {formatAmount(item.unitPrice, order.currency)}
                </span>
              </div>
            ))}
          </div>
        )}
        <a
          href={invoice.publicUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block font-mono text-[0.68rem] text-t-accent transition-colors hover:text-t-surface"
        >
          view invoice →
        </a>
      </div>
    </DetailSection>
  )
}

function ItemsSection({ order }: { order: Order }) {
  if (order.orderItems.length === 0) return null
  return (
    <DetailSection label="items">
      <div className="space-y-1">
        {order.orderItems.map((item) => (
          <div key={item.id} className="flex items-center gap-3">
            <span className="font-mono text-[0.75rem] text-t-surface/70">
              {item.label ?? item.paymentLinkItem?.title ?? 'item'}
            </span>
            <span className="font-mono text-[0.7rem] text-t-surface/45">× {item.quantity}</span>
          </div>
        ))}
      </div>
    </DetailSection>
  )
}

function TicketsAndTags({ order }: { order: Order }) {
  return (
    <>
      {order.eventTickets.length > 0 && (
        <DetailSection label="tickets">
          <div className="space-y-1">
            {order.eventTickets.map((ticket) => (
              <p key={ticket.id} className="font-mono text-[0.75rem] text-t-surface/70">
                {ticket.paymentLinkItem.title ?? ticket.id}
              </p>
            ))}
          </div>
        </DetailSection>
      )}
      {order.tags.length > 0 && (
        <DetailSection label="tags">
          <div className="flex flex-wrap gap-2">
            {order.tags.map((tag) => (
              <span
                key={tag}
                className="border border-t-surface/20 px-2 py-0.5 font-mono text-[0.6rem] text-t-surface/55"
              >
                {tag}
              </span>
            ))}
          </div>
        </DetailSection>
      )}
    </>
  )
}

const linkClass = 'font-mono text-[0.68rem] text-t-accent transition-colors hover:text-t-surface'

function LinksAndMetadata({ order }: { order: Order }) {
  return (
    <>
      <DetailSection label="links">
        <div className="flex flex-wrap gap-4">
          <a
            href={order.checkoutUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            checkout →
          </a>
          {hasText(order.receiptPdfUrl) && (
            <a
              href={order.receiptPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              receipt pdf →
            </a>
          )}
        </div>
      </DetailSection>

      {Object.keys(order.metadata).length > 0 && (
        <DetailSection label="metadata">
          <div className="space-y-1">
            {Object.entries(order.metadata).map(([k, v]) => (
              <p key={k} className="font-mono text-[0.7rem] text-t-surface/55">
                <span className="text-t-surface/40">{k}:</span> {v}
              </p>
            ))}
          </div>
        </DetailSection>
      )}
    </>
  )
}

/** What an expanded order row shows. */
export function OrderDetails({ order }: { order: Order }) {
  return (
    <div className="border-b border-t-surface/10 bg-t-surface/[0.02] px-4 py-5">
      <div className="ml-4 space-y-5 border-l-2 border-t-accent pl-5">
        <CustomerSection order={order} />
        <ContactSection order={order} />
        <TransactionsSection transactions={order.transactions} />
        <InvoiceSection order={order} />
        <ItemsSection order={order} />
        <TicketsAndTags order={order} />
        <LinksAndMetadata order={order} />

        {/* Order ID */}
        <div className="pt-2">
          <p className="font-mono text-[0.6rem] text-t-surface/30">
            id: {order.id}
            {hasText(order.externalUniqId) && ` | ext: ${order.externalUniqId}`}
          </p>
        </div>
      </div>
    </div>
  )
}
