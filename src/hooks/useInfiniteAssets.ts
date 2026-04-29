import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import type { Asset } from '@/types/database.types'

const PAGE_SIZE = 200

const LIST_COLUMNS = 'id,thumbnail_path,file_path,taken_at,created_at,trashed_at,width,height,mime_type,duration_seconds,is_archived,original_filename,city,country,camera_make,camera_model,ai_description,tags,latitude,longitude'

const SEARCH_FIELDS = [
  'original_filename',
  'city',
  'country',
  'camera_make',
  'camera_model',
  'ai_description',
] as const

export interface UseInfiniteAssetsOptions {
  isArchived?: boolean
  isTrashed?: boolean
  isFavorite?: boolean
  favoriteIds?: Set<string>
  fileType?: 'all' | 'image' | 'video'
  dateFrom?: string
  dateTo?: string
  country?: string | null
  tags?: string[]
  location?: { lat: number; lng: number; radius: number } | null
  search?: string
  orderBy?: 'taken_at' | 'created_at'
  orderDir?: 'asc' | 'desc'
  enabled?: boolean
}

// Escapes %, _, and , which are special to PostgREST ilike/or filters.
function escapeForOr(raw: string): string {
  return raw.replace(/[\\%_,()]/g, (ch) => `\\${ch}`)
}

export function useInfiniteAssets(options: UseInfiniteAssetsOptions = {}) {
  const {
    isArchived,
    isTrashed,
    isFavorite,
    favoriteIds,
    fileType = 'all',
    dateFrom,
    dateTo,
    country,
    tags = [],
    location,
    search,
    orderBy = 'taken_at',
    orderDir = 'desc',
    enabled = true,
  } = options

  // Stable cap on favorite IDs (PostgREST URL limit). Follow-up: embedded join for >1000 favs.
  const favoriteIdArray = useMemo(() => {
    if (!isFavorite || !favoriteIds) return null
    const arr = Array.from(favoriteIds)
    if (arr.length > 1000) {
      console.warn(`[useInfiniteAssets] Favoritos > 1000 (${arr.length}); truncando para os primeiros 1000.`)
      return arr.slice(0, 1000)
    }
    return arr
  }, [isFavorite, favoriteIds])

  const trimmedSearch = search?.trim() ?? ''

  // Wait for favorite IDs before firing the query when the favorites filter is on —
  // otherwise we briefly render an empty state before the Set resolves.
  const favoritesReady = !isFavorite || favoriteIds !== undefined
  const effectiveEnabled = enabled && favoritesReady

  const query = useInfiniteQuery({
    queryKey: [
      'assets-infinite',
      { isArchived, isTrashed, isFavorite, fileType, dateFrom, dateTo, country, tags, location, search: trimmedSearch, orderBy, orderDir, favCount: favoriteIdArray?.length ?? 0 },
    ],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      // Short-circuit: favorites view with no favorites loaded yet → empty.
      if (isFavorite && !favoriteIdArray) return [] as Asset[]
      if (isFavorite && favoriteIdArray && favoriteIdArray.length === 0) return [] as Asset[]

      let q = supabase.from('assets').select(LIST_COLUMNS)

      if (typeof isArchived === 'boolean') q = q.eq('is_archived', isArchived)
      if (typeof isTrashed === 'boolean') q = q.eq('is_trashed', isTrashed)

      if (fileType === 'image') q = q.like('mime_type', 'image/%')
      else if (fileType === 'video') q = q.like('mime_type', 'video/%')

      if (dateFrom) q = q.gte('taken_at', dateFrom)
      if (dateTo) q = q.lte('taken_at', dateTo)

      if (country) q = q.eq('country', country)

      if (tags.length > 0) q = q.overlaps('tags', tags)

      if (location) {
        const { lat, lng, radius } = location
        q = q
          .gte('latitude', lat - radius)
          .lte('latitude', lat + radius)
          .gte('longitude', lng - radius)
          .lte('longitude', lng + radius)
      }

      if (favoriteIdArray) q = q.in('id', favoriteIdArray)

      if (trimmedSearch) {
        const escaped = escapeForOr(trimmedSearch)
        const orClause = SEARCH_FIELDS.map((f) => `${f}.ilike.%${escaped}%`).join(',')
        q = q.or(orClause)
      }

      const { data, error } = await q
        .order(orderBy, { ascending: orderDir === 'asc', nullsFirst: false })
        .range(pageParam, pageParam + PAGE_SIZE - 1)

      if (error) throw error
      return (data ?? []) as Asset[]
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length < PAGE_SIZE ? undefined : allPages.length * PAGE_SIZE,
    enabled: effectiveEnabled,
  })

  const assets = useMemo(() => query.data?.pages.flat() ?? [], [query.data])

  return {
    ...query,
    assets,
  }
}
