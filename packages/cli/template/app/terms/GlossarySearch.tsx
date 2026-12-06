'use client'

import { useState, useMemo } from 'react'
import { glossaryData, type Category } from './data'

function CategorySection({ category }: { category: Category }) {
  return (
    <section id={category.id} className="mb-16">
      {/* Category Header */}
      <div className="mb-8 border-l-2 border-t-accent/40 pl-6">
        <h2 className="mb-2 font-mono text-[clamp(1.4rem,2.5vw,2rem)] font-bold tracking-tight text-t-surface lowercase">
          {category.name}
        </h2>
        <p className="font-sans text-[0.9rem] text-t-surface/50">{category.description}</p>
      </div>

      {/* Terms Table */}
      <div className="border border-t-surface/10">
        {category.terms.map((item, index: number) => (
          <div
            key={item.term}
            className={`grid grid-cols-1 gap-2 p-4 lg:grid-cols-[200px_1fr] lg:gap-6 lg:p-5 ${
              index !== category.terms.length - 1 ? 'border-b border-t-surface/8' : ''
            }`}
          >
            <div className="font-mono text-[0.85rem] font-semibold text-t-accent">{item.term}</div>
            <div className="font-sans text-[clamp(0.88rem,1vw,0.95rem)] leading-[1.7] text-t-surface/70">
              {item.definition}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function GlossarySearch() {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)

  // Filter terms based on search and category
  const filteredData = useMemo(() => {
    const query = searchQuery.toLowerCase().trim()

    return glossaryData.flatMap((category: Category): Category[] => {
      if (activeCategory !== null && activeCategory !== category.id) return []

      const filteredTerms = category.terms.filter(
        (item) =>
          item.term.toLowerCase().includes(query) || item.definition.toLowerCase().includes(query),
      )
      if (filteredTerms.length === 0) return []

      return [{ ...category, terms: filteredTerms }]
    })
  }, [searchQuery, activeCategory])

  // Get total term count
  const totalTerms = glossaryData.reduce((sum: number, cat: Category) => sum + cat.terms.length, 0)
  const filteredCount = filteredData.reduce(
    (sum: number, cat: Category) => sum + cat.terms.length,
    0,
  )

  return (
    <>
      {/* Search and Filter */}
      <div className="mb-12 flex flex-col gap-4 sm:flex-row">
        {/* Search */}
        <div className="relative max-w-md flex-1">
          <input
            type="text"
            placeholder="Search terms..."
            value={searchQuery}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
            className="w-full border border-t-surface/15 bg-t-surface/5 px-4 py-3 pl-10 font-mono text-[0.8rem] text-t-surface transition-colors placeholder:text-t-surface/30 focus:border-t-accent focus:outline-none"
          />
          <svg
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-t-surface/40"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveCategory(null)}
            className={`border px-3 py-2 font-mono text-[0.7rem] transition-all ${
              activeCategory === null
                ? 'border-t-accent bg-t-accent text-t-dark'
                : 'border-t-surface/20 bg-transparent text-t-surface/60 hover:border-t-accent/40'
            }`}
          >
            All ({totalTerms})
          </button>
          {glossaryData.map((cat: Category) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`border px-3 py-2 font-mono text-[0.7rem] transition-all ${
                activeCategory === cat.id
                  ? 'border-t-accent bg-t-accent text-t-dark'
                  : 'border-t-surface/20 bg-transparent text-t-surface/60 hover:border-t-accent/40'
              }`}
            >
              {cat.name} ({cat.terms.length})
            </button>
          ))}
        </div>
      </div>

      {/* Results count */}
      {searchQuery !== '' && (
        <p className="mb-8 font-mono text-[0.7rem] text-t-surface/50">
          {filteredCount} result{filteredCount !== 1 ? 's' : ''} for &quot;{searchQuery}&quot;
        </p>
      )}

      {/* No results */}
      {filteredCount === 0 && (
        <div className="py-16 text-center">
          <p className="font-mono text-[0.9rem] text-t-surface/50">
            No terms found matching &quot;{searchQuery}&quot;
          </p>
        </div>
      )}

      {/* Render filtered results */}
      {filteredData.map((category: Category) => (
        <CategorySection key={category.id} category={category} />
      ))}
    </>
  )
}
