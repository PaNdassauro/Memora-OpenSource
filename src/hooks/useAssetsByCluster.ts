import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { MAP_COLUMNS } from './useAssets'
import type { Asset } from '@/types/database.types'

export interface ClusterRef {
  lat: number
  lng: number
  precision: number
}

/**
 * All photos at a single cluster bucket. Filters by a tight lat/lng range
 * (half a bucket on each side) so we only fetch what the marker represents.
 */
export function useAssetsByCluster(cluster: ClusterRef | null) {
  return useQuery({
    queryKey: ['assets-by-cluster', cluster],
    queryFn: async () => {
      if (!cluster) return [] as Asset[]
      // Bucket size = 10^-precision degrees. We grab 1 bucket-width centered on
      // the cluster's rounded lat/lng so any photo that rounds to this bucket
      // is included.
      const half = 0.5 * Math.pow(10, -cluster.precision)
      const { data, error } = await supabase
        .from('assets')
        .select(MAP_COLUMNS)
        .eq('is_archived', false)
        .eq('is_trashed', false)
        .gte('latitude', cluster.lat - half)
        .lt('latitude', cluster.lat + half)
        .gte('longitude', cluster.lng - half)
        .lt('longitude', cluster.lng + half)
        .order('taken_at', { ascending: false, nullsFirst: false })
        .range(0, 999)
      if (error) throw error
      return (data ?? []) as Asset[]
    },
    enabled: !!cluster,
    staleTime: 60 * 1000,
  })
}
