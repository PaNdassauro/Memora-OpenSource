import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Asset } from '@/types/database.types'

/** Strip diacritics so "são" and "sao" compare equal */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export interface SearchFilters {
  query?: string
  dateFrom?: string
  dateTo?: string
  fileType?: 'all' | 'image' | 'video'
  tags?: string[]
  isFavorite?: boolean
  orderBy?: 'taken_at' | 'created_at' | 'original_filename' | 'file_size_bytes'
  orderDirection?: 'asc' | 'desc'
}

const SEARCH_KEY = ['search']
const PAGE_SIZE = 1000

export function useSearch(filters: SearchFilters, enabled = true) {
  return useQuery({
    queryKey: [...SEARCH_KEY, filters],
    queryFn: async () => {
      const allData: Asset[] = []
      let from = 0

      while (true) {
        let query = supabase
          .from('assets')
          .select('*')
          .eq('is_trashed', false)

        // Text search is applied client-side (after fetch) for accent-insensitive matching

        // Date range
        if (filters.dateFrom) {
          query = query.gte('taken_at', filters.dateFrom)
        }
        if (filters.dateTo) {
          query = query.lte('taken_at', filters.dateTo)
        }

        // File type
        if (filters.fileType === 'image') {
          query = query.like('mime_type', 'image/%')
        } else if (filters.fileType === 'video') {
          query = query.like('mime_type', 'video/%')
        }

        // Favorites filter is applied client-side by caller via useFavoriteIds

        // Ordering
        const orderBy = filters.orderBy || 'taken_at'
        const orderDirection = filters.orderDirection || 'desc'
        query = query.order(orderBy, { ascending: orderDirection === 'asc', nullsFirst: false })
          .range(from, from + PAGE_SIZE - 1)

        const { data, error } = await query

        if (error) throw error
        if (!data || data.length === 0) break

        allData.push(...(data as Asset[]))
        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      let results = allData

      // Client-side text search (accent-insensitive, multi-term AND across fields+tags)
      if (filters.query && filters.query.trim()) {
        const terms = normalize(filters.query.trim()).split(/\s+/).filter(Boolean)
        results = results.filter(asset => {
          const haystack = normalize([
            asset.original_filename,
            asset.city,
            asset.country,
            asset.camera_make,
            asset.camera_model,
            asset.ai_description,
            ...(asset.tags ?? []),
          ].filter(Boolean).join(' '))
          return terms.every(t => haystack.includes(t))
        })
      }

      // Filter by selected tags
      if (filters.tags && filters.tags.length > 0) {
        results = results.filter(asset =>
          asset.tags && filters.tags!.some(tag => asset.tags!.includes(tag))
        )
      }

      return results
    },
    enabled,
  })
}

export function useRecentSearches() {
  // Could be stored in localStorage or a database table
  // For now, just return empty array
  return []
}
