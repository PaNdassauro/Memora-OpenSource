import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { MAP_COLUMNS } from './useAssets'
import type { Asset } from '@/types/database.types'

export interface Bbox {
  south: number
  north: number
  west: number
  east: number
}

const BBOX_LIMIT = 1000

/**
 * Photos within the current map viewport. Slim columns; LIMIT 1000.
 * Caller should debounce the bbox so this only fires when the pan settles.
 */
export function useAssetsByBbox(bbox: Bbox | null) {
  return useQuery({
    queryKey: ['assets-by-bbox', bbox],
    queryFn: async () => {
      if (!bbox) return [] as Asset[]
      const { data, error } = await supabase
        .from('assets')
        .select(MAP_COLUMNS)
        .eq('is_archived', false)
        .eq('is_trashed', false)
        .gte('latitude', bbox.south)
        .lte('latitude', bbox.north)
        .gte('longitude', bbox.west)
        .lte('longitude', bbox.east)
        .order('taken_at', { ascending: false, nullsFirst: false })
        .range(0, BBOX_LIMIT - 1)
      if (error) throw error
      return (data ?? []) as Asset[]
    },
    enabled: !!bbox,
    staleTime: 30 * 1000,
    // Keep the previous viewport's photos rendered while the new ones load —
    // avoids the "Fotos nesta área" grid blanking on every pan/zoom.
    placeholderData: (prev) => prev,
  })
}
