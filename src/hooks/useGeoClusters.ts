import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export interface ClusterMarker {
  lat: number
  lng: number
  photo_count: number
  sample_thumbnail: string | null
  sample_id: string
  country: string | null
  city: string | null
}

/**
 * Server-side aggregation of geotagged photos. Returns ~tens to a few thousand
 * cluster rows depending on `precision`. Cheap to call, cached 5 min per
 * precision tier.
 */
export function useGeoClusters(precision: number) {
  return useQuery({
    queryKey: ['geo-clusters', precision],
    queryFn: async () => {
      const { data, error } = await (supabase as unknown as {
        rpc: (fn: string, params: Record<string, unknown>) => Promise<{ data: ClusterMarker[] | null; error: unknown }>
      }).rpc('get_geo_clusters', { p_precision: precision })
      if (error) throw error
      return data ?? []
    },
    staleTime: 5 * 60 * 1000,
    // Keep the previous precision's clusters on screen while the new tier loads
    // — otherwise markers flash out on every zoom threshold crossing.
    placeholderData: (prev) => prev,
  })
}

/**
 * Maps a Leaflet/MapLibre zoom level to the lat/lng decimal precision used
 * for server-side bucketing. Coarse far out, fine when zoomed in.
 */
export function precisionForZoom(zoom: number): number {
  if (zoom < 5) return 0   // ~111 km buckets
  if (zoom < 8) return 1   // ~11 km
  if (zoom < 12) return 2  // ~1.1 km
  return 3                 // ~110 m (current default)
}
