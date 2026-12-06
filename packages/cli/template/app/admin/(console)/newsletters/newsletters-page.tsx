'use client'

import { useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import type { Newsletter } from '@/lib/newsletters'
import NewsletterList from './newsletter-list'

const Subscribers = dynamic(() => import('./subscribers'), { ssr: false })

type Tab = 'newsletters' | 'subscribers'

export default function NewslettersPage({
  newsletters,
  notice,
}: {
  newsletters: Newsletter[]
  /** Shown above the tabs when sending isn't set up. */
  notice: ReactNode
}) {
  const [tab, setTab] = useState<Tab>('newsletters')

  return (
    <main className="flex-1 bg-t-dark py-8 lg:py-10">
      <div className="mx-auto max-w-[900px] px-6 lg:px-12">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span> ls newsletters/
        </div>

        <div className="mb-6 flex items-baseline justify-between">
          <h1 className="font-mono text-3xl font-bold text-t-surface">
            Newsletters<span className="text-t-accent">.</span>
          </h1>
        </div>

        {notice}

        {/* Tabs */}
        <div className="mb-8 flex gap-1 border-b border-t-surface/10">
          {(['newsletters', 'subscribers'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`-mb-px border-b-2 px-4 py-2.5 font-mono text-[0.72rem] lowercase transition-colors ${
                tab === t
                  ? 'border-t-accent text-t-accent'
                  : 'border-transparent text-t-surface/50 hover:text-t-surface'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'newsletters' && <NewsletterList newsletters={newsletters} />}
        {tab === 'subscribers' && <Subscribers />}
      </div>
    </main>
  )
}
