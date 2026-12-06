'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import Image from 'next/image'
import { BTCMAP_RADIUS_KM, useBTCMap } from '@/hooks/use-btcmap'
import { hasText } from '@/lib/text'
import type { BTCMapPlace } from '@/types/btcmap'
import dynamic from 'next/dynamic'
import { getCategory } from './categories'
import { PlaceFields, Verified, googleMapsUrl } from './place-fields'

const MapView = dynamic(() => import('./map-view'), { ssr: false })

/** Without a Maps key the page is the list alone; the map view needs Google Maps. */
const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

interface BitcoinMapProps {
  city: string
  areaDescription: string
  mapCenter?: { lat: number; lng: number }
}

// Default to geographic center of US if no mapCenter configured
const DEFAULT_CENTER = { lat: 39.8283, lng: -98.5795 }

type Category = { name: string; count: number }

/** The page's categories with how many places each has, biggest first. */
function categoriesOf(places: BTCMapPlace[]): Category[] {
  const counts = new Map<string, number>()
  for (const p of places) {
    const cat = getCategory(p.icon)
    counts.set(cat, (counts.get(cat) ?? 0) + 1)
  }
  return [...counts].toSorted((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }))
}

function matchesSearch(p: BTCMapPlace, q: string): boolean {
  return (
    p.name.toLowerCase().includes(q) ||
    p.address.toLowerCase().includes(q) ||
    (p.description?.toLowerCase().includes(q) ?? false)
  )
}

/** The count line above the list: loading, unavailable, or how many places match. */
function ListHeading({
  loading,
  error,
  count,
  activeCategory,
}: {
  loading: boolean
  error: Error | null
  count: number
  activeCategory: string | null
}) {
  if (loading) return <span className="animate-pulse">loading...</span>
  if (error) return <>locations unavailable</>
  return (
    <>
      {count} locations accepting bitcoin
      {activeCategory !== null ? ` in ${activeCategory}` : ''}
      <span className="text-t-accent">.</span>
    </>
  )
}

const ACTIVE_OPTION = 'bg-t-accent/10 text-t-accent'
const IDLE_OPTION = 'text-t-surface/65 hover:bg-t-surface/5 hover:text-t-accent'

