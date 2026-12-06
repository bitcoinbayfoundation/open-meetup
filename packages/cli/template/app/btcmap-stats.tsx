'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { BTCMAP_RADIUS_KM, fetchBTCMapPlaces } from '@/hooks/use-btcmap'
import { getCategory } from './map/categories'

// Top categories to show (in display order)
const DISPLAY_CATEGORIES = ['food & drink', 'health', 'services', 'retail', 'technology']

interface CategoryCount {
  label: string
  count: string
}

export default function BTCMapStats({ lat, lng }: { lat: number; lng: number }) {
  const [categories, setCategories] = useState<CategoryCount[]>([
    ...DISPLAY_CATEGORIES.map((c) => ({ label: c, count: '-' })),
    { label: '& more', count: '-' },
  ])
  const [fetched, setFetched] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (fetched) return

    async function fetchStats() {
      try {
        const places = await fetchBTCMapPlaces({ lat, lon: lng, radius_km: BTCMAP_RADIUS_KM })

        const counts = new Map<string, number>()
        for (const p of places) {
          const cat = getCategory(p.icon)
          counts.set(cat, (counts.get(cat) ?? 0) + 1)
        }

        const displayed = DISPLAY_CATEGORIES.map((c) => {
          const count = counts.get(c) ?? 0
          return { label: c, count: count > 0 ? `${count}+` : '0' }
        })

        const displayedTotal = DISPLAY_CATEGORIES.reduce((sum, c) => sum + (counts.get(c) ?? 0), 0)
        const remaining = places.length - displayedTotal

        displayed.push({
          label: '& more',
          count: remaining > 0 ? `${remaining}+` : '...',
        })

        setCategories(displayed)
      } catch {
        // Leave as dashes
      } finally {
        setFetched(true)
      }
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect()
          void fetchStats()
        }
      },
      { rootMargin: '200px' },
    )

    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [fetched, lat, lng])

  return (
    <div ref={ref} className="grid grid-cols-3 gap-3">
      {categories.map((cat) => (
        <Link
          key={cat.label}
          href="/map"
          className="group border-l-4 border-l-t-accent bg-t-white p-5 transition-transform duration-300 hover:translate-x-1"
        >
          <span className="mb-1 block font-mono text-[clamp(1.2rem,2vw,1.6rem)] leading-none font-bold text-t-dark">
            {cat.count}
          </span>
          <span className="font-mono text-[0.65rem] text-t-dark/50 lowercase">{cat.label}</span>
        </Link>
      ))}
    </div>
  )
}
