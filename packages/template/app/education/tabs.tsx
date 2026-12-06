'use client'

import { useState } from 'react'
import Image from 'next/image'
import { hasText } from '@/lib/text'

type ResourceCategory = 'documentaries' | 'books' | 'articles' | 'websites' | 'podcasts'

interface ResourceTag {
  id: string
  name: string
  slug: string
}

interface Resource {
  id: string
  title: string
  slug: string
  url: string
  description: string
  author: string | null
  image: string | null
  featured: boolean
  tags: ResourceTag[]
}

interface Props {
  tabs: ResourceCategory[]
  tabLabels: Record<ResourceCategory, string>
  resources: Record<string, Resource[]>
}

export default function EducationTabs({ tabs, tabLabels, resources }: Props) {
  const [activeTab, setActiveTab] = useState<ResourceCategory>(tabs[0])

  const currentResources = resources[activeTab] ?? []

  return (
    <div>
      {/* Tab buttons */}
      <div className="mb-12 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`border px-4 py-2 font-mono text-[0.75rem] lowercase transition-colors ${
              activeTab === tab
                ? 'border-t-accent bg-t-accent/5 text-t-accent'
                : 'border-t-surface/15 text-t-surface/50 hover:border-t-surface/30 hover:text-t-surface'
            }`}
          >
            {tabLabels[tab]}
            <span className="ml-2 text-[0.6rem] opacity-80">{(resources[tab] ?? []).length}</span>
          </button>
        ))}
      </div>

      {/* Resource sections — same style as the original getonbtc component */}
      {currentResources.map((resource, i) => (
        <div
          key={resource.id}
          className={`${i > 0 ? 'mt-20' : ''} border-t border-t-surface/10 pt-12`}
        >
          <p className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
            <span className="text-t-accent">$</span> ./{resource.slug} --open
          </p>

          {hasText(resource.image) && (
            <div className="mb-8 max-w-md overflow-hidden border border-t-surface/10">
              <Image
                src={resource.image}
                alt={resource.title}
                width={448}
                height={252}
                unoptimized
                className="w-full object-cover"
              />
            </div>
          )}

          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h2 className="font-mono text-[clamp(1.8rem,4vw,3rem)] leading-[0.9] font-bold tracking-[-0.02em] text-t-surface lowercase">
              {resource.title}
              <span className="text-t-accent">.</span>
            </h2>
            {resource.featured && <span className="font-mono text-[0.6rem] text-t-warm">★</span>}
          </div>

          {(hasText(resource.author) || resource.tags.length > 0) && (
            <div className="mb-6 flex flex-wrap items-center gap-3">
              {hasText(resource.author) && (
                <span className="font-mono text-[0.75rem] text-t-surface/40">
                  by {resource.author}
                </span>
              )}
              {resource.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="border border-t-accent/25 px-1.5 py-0.5 font-mono text-[0.55rem] text-t-accent/70"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          )}

          {hasText(resource.description) && (
            <p className="mb-8 max-w-[44ch] font-sans text-[clamp(0.92rem,1.1vw,1.05rem)] leading-[1.7] text-t-surface/60">
              {resource.description}
            </p>
          )}

          <div>
            <a
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-t-accent px-10 py-4 font-mono text-[0.78rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
            >
              check it out
            </a>
          </div>
        </div>
      ))}
    </div>
  )
}
