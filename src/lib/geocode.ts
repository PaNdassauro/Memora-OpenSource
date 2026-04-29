/**
 * Forward & reverse geocoding via Nominatim (OpenStreetMap).
 * Uses in-memory caches and rate limiting (max 1 req/s per Nominatim policy).
 */
import { z } from 'zod'

interface GeoResult {
  latitude: number
  longitude: number
}

export interface ReverseGeoResult {
  city: string | null
  country: string | null
}

const GEO_REQUEST_TIMEOUT_MS = 7_000

// --- Rate limiting (shared across forward + reverse) ---
let lastRequestTime = 0
const MIN_REQUEST_INTERVAL_MS = 1_100

async function waitForRateLimit(): Promise<void> {
  const now = Date.now()
  const elapsed = now - lastRequestTime
  if (elapsed < MIN_REQUEST_INTERVAL_MS) {
    await new Promise(r => setTimeout(r, MIN_REQUEST_INTERVAL_MS - elapsed))
  }
  lastRequestTime = Date.now()
}

// --- Forward geocoding cache ---
const cache = new Map<string, GeoResult | null>()
const inFlight = new Map<string, Promise<GeoResult | null>>()

// --- Reverse geocoding cache (keyed by rounded coords) ---
const reverseCache = new Map<string, ReverseGeoResult | null>()
const reverseInFlight = new Map<string, Promise<ReverseGeoResult | null>>()

const nominatimItemSchema = z.object({
  lat: z.string(),
  lon: z.string(),
})

const nominatimResponseSchema = z.array(nominatimItemSchema)

function buildCacheKey(city: string, country: string): string {
  return `${city.toLowerCase().trim()}|${country.toLowerCase().trim()}`
}

/**
 * Geocode a city/country pair to coordinates.
 * Returns null if the location cannot be resolved.
 * Results are cached in-memory to avoid hitting Nominatim repeatedly.
 */
export async function geocodeCity(
  city: string,
  country: string
): Promise<GeoResult | null> {
  const key = buildCacheKey(city, country)
  if (cache.has(key)) return cache.get(key) ?? null
  if (inFlight.has(key)) return inFlight.get(key) ?? null

  const query = [city, country].filter(Boolean).join(', ')
  if (!query) {
    cache.set(key, null)
    return null
  }

  const requestPromise = (async (): Promise<GeoResult | null> => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), GEO_REQUEST_TIMEOUT_MS)

    try {
      await waitForRateLimit()
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`,
        {
          headers: { 'Accept-Language': 'pt-BR' },
          signal: controller.signal,
        }
      )

      if (!response.ok) {
        cache.set(key, null)
        return null
      }

      const rawData: unknown = await response.json()
      const parsed = nominatimResponseSchema.safeParse(rawData)
      if (!parsed.success || parsed.data.length === 0) {
        cache.set(key, null)
        return null
      }

      const first = parsed.data[0]
      const latitude = Number(first.lat)
      const longitude = Number(first.lon)
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        cache.set(key, null)
        return null
      }

      const result: GeoResult = { latitude, longitude }
      cache.set(key, result)
      return result
    } catch {
      cache.set(key, null)
      return null
    } finally {
      clearTimeout(timeout)
      inFlight.delete(key)
    }
  })()

  inFlight.set(key, requestPromise)
  return requestPromise
}

// --- Reverse geocoding ---

const nominatimReverseSchema = z.object({
  address: z.object({
    city: z.string().optional(),
    town: z.string().optional(),
    village: z.string().optional(),
    municipality: z.string().optional(),
    country: z.string().optional(),
  }).optional(),
})

function buildReverseKey(lat: number, lon: number): string {
  return `${lat.toFixed(3)}|${lon.toFixed(3)}`
}

/**
 * Reverse geocode coordinates to city/country.
 * Coordinates are rounded to 3 decimal places (~111m) for cache efficiency.
 */
export async function reverseGeocodeCoords(
  latitude: number,
  longitude: number
): Promise<ReverseGeoResult | null> {
  const key = buildReverseKey(latitude, longitude)
  if (reverseCache.has(key)) return reverseCache.get(key) ?? null
  if (reverseInFlight.has(key)) return reverseInFlight.get(key) ?? null

  const requestPromise = (async (): Promise<ReverseGeoResult | null> => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), GEO_REQUEST_TIMEOUT_MS)

    try {
      await waitForRateLimit()
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
        {
          headers: { 'Accept-Language': 'pt-BR' },
          signal: controller.signal,
        }
      )

      if (!response.ok) {
        reverseCache.set(key, null)
        return null
      }

      const rawData: unknown = await response.json()
      const parsed = nominatimReverseSchema.safeParse(rawData)
      if (!parsed.success || !parsed.data.address) {
        reverseCache.set(key, null)
        return null
      }

      const addr = parsed.data.address
      const result: ReverseGeoResult = {
        city: addr.city || addr.town || addr.village || addr.municipality || null,
        country: addr.country || null,
      }
      reverseCache.set(key, result)
      return result
    } catch {
      reverseCache.set(key, null)
      return null
    } finally {
      clearTimeout(timeout)
      reverseInFlight.delete(key)
    }
  })()

  reverseInFlight.set(key, requestPromise)
  return requestPromise
}
