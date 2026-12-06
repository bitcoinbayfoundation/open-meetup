'use client'

import { memo, useState } from 'react'
import { GoogleMap, useJsApiLoader, Marker } from '@react-google-maps/api'
import type { BTCMapPlace } from '@/types/btcmap'
import { hasText } from '@/lib/text'
import { getCategory } from './categories'
import { PlaceFields, Verified, googleMapsUrl } from './place-fields'

const containerStyle = { width: '100%', height: '100%' }

const mapStyles = [
  { elementType: 'geometry', stylers: [{ color: '#1a1a2e' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1a1a2e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8a8a9a' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2a2a3e' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#6a6a7a' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0e0e1a' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#4a4a5a' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#22223a' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#6a6a7a' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#22223a' }] },
]

function TopBar({ count, onClose }: { count: number; onClose: () => void }) {
  return (
    <div className="pointer-events-none absolute top-[72px] right-0 left-0 z-10">
      <div className="mx-auto flex max-w-[1400px] items-start justify-between gap-2 px-3 pt-3 sm:items-center sm:px-6 sm:pt-4 lg:px-12">
        <div className="pointer-events-auto min-w-0 shrink border border-t-surface/20 bg-t-dark/90 px-3 py-2 backdrop-blur-sm sm:px-5 sm:py-3">
          <div className="mb-0.5 truncate font-mono text-[0.5rem] text-t-surface/50 sm:mb-1 sm:text-[0.6rem]">
            <span className="text-t-accent">$</span> btcmap --locate
          </div>
          <h1 className="font-mono text-sm font-bold tracking-tight text-t-surface lowercase sm:text-lg">
            bitcoin map<span className="text-t-accent">.</span>
          </h1>
        </div>

        <button
          onClick={onClose}
          className="pointer-events-auto flex shrink-0 cursor-pointer items-center gap-2 border border-t-accent bg-t-accent/90 px-3 py-2 font-mono text-[0.65rem] font-semibold text-t-surface backdrop-blur-sm transition-all hover:bg-t-surface hover:text-t-dark sm:gap-3 sm:px-5 sm:py-2.5 sm:text-[0.72rem]"
        >
          <span>list</span>
          <span className="bg-t-dark/20 px-1.5 py-0.5 text-[0.55rem] sm:px-2 sm:text-[0.6rem]">
            {count}
          </span>
        </button>
      </div>
    </div>
  )
}

/** The orange ₿ pin every place gets on the map. */
const MARKER_SVG = `
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
                  <circle cx="14" cy="14" r="12" fill="#F7931A" stroke="#1a1a2e" stroke-width="2"/>
                  <text x="14" y="18" text-anchor="middle" font-size="14" font-weight="bold" fill="#1a1a2e" font-family="monospace">₿</text>
                </svg>
              `

function PlaceDrawer({ place, onClose }: { place: BTCMapPlace; onClose: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-30 bg-black/40" onClick={onClose} />
      <div className="animate-slide-in fixed top-0 right-0 bottom-0 z-40 w-full max-w-md overflow-y-auto border-l border-t-surface/20 bg-t-dark">
        <div className="p-6 lg:p-8">
          <button
            onClick={onClose}
            className="mb-6 cursor-pointer font-mono text-[0.7rem] text-t-surface/50 transition-colors hover:text-t-accent"
          >
            ← close
          </button>

          <div className="mb-2 flex items-center gap-2">
            <h2 className="font-mono text-xl font-bold tracking-tight text-t-surface lowercase">
              {place.name}
            </h2>
            <span className="shrink-0 border border-t-surface/20 px-2 py-0.5 font-mono text-[0.55rem] text-t-surface/45">
              {getCategory(place.icon)}
            </span>
          </div>

          {hasText(place.description) && (
            <p className="mb-6 font-sans text-[0.85rem] leading-relaxed text-t-surface/70">
              {place.description}
            </p>
          )}

          {hasText(place.verified_at) && (
            <div className="mb-6 flex items-center gap-2">
              <Verified at={place.verified_at} />
            </div>
          )}

          <div className="space-y-5">
            <PlaceFields place={place} />
          </div>

          <div className="mt-8">
            <a
              href={googleMapsUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block cursor-pointer bg-t-accent px-6 py-3 font-mono text-[0.72rem] font-semibold tracking-[0.04em] text-t-surface lowercase transition-all duration-200 hover:bg-t-surface hover:text-t-dark"
            >
              open in google maps →
            </a>
          </div>

          <div className="mt-8 border-t border-t-surface/10 pt-6">
            <p className="font-mono text-[0.6rem] text-t-surface/40">
              data from{' '}
              <a
                href="https://btcmap.org"
                target="_blank"
                rel="noopener noreferrer"
                className="text-t-accent transition-colors hover:text-t-surface"
              >
                btcmap.org
              </a>
            </p>
          </div>
        </div>
      </div>
    </>
  )
}

function MapView({
  apiKey,
  places,
  onClose,
  loading,
  center,
}: {
  apiKey: string
  places: BTCMapPlace[]
  onClose: () => void
  loading: boolean
  center: { lat: number; lng: number }
}) {
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: apiKey,
  })

  const [drawerPlace, setDrawerPlace] = useState<BTCMapPlace | null>(null)

  if (!isLoaded) {
    return (
      <main className="flex h-screen w-full items-center justify-center bg-t-dark">
        <p className="animate-pulse font-mono text-t-surface/60">loading map...</p>
      </main>
    )
  }

  return (
    <main className="relative h-screen w-full bg-t-dark">
      {/* Top bar */}
      <TopBar count={places.length} onClose={onClose} />

      {/* Loading overlay */}
      {loading && (
        <div className="absolute top-1/2 left-1/2 z-10 -translate-1/2 border border-t-surface/20 bg-t-dark/90 px-6 py-4 backdrop-blur-sm">
          <p className="animate-pulse font-mono text-[0.8rem] text-t-surface/60">
            loading bitcoin locations...
          </p>
        </div>
      )}

      {/* Map */}
      <GoogleMap
        mapContainerStyle={containerStyle}
        center={center}
        zoom={10}
        options={{
          styles: mapStyles,
          disableDefaultUI: false,
          zoomControl: true,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
        }}
      >
        {places.map((place) => (
          <Marker
            key={place.id}
            position={{ lat: place.lat, lng: place.lon }}
            title={place.name}
            onClick={() => setDrawerPlace(place)}
            icon={{
              url: 'data:image/svg+xml,' + encodeURIComponent(MARKER_SVG),
              scaledSize: typeof google !== 'undefined' ? new google.maps.Size(28, 28) : undefined,
            }}
          />
        ))}
      </GoogleMap>

      {/* Sidebar drawer */}
      {drawerPlace && <PlaceDrawer place={drawerPlace} onClose={() => setDrawerPlace(null)} />}
    </main>
  )
}

export default memo(MapView)