/** The category picker on a phone: one button that opens a list. */
function CategoryDropdown({
  categories,
  total,
  activeCategory,
  onSelect,
}: {
  categories: Category[]
  total: number
  activeCategory: string | null
  onSelect: (category: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) {
        setOpen(false)
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [open])

  const choose = (category: string | null) => {
    onSelect(category)
    setOpen(false)
  }

  return (
    <div ref={ref} className="relative mb-6 sm:hidden">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center justify-between border border-t-surface/20 bg-t-surface/5 px-4 py-3 text-left font-mono text-sm text-t-surface transition-colors"
      >
        <span>
          {activeCategory !== null
            ? `${activeCategory} (${categories.find((c) => c.name === activeCategory)?.count ?? 0})`
            : `all categories (${total})`}
        </span>
        <span className="text-[0.5rem] text-t-surface/45">▼</span>
      </button>
      {open && (
        <div className="absolute top-full right-0 left-0 z-30 mt-1 max-h-[60vh] overflow-y-auto border border-t-surface/25 bg-t-dark shadow-lg">
          <button
            onClick={() => choose(null)}
            className={`w-full cursor-pointer px-4 py-3 text-left font-mono text-[0.8rem] transition-colors ${
              activeCategory === null ? ACTIVE_OPTION : IDLE_OPTION
            }`}
          >
            all categories ({total})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.name}
              onClick={() => choose(cat.name)}
              className={`w-full cursor-pointer px-4 py-3 text-left font-mono text-[0.8rem] transition-colors ${
                activeCategory === cat.name ? ACTIVE_OPTION : IDLE_OPTION
              }`}
            >
              {cat.name} ({cat.count})
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const ACTIVE_PILL = 'border-t-accent bg-t-accent/10 text-t-accent'
const IDLE_PILL =
  'border-t-surface/20 text-t-surface/55 hover:border-t-accent/40 hover:text-t-accent'

/** The category picker on a wide screen: one button per category. */
function CategoryButtons({
  categories,
  total,
  activeCategory,
  onSelect,
}: {
  categories: Category[]
  total: number
  activeCategory: string | null
  onSelect: (category: string | null) => void
}) {
  return (
    <div className="mb-6 hidden flex-wrap gap-2 sm:flex">
      <button
        onClick={() => onSelect(null)}
        className={`cursor-pointer border px-3 py-1.5 font-mono text-[0.65rem] lowercase transition-colors ${
          activeCategory === null ? ACTIVE_PILL : IDLE_PILL
        }`}
      >
        all ({total})
      </button>
      {categories.map((cat) => (
        <button
          key={cat.name}
          onClick={() => onSelect(activeCategory === cat.name ? null : cat.name)}
          className={`cursor-pointer border px-3 py-1.5 font-mono text-[0.65rem] lowercase transition-colors ${
            activeCategory === cat.name ? ACTIVE_PILL : IDLE_PILL
          }`}
        >
          {cat.name} ({cat.count})
        </button>
      ))}
    </div>
  )
}

/** The place cards, or why there are none. */
function LocationList({
  places,
  loading,
  error,
  expandedId,
  onToggle,
}: {
  places: BTCMapPlace[]
  loading: boolean
  error: Error | null
  expandedId: number | null
  onToggle: (id: number) => void
}) {
  if (error) {
    return (
      <p role="alert" className="py-8 font-mono text-[0.8rem] text-t-surface/70">
        We couldn&apos;t load bitcoin locations. Please refresh the page to try again.
      </p>
    )
  }
  if (loading) {
    return (
      <p className="animate-pulse py-8 text-center font-mono text-[0.8rem] text-t-surface/45">
        loading bitcoin locations...
      </p>
    )
  }
  if (places.length === 0) {
    return (
      <p className="py-8 text-center font-mono text-[0.8rem] text-t-surface/45">
        no locations match your search.
      </p>
    )
  }
  return (
    <div className="space-y-2">
      {places.map((place) => (
        <PlaceCard
          key={place.id}
          place={place}
          isExpanded={expandedId === place.id}
          onToggle={() => onToggle(place.id)}
        />
      ))}
    </div>
  )
}

function Attribution() {
  return (
    <div className="mt-16 border border-t-surface/15 p-8 lg:p-10">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <a href="https://btcmap.org" target="_blank" rel="noopener noreferrer" className="shrink-0">
          <Image
            src="/brand/btcmap.svg"
            alt="BTC Map"
            width={267}
            height={344}
            className="h-10 w-auto opacity-80 transition-opacity hover:opacity-100"
          />
        </a>
        <div>
          <p className="mb-3 font-sans text-[0.9rem] leading-relaxed text-t-surface/70">
            Location data powered by{' '}
            <a
              href="https://btcmap.org"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-t-accent transition-colors hover:text-t-surface"
            >
              BTC Map
            </a>{' '}
            — an open-source project mapping Bitcoin-accepting businesses worldwide. Thank you to
            the BTC Map community for maintaining this incredible resource for the Bitcoin
            ecosystem.
          </p>
          <a
            href="https://btcmap.org"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-[0.7rem] text-t-surface/50 lowercase transition-colors hover:text-t-accent"
          >
            visit btcmap.org →
          </a>
        </div>
      </div>
    </div>
  )
}

function PageIntro({ city, areaDescription }: { city: string; areaDescription: string }) {
  return (
    <>
      {/* Page header */}
      <div className="mb-6 font-mono text-[0.65rem] text-t-surface/50">
        <span className="text-t-accent">$</span>{' '}
        <span className="text-t-surface/70">
          btcmap --locate --radius {BTCMAP_RADIUS_KM}km --center &quot;{city.toLowerCase()}&quot;
        </span>
      </div>

      <h1 className="mb-6 font-mono text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold tracking-[-0.03em] text-t-surface lowercase">
        bitcoin map<span className="glow text-t-accent">.</span>
      </h1>

      <p className="mb-16 max-w-2xl text-lg leading-relaxed text-t-surface/60">
        Find Bitcoin-accepting merchants, ATMs, and services in {areaDescription}. Powered by{' '}
        <a
          href="https://btcmap.org"
          target="_blank"
          rel="noopener noreferrer"
          className="text-t-accent underline underline-offset-2 transition-colors hover:text-t-surface"
        >
          BTC Map
        </a>
        .
      </p>
    </>
  )
}

export default function BitcoinMap({ city, areaDescription, mapCenter }: BitcoinMapProps) {
  const center = mapCenter ?? DEFAULT_CENTER
  const { places, loading, error } = useBTCMap({
    lat: center.lat,
    lon: center.lng,
    radius_km: BTCMAP_RADIUS_KM,
  })

  const [showMap, setShowMap] = useState(false)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)

  const categories = useMemo(() => categoriesOf(places), [places])

  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return places.filter((p) => {
      if (activeCategory !== null && getCategory(p.icon) !== activeCategory) return false
      return search === '' || matchesSearch(p, q)
    })
  }, [places, search, activeCategory])

  const selectCategory = (category: string | null) => {
    setActiveCategory(category)
    setExpandedId(null)
  }

  // Fullscreen map overlay
  if (showMap && hasText(googleMapsApiKey)) {
    return (
      <MapView
        apiKey={googleMapsApiKey}
        places={filtered}
        onClose={() => setShowMap(false)}
        loading={loading}
        center={center}
      />
    )
  }

  // List view — normal page flow
  return (
    <main className="scanlines min-h-screen bg-t-dark">
      <div className="mx-auto max-w-[1400px] px-6 pt-32 pb-24 lg:px-12 lg:pt-44 lg:pb-36">
        <PageIntro city={city} areaDescription={areaDescription} />

        {/* Section heading */}
        <div className="mb-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <h2 className="min-w-0 font-mono text-xl font-bold text-t-surface lowercase">
            <ListHeading
              loading={loading}
              error={error}
              count={filtered.length}
              activeCategory={activeCategory}
            />
          </h2>
          <div className="hidden flex-1 border-t border-t-surface/10 sm:block" />
          {hasText(googleMapsApiKey) && (
            <button
              onClick={() => setShowMap(true)}
              disabled={loading || error !== null}
              className="shrink-0 cursor-pointer bg-t-accent px-8 py-3 font-mono text-[0.75rem] font-semibold tracking-[0.06em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark disabled:opacity-50"
            >
              → show map
            </button>
          )}
        </div>

        {/* Search */}
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setExpandedId(null)
          }}
          placeholder="search locations..."
          aria-label="Search bitcoin locations"
          className="mb-4 w-full border border-t-surface/20 bg-t-surface/5 px-4 py-3 font-mono text-sm text-t-surface transition-colors placeholder:text-t-surface/30 focus:border-t-accent focus:outline-none"
        />

        {/* Category filters — custom dropdown on mobile, buttons on desktop */}
        <CategoryDropdown
          categories={categories}
          total={places.length}
          activeCategory={activeCategory}
          onSelect={selectCategory}
        />
        <CategoryButtons
          categories={categories}
          total={places.length}
          activeCategory={activeCategory}
          onSelect={selectCategory}
        />

        {/* Location list */}
        <LocationList
          places={filtered}
          loading={loading}
          error={error}
          expandedId={expandedId}
          onToggle={(id) => setExpandedId(expandedId === id ? null : id)}
        />

        {/* BTC Map attribution */}
        <Attribution />
      </div>
    </main>
  )
}

