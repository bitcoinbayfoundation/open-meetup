import { useState, useEffect } from 'react'
import { z } from 'zod'
import { readJson } from '@/lib/json'
import type { BTCMapPlace } from '@/types/btcmap'

interface UseBTCMapOptions {
  lat: number
  lon: number
  radius_km: number
}

/** A field BTC Map leaves out or sends as null when it has nothing to say. */
const optionalString = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined)

const BTCMapPlaces = z.array(
  z.looseObject({
    id: z.number(),
    lat: z.number(),
    lon: z.number(),
    icon: z.string(),
    name: z.string(),
    address: z.string(),
    created_at: z.string(),
    updated_at: z.string(),
    verified_at: z.string().nullable(),
    osm_id: z.string(),
    phone: optionalString,
    website: optionalString,
    email: optionalString,
    description: optionalString,
    opening_hours: optionalString,
    image: optionalString,
    facebook: optionalString,
    instagram: optionalString,
    twitter: optionalString,
    payment_provider: optionalString,
    comments: optionalString,
    boosted_until: optionalString,
  }),
) satisfies z.ZodType<BTCMapPlace[]>

/** How far from the map center BTC Map is searched, on the map page and in the stats row. */
export const BTCMAP_RADIUS_KM = 50

/** Every BTC Map place within `radius_km` of a point. */
export async function fetchBTCMapPlaces({
  lat,
  lon,
  radius_km,
}: UseBTCMapOptions): Promise<BTCMapPlace[]> {
  const res = await fetch(
    `https://api.btcmap.org/v4/places/search/?lat=${lat}&lon=${lon}&radius_km=${radius_km}`,
  )
  if (!res.ok) throw new Error(`Failed to fetch places: ${res.statusText}`)
  return readJson(res, BTCMapPlaces)
}

export function useBTCMap({ lat, lon, radius_km }: UseBTCMapOptions) {
  const [places, setPlaces] = useState<BTCMapPlace[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    async function load() {
      try {
        setLoading(true)
        setError(null)
        setPlaces(await fetchBTCMapPlaces({ lat, lon, radius_km }))
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Unknown error'))
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [lat, lon, radius_km])

  return { places, loading, error }
}
