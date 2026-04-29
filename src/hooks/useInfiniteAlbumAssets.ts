import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import type { Asset } from '@/types/database.types'

const PAGE_SIZE = 200

const ALBUM_ASSET_SELECT = 'asset:assets!inner(id,thumbnail_path,file_path,taken_at,created_at,trashed_at,width,height,mime_type,duration_seconds,is_archived,original_filename,city,country,camera_make,camera_model,ai_description,tags,latitude,longitude)'

const SEARCH_FIELDS = [
  'original_filename',
  'city',
  'country',
  'camera_make',
  'camera_model',
  'ai_description',
] as const

export interface UseInfiniteAlbumAssetsOptions {
  isFavorite?: boolean
  favoriteIds?: Set<string>
  fileType?: 'all' | 'image' | 'video'
  dateFrom?: string
  dateTo?: string
  country?: string | null
  tags?: string[]
  search?: string
}

function escapeForOr(raw: string): string {
  return raw.replace(/[\\%_,()]/g, (ch) => `\\${ch}`)
}

interface AlbumAssetRow {
  asset: Asset | null
}

export function useInfiniteAlbumAssets(
  albumId: string | null,
  subAlbumIds: string[] | undefined,
  options: UseInfiniteAlbumAssetsOptions = {}
) {
  const queryIds = useMemo(
    () => (subAlbumIds && subAlbumIds.length > 0 ? subAlbumIds : albumId ? [albumId] : []),
    [albumId, subAlbumIds]
  )
  const queryIdsKey = queryIds.join(',')

  const {
    isFavorite,
    favoriteIds,
    fileType = 'all',
    dateFrom,
    dateTo,
    country,
    tags = [],
    search,
  } = options

  const favoriteIdArray = useMemo(() => {
    if (!isFavorite || !favoriteIds) return null
    const arr = Array.from(favoriteIds)
    if (arr.length > 1000) {
      console.warn(`[useInfiniteAlbumAssets] Favoritos > 1000 (${arr.length}); truncando.`)
      return arr.slice(0, 1000)
    }
    return arr
  }, [isFavorite, favoriteIds])

  const trimmedSearch = search?.trim() ?? ''
  const favoritesReady = !isFavorite || favoriteIds !== undefined

  const query = useInfiniteQuery({
    queryKey: [
      'album-assets-infinite',
      { queryIdsKey, isFavorite, fileType, dateFrom, dateTo, country, tags, search: trimmedSearch, favCount: favoriteIdArray?.length ?? 0 },
    ],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      if (queryIds.length === 0) return [] as Asset[]

      let q = supabase
        .from('album_assets')
        .select(ALBUM_ASSET_SELECT)
        .eq('asset.is_trashed', false)

      q = queryIds.length === 1
        ? q.eq('album_id', queryIds[0])
        : q.in('album_id', queryIds)

      if (fileType === 'image') q = q.like('asset.mime_type', 'image/%')
      else if (fileType === 'video') q = q.like('asset.mime_type', 'video/%')

      if (dateFrom) q = q.gte('asset.taken_at', dateFrom)
      if (dateTo) q = q.lte('asset.taken_at', dateTo)
      if (country) q = q.eq('asset.country', country)
      if (tags.length > 0) q = q.overlaps('asset.tags', tags)
      if (favoriteIdArray) q = q.in('asset.id', favoriteIdArray)

      if (trimmedSearch) {
        const escaped = escapeForOr(trimmedSearch)
        const orClause = SEARCH_FIELDS.map((f) => `${f}.ilike.%${escaped}%`).join(',')
        q = q.or(orClause, { referencedTable: 'assets' })
      }

      const { data, error } = await q
        .order('added_at', { ascending: false })
        .range(pageParam, pageParam + PAGE_SIZE - 1)

      if (error) throw error
      // !inner makes asset non-null, but the type is conservative — filter the rare nulls.
      return ((data ?? []) as unknown as AlbumAssetRow[])
        .map((row) => row.asset)
        .filter((a): a is Asset => a !== null)
    },
    getNextPageParam: (lastPage, allPages) => {
      // Compare against PAGE_SIZE on the raw fetch; lastPage is already mapped/filtered,
      // but with !inner the mapping is 1:1 in practice, so length tracks raw rows.
      return lastPage.length < PAGE_SIZE ? undefined : allPages.length * PAGE_SIZE
    },
    enabled: queryIds.length > 0 && favoritesReady,
  })

  // Dedup across pages (an asset can belong to multiple sub-albums).
  const assets = useMemo(() => {
    const seen = new Set<string>()
    const list: Asset[] = []
    for (const page of query.data?.pages ?? []) {
      for (const a of page) {
        if (!seen.has(a.id)) {
          seen.add(a.id)
          list.push(a)
        }
      }
    }
    return list
  }, [query.data])

  return { ...query, assets }
}

/**
 * Lightweight id-only fetch for an entire album (+sub-albums). Used by bulk
 * operations that need every asset in the album, not just the loaded pages.
 */
export function useAlbumAssetIds(albumId: string | null, subAlbumIds?: string[]) {
  const queryIds = subAlbumIds && subAlbumIds.length > 0 ? subAlbumIds : albumId ? [albumId] : []
  const queryIdsKey = queryIds.join(',')

  return useQuery({
    queryKey: ['album-asset-ids', queryIdsKey],
    queryFn: async () => {
      if (queryIds.length === 0) return [] as string[]

      const ids: string[] = []
      const seen = new Set<string>()
      let from = 0
      const PAGE = 1000
      while (true) {
        const base = supabase
          .from('album_assets')
          .select('asset:assets!inner(id)')
          .eq('asset.is_trashed', false)
          .range(from, from + PAGE - 1)
        const { data, error } = queryIds.length === 1
          ? await base.eq('album_id', queryIds[0])
          : await base.in('album_id', queryIds)
        if (error) throw error
        if (!data || data.length === 0) break
        for (const row of data as unknown as AlbumAssetRow[]) {
          const id = row.asset?.id
          if (id && !seen.has(id)) {
            seen.add(id)
            ids.push(id)
          }
        }
        if (data.length < PAGE) break
        from += PAGE
      }
      return ids
    },
    enabled: queryIds.length > 0,
  })
}