// Expandable place card
function PlaceCard({
  place,
  isExpanded,
  onToggle,
}: {
  place: BTCMapPlace
  isExpanded: boolean
  onToggle: () => void
}) {
  const category = getCategory(place.icon)
  return (
    <div
      className={`border transition-colors ${
        isExpanded
          ? 'border-t-accent/40 bg-t-accent/5'
          : 'border-t-surface/15 hover:border-t-surface/30'
      }`}
    >
      <button onClick={onToggle} className="group w-full cursor-pointer p-4 text-left">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-2">
              <p
                className={`truncate font-mono text-[0.8rem] font-semibold transition-colors ${
                  isExpanded ? 'text-t-accent' : 'text-t-surface group-hover:text-t-accent'
                }`}
              >
                {place.name}
              </p>
              <span className="shrink-0 border border-t-surface/20 px-2 py-0.5 font-mono text-[0.55rem] text-t-surface/45">
                {category}
              </span>
            </div>
            {!isExpanded && hasText(place.address) && (
              <p className="truncate font-mono text-[0.65rem] text-t-surface/50">{place.address}</p>
            )}
          </div>
          <span
            className={`shrink-0 font-mono text-[0.7rem] transition-colors ${
              isExpanded ? 'text-t-accent' : 'text-t-surface/30 group-hover:text-t-accent'
            }`}
          >
            {isExpanded ? '−' : '+'}
          </span>
        </div>
      </button>

      {isExpanded && (
        <div className="space-y-4 px-4 pb-5">
          {hasText(place.description) && (
            <p className="font-sans text-[0.85rem] leading-relaxed text-t-surface/70">
              {place.description}
            </p>
          )}

          <PlaceFields place={place} />

          {hasText(place.verified_at) && (
            <div className="flex items-center gap-2">
              <Verified at={place.verified_at} />
            </div>
          )}

          <a
            href={googleMapsUrl(place)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block cursor-pointer bg-t-accent px-5 py-2.5 font-mono text-[0.72rem] font-semibold tracking-[0.04em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
          >
            open in google maps →
          </a>
        </div>
      )}
    </div>
  )
}
