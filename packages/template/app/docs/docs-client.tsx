'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { hasText } from '@/lib/text'

interface DocTab {
  slug: string
  title: string
  content: string
}

export interface DocGroup {
  /** Shown before the group's tabs; null for the main group. */
  label: string | null
  tabs: DocTab[]
}

export default function DocsClient({
  groups,
  initialSlug,
}: {
  groups: DocGroup[]
  initialSlug: string
}) {
  const [activeSlug, setActiveSlug] = useState(initialSlug)
  const tabs = groups.flatMap((g) => g.tabs)
  const activeTab = tabs.find((t) => t.slug === activeSlug) ?? tabs[0]

  function setTab(slug: string) {
    setActiveSlug(slug)
    const url = new URL(window.location.href)
    url.searchParams.set('tab', slug)
    window.history.replaceState({}, '', url.toString())
  }

  return (
    <main className="min-h-screen bg-t-dark">
      <div className="mx-auto max-w-[1200px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44">
        <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
          <span className="text-t-accent">$</span> man open-meetup
        </div>
        <h1 className="mb-12 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
          docs<span className="glow text-t-accent">.</span>
        </h1>

        <div className="mb-8 space-y-4">
          {groups.map((group) => (
            <div key={group.label ?? 'main'} className="flex flex-wrap gap-2">
              {group.label !== null && (
                <span className="mr-2 self-center font-mono text-[0.6rem] tracking-widest text-t-surface/30 uppercase">
                  {group.label}
                </span>
              )}
              {group.tabs.map((tab) => (
                <button
                  key={tab.slug}
                  type="button"
                  onClick={() => setTab(tab.slug)}
                  className={`cursor-pointer border px-4 py-2 font-mono text-[0.72rem] lowercase transition-colors ${
                    activeSlug === tab.slug
                      ? 'border-t-accent bg-t-accent/10 text-t-accent'
                      : 'border-t-surface/20 text-t-surface/55 hover:border-t-accent/40 hover:text-t-accent'
                  }`}
                >
                  {tab.title}
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="border border-t-surface/10 bg-t-dark-alt p-8 lg:p-12">
          {hasText(activeTab.content) ? (
            <div className="prose-dark max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{activeTab.content}</ReactMarkdown>
            </div>
          ) : (
            <p className="font-mono text-t-surface/40">No documentation found for this section.</p>
          )}
        </div>
      </div>
    </main>
  )
}
