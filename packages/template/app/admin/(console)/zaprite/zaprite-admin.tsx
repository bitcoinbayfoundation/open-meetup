'use client'

import { useState } from 'react'
import { ContactsTab, OrdersTab } from './zaprite-tabs'
import { SummaryPanel } from './summary-panel'
import { useContacts, useOrders, useSummary } from './zaprite-data'

type TabId = 'orders' | 'contacts'

const TABS: readonly TabId[] = ['orders', 'contacts']

export default function ZapriteAdmin() {
  const [activeTab, setActiveTab] = useState<TabId>('orders')
  const orders = useOrders()
  const contacts = useContacts()
  const { summary, loading: summaryLoading } = useSummary()

  // Contacts load the first time their tab opens
  function selectTab(tab: TabId) {
    setActiveTab(tab)
    if (tab === 'contacts') contacts.loadOnce()
  }

  return (
    <main className="scanlines flex-1 bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 py-8 lg:px-12 lg:py-10">
        {/* Terminal prompt */}
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/65">
          <span className="text-t-accent">$</span>{' '}
          <span className="text-t-surface/70">cat /var/log/zaprite</span>
        </div>

        <h1 className="mb-12 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          zaprite<span className="glow text-t-accent">.</span>
        </h1>

        {/* Tabs */}
        <div className="mb-10 flex gap-1">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => selectTab(tab)}
              className={`cursor-pointer border px-5 py-2.5 font-mono text-[0.72rem] lowercase transition-colors ${
                activeTab === tab
                  ? 'border-t-accent bg-t-accent/5 text-t-accent'
                  : 'border-t-surface/20 text-t-surface/55 hover:border-t-surface/40 hover:text-t-surface/80'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === 'orders' && (
          <OrdersTab
            orders={orders}
            summary={
              <SummaryPanel
                summary={summary}
                loading={summaryLoading}
                statusFilter={orders.statusFilter}
                onStatus={orders.setStatus}
              />
            }
          />
        )}
        {activeTab === 'contacts' && <ContactsTab contacts={contacts} />}
      </div>
    </main>
  )
}
