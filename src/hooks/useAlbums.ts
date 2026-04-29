import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { requireUserId } from '@/stores/authStore'
import type { Album, Asset, InsertTables, UpdateTables } from '@/types/database.types'

const ALBUMS_KEY = ['albums']
const PAGE_SIZE = 1000
const INFINITE_PAGE_SIZE = 50

// Slim cover columns — only what AlbumCard renders + search inputs need.
const COVER_SELECT = 'cover_asset:assets!albums_cover_asset_id_fkey(id,thumbnail_path,file_path,country,city)'

async function fetchAlbumFallbackCountries(albumIds: string[]): Promise<Map<string, string>> {
  if (albumIds.length === 0) return new Map()

  // Fetch sub-albums to include their assets
  const { data: children } = await supabase
    .from('albums')
    .select('id, parent_album_id')
    .in('parent_album_id', albumIds)

  const childToParent = new Map<string, string>()
  children?.forEach(a => childToParent.set(a.id, a.parent_album_id!))

  const allAlbumIds = [...albumIds, ...childToParent.keys()]

  // Single joined query: get album_id + country directly
  const { data: links } = await supabase
    .from('album_assets')
    .select('album_id, asset:assets!inner(country)')
    .in('album_id', allAlbumIds)
    .not('asset.country', 'is', null)

  if (!links || links.length === 0) return new Map()

  const result = new Map<string, string>()
  for (const link of links) {
    const parentId = childToParent.get(link.album_id) ?? link.album_id
    if (!albumIds.includes(parentId)) continue
    if (result.has(parentId)) continue
    const country = (link.asset as unknown as { country: string })?.country
    if (country) result.set(parentId, country)
  }
  return result
}

async function fetchAlbumAssetCounts(albumIds: string[]): Promise<Map<string, number>> {
  if (albumIds.length === 0) return new Map()
  const { data: counts } = await (supabase as unknown as { rpc: (fn: string, params: Record<string, unknown>) => Promise<{ data: { album_id: string; asset_count: number }[] | null }> })
    .rpc('get_album_asset_counts', { p_album_ids: albumIds })
  const map = new Map<string, number>()
  counts?.forEach(c => map.set(c.album_id, c.asset_count))
  return map
}

export interface AlbumWithCover extends Album {
  cover_asset?: Asset | null
  asset_count?: number
  fallback_country?: string | null
  // Added in migration 20260418; not yet in generated DB types.
  is_archived?: boolean
}

export function useAlbums() {
  return useQuery({
    queryKey: ALBUMS_KEY,
    queryFn: async () => {
      // Paginate to fetch all parent albums (Supabase default limit is 1000)
      const allAlbums: (Album & { cover_asset?: Asset | null })[] = []
      let from = 0

      while (true) {
        const { data, error } = await supabase
          .from('albums')
          .select(`
            *,
            cover_asset:assets!albums_cover_asset_id_fkey(*)
          `)
          .is('parent_album_id', null)
          .eq('is_archived', false)
          .order('updated_at', { ascending: false })
          .range(from, from + PAGE_SIZE - 1)

        if (error) throw error
        if (!data || data.length === 0) break

        allAlbums.push(...data)
        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      const albumIds = allAlbums.map(a => a.id)

      // Only need fallback countries for albums whose cover has no country
      const needsFallback = allAlbums
        .filter(a => !a.cover_asset?.country)
        .map(a => a.id)

      // Run counts + fallback countries in parallel
      const [countMap, fallbackMap] = await Promise.all([
        fetchAlbumAssetCounts(albumIds),
        fetchAlbumFallbackCountries(needsFallback),
      ])

      return allAlbums.map(album => ({
        ...album,
        asset_count: countMap.get(album.id) || 0,
        fallback_country: album.cover_asset?.country ?? fallbackMap.get(album.id) ?? null,
      })) as AlbumWithCover[]
    },
  })
}

export interface UseInfiniteAlbumsOptions {
  /** Show only archived albums. Used by ArchivePage's Albums tab. */
  archivedOnly?: boolean
  /** Filter to only these album IDs (e.g. user's favorites). */
  favoriteIds?: Set<string>
}

/**
 * Infinite-scroll variant of useAlbums for the Albums browsing page.
 * First paint waits ONLY on the album rows (slim cover embed). Asset counts
 * and fallback countries are loaded via {@link useAlbumExtras} as a separate,
 * non-blocking pass so cards render immediately and badges/flags fill in after.
 */
export function useInfiniteAlbums(options: UseInfiniteAlbumsOptions = {}) {
  const { archivedOnly = false, favoriteIds } = options

  const favoriteIdsArray = favoriteIds ? Array.from(favoriteIds) : null
  const cappedFavoriteIds = favoriteIdsArray && favoriteIdsArray.length > 1000
    ? favoriteIdsArray.slice(0, 1000)
    : favoriteIdsArray
  const favoritesReady = !favoriteIds || favoriteIdsArray !== null
  // Empty favorites set + favorites-only mode → no albums match.
  const isEmptyFavoritesFilter = favoriteIds !== undefined && (cappedFavoriteIds?.length ?? 0) === 0

  const query = useInfiniteQuery({
    queryKey: [...ALBUMS_KEY, 'infinite', { archivedOnly, favCount: cappedFavoriteIds?.length ?? 0 }],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      if (isEmptyFavoritesFilter) return [] as AlbumWithCover[]

      let q = supabase
        .from('albums')
        .select(`*, ${COVER_SELECT}`)
        .is('parent_album_id', null)
        .eq('is_archived', archivedOnly)
        .order('updated_at', { ascending: false })

      if (cappedFavoriteIds) q = q.in('id', cappedFavoriteIds)

      const { data, error } = await q.range(pageParam, pageParam + INFINITE_PAGE_SIZE - 1)
      if (error) throw error
      const rows = (data ?? []) as (Album & { cover_asset?: Asset | null })[]
      return rows.map((album) => ({
        ...album,
        asset_count: 0,
        fallback_country: album.cover_asset?.country ?? null,
      })) as AlbumWithCover[]
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length < INFINITE_PAGE_SIZE ? undefined : allPages.length * INFINITE_PAGE_SIZE,
    enabled: favoritesReady,
  })

  const albums = useMemo(() => {
    const seen = new Set<string>()
    const list: AlbumWithCover[] = []
    for (const page of query.data?.pages ?? []) {
      for (const album of page) {
        if (seen.has(album.id)) continue
        seen.add(album.id)
        list.push(album)
      }
    }
    return list
  }, [query.data])

  return { ...query, albums }
}

interface AlbumExtras {
  count: number
  fallbackCountry: string | null
}

/**
 * Background enrichment for a list of (already-loaded) album IDs: asset
 * counts via the RPC. (Fallback country via join was removed — for 50-album
 * batches the join returned tens of thousands of rows and timed out. Cards
 * without cover_asset.country just won't show a flag.)
 */
export function useAlbumExtras(_albumIdsNeedingFallback: string[], allAlbumIds: string[]) {
  const allKey = allAlbumIds.join(',')

  return useQuery({
    queryKey: [...ALBUMS_KEY, 'extras', allKey],
    queryFn: async () => {
      const map = new Map<string, AlbumExtras>()
      if (allAlbumIds.length === 0) return map

      const CHUNK = 50
      const countPromises: Promise<Map<string, number>>[] = []
      for (let i = 0; i < allAlbumIds.length; i += CHUNK) {
        countPromises.push(fetchAlbumAssetCounts(allAlbumIds.slice(i, i + CHUNK)))
      }
      const countResults = await Promise.all(countPromises)

      const counts = new Map<string, number>()
      for (const m of countResults) for (const [k, v] of m) counts.set(k, v)

      for (const id of allAlbumIds) {
        map.set(id, {
          count: counts.get(id) ?? 0,
          fallbackCountry: null,
        })
      }
      return map
    },
    enabled: allAlbumIds.length > 0,
    placeholderData: (prev) => prev,
  })
}

/**
 * Fetches every parent album in a single shot — minimal columns plus counts —
 * for actions that need the complete dataset (e.g. duplicate detection).
 */
export function useAllParentAlbumsLite() {
  return useQuery({
    queryKey: [...ALBUMS_KEY, 'lite-all'],
    queryFn: async () => {
      const rows: { id: string; name: string }[] = []
      let from = 0
      while (true) {
        const { data, error } = await supabase
          .from('albums')
          .select('id, name')
          .is('parent_album_id', null)
          .eq('is_archived', false)
          .order('updated_at', { ascending: false })
          .range(from, from + PAGE_SIZE - 1)
        if (error) throw error
        if (!data || data.length === 0) break
        rows.push(...data)
        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }
      const counts = await fetchAlbumAssetCounts(rows.map((r) => r.id))
      return rows.map((r) => ({
        ...r,
        asset_count: counts.get(r.id) ?? 0,
      }))
    },
    enabled: false, // load on demand via refetch
  })
}

export function useAlbum(albumId: string | null) {
  return useQuery({
    queryKey: [...ALBUMS_KEY, albumId],
    queryFn: async () => {
      if (!albumId) return null

      const { data, error } = await supabase
        .from('albums')
        .select(`
          *,
          cover_asset:assets!albums_cover_asset_id_fkey(*)
        `)
        .eq('id', albumId)
        .single()

      if (error) throw error
      return data as AlbumWithCover
    },
    enabled: !!albumId,
  })
}

export interface AssetAlbum {
  id: string
  name: string
  parent_album_id: string | null
  parent_name: string | null
}

export function useAssetAlbums(assetId: string | null) {
  return useQuery({
    queryKey: [...ALBUMS_KEY, 'by-asset', assetId],
    queryFn: async () => {
      if (!assetId) return []

      const { data, error } = await supabase
        .from('album_assets')
        .select('album:albums!inner(id, name, parent_album_id)')
        .eq('asset_id', assetId)

      if (error) throw error
      if (!data || data.length === 0) return []

      const albums = data.map(d => d.album as unknown as { id: string; name: string; parent_album_id: string | null })

      // Fetch parent names for sub-albums
      const parentIds = [...new Set(albums.filter(a => a.parent_album_id).map(a => a.parent_album_id!))]
      const parentNames = new Map<string, string>()

      if (parentIds.length > 0) {
        const { data: parents } = await supabase
          .from('albums')
          .select('id, name')
          .in('id', parentIds)

        parents?.forEach(p => parentNames.set(p.id, p.name))
      }

      return albums.map(a => ({
        id: a.id,
        name: a.name,
        parent_album_id: a.parent_album_id,
        parent_name: a.parent_album_id ? parentNames.get(a.parent_album_id) ?? null : null,
      })) as AssetAlbum[]
    },
    enabled: !!assetId,
  })
}

export function useAlbumAssets(albumId: string | null, subAlbumIds?: string[]) {
  const queryIds = subAlbumIds && subAlbumIds.length > 0 ? subAlbumIds : albumId ? [albumId] : []

  return useQuery({
    queryKey: [...ALBUMS_KEY, albumId, 'assets', subAlbumIds?.join(',') ?? ''],
    queryFn: async () => {
      if (queryIds.length === 0) return []

      const allData: Asset[] = []
      const seen = new Set<string>()
      let from = 0

      while (true) {
        const query = supabase
          .from('album_assets')
          .select('asset:assets!inner(*)')
          .eq('asset.is_trashed', false)
          .order('added_at', { ascending: false })
          .range(from, from + PAGE_SIZE - 1)

        const { data, error } = queryIds.length === 1
          ? await query.eq('album_id', queryIds[0])
          : await query.in('album_id', queryIds)

        if (error) throw error
        if (!data || data.length === 0) break

        for (const d of data) {
          const asset = d.asset as Asset | null
          if (asset && !seen.has(asset.id)) {
            seen.add(asset.id)
            allData.push(asset)
          }
        }
        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      return allData
    },
    enabled: queryIds.length > 0,
  })
}

export function useSubAlbums(parentAlbumId: string | null) {
  return useQuery({
    queryKey: [...ALBUMS_KEY, parentAlbumId, 'sub-albums'],
    queryFn: async () => {
      if (!parentAlbumId) return []

      // Paginate to fetch all sub-albums (Supabase default limit is 1000)
      const allAlbums: (Album & { cover_asset?: Asset | null })[] = []
      let from = 0

      while (true) {
        const { data, error } = await supabase
          .from('albums')
          .select(`
            *,
            cover_asset:assets!albums_cover_asset_id_fkey(*)
          `)
          .eq('parent_album_id', parentAlbumId)
          .eq('is_archived', false)
          .order('name', { ascending: true })
          .range(from, from + PAGE_SIZE - 1)

        if (error) throw error
        if (!data || data.length === 0) break

        allAlbums.push(...data)
        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      const albumIds = allAlbums.map(a => a.id)
      if (albumIds.length === 0) return [] as AlbumWithCover[]

      const needsFallback = allAlbums
        .filter(a => !a.cover_asset?.country)
        .map(a => a.id)

      const [countMap, fallbackMap] = await Promise.all([
        fetchAlbumAssetCounts(albumIds),
        fetchAlbumFallbackCountries(needsFallback),
      ])

      return allAlbums.map(album => ({
        ...album,
        asset_count: countMap.get(album.id) || 0,
        fallback_country: album.cover_asset?.country ?? fallbackMap.get(album.id) ?? null,
      })) as AlbumWithCover[]
    },
    enabled: !!parentAlbumId,
  })
}

export function useCreateAlbum() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (album: { name: string; description?: string; parent_album_id?: string }) => {
      const { data, error } = await supabase
        .from('albums')
        .insert({
          ...album,
          user_id: requireUserId(),
        } as InsertTables<'albums'>)
        .select()
        .single()

      if (error) throw error
      return data as Album
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}

export function useUpdateAlbum() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string
      updates: UpdateTables<'albums'>
    }) => {
      const { data, error } = await supabase
        .from('albums')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data as Album
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}

export function useDeleteAlbum() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('albums')
        .delete()
        .eq('id', id)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}

export function useDeleteAlbumWithAssets() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (albumId: string) => {
      // 1. Get all asset IDs in this album
      const { data: albumAssets, error: fetchError } = await supabase
        .from('album_assets')
        .select('asset_id')
        .eq('album_id', albumId)

      if (fetchError) throw fetchError

      // 2. Trash all assets (batched to avoid URL length limit)
      if (albumAssets && albumAssets.length > 0) {
        const assetIds = albumAssets.map((a) => a.asset_id)
        const BATCH_SIZE = 200
        const trashedAt = new Date().toISOString()

        for (let i = 0; i < assetIds.length; i += BATCH_SIZE) {
          const chunk = assetIds.slice(i, i + BATCH_SIZE)
          const { error: trashError } = await supabase
            .from('assets')
            .update({
              is_trashed: true,
              trashed_at: trashedAt,
            })
            .in('id', chunk)

          if (trashError) throw trashError
        }
      }

      // 3. Delete the album (cascade removes album_assets)
      const { error: deleteError } = await supabase
        .from('albums')
        .delete()
        .eq('id', albumId)

      if (deleteError) throw deleteError
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
      queryClient.invalidateQueries({ queryKey: ['assets'] })
    },
  })
}

export function useAddAssetsToAlbum() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      albumId,
      assetIds,
    }: {
      albumId: string
      assetIds: string[]
    }) => {
      // Check if album already has a cover
      const { data: album } = await supabase
        .from('albums')
        .select('cover_asset_id')
        .eq('id', albumId)
        .single()

      const inserts = assetIds.map(assetId => ({
        album_id: albumId,
        asset_id: assetId,
      }))

      const { error } = await supabase
        .from('album_assets')
        .upsert(inserts, { onConflict: 'album_id,asset_id' })

      if (error) throw error

      // Auto-set cover if album doesn't have one
      const shouldSetCover = !album?.cover_asset_id && assetIds.length > 0

      await supabase
        .from('albums')
        .update({
          updated_at: new Date().toISOString(),
          ...(shouldSetCover ? { cover_asset_id: assetIds[0] } : {}),
        })
        .eq('id', albumId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}

export function useRemoveAssetsFromAlbum() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      albumId,
      assetIds,
    }: {
      albumId: string
      assetIds: string[]
    }) => {
      // Check if we're removing the cover
      const { data: album } = await supabase
        .from('albums')
        .select('cover_asset_id')
        .eq('id', albumId)
        .single()

      const isRemovingCover = album?.cover_asset_id && assetIds.includes(album.cover_asset_id)

      const BATCH_SIZE = 200
      for (let i = 0; i < assetIds.length; i += BATCH_SIZE) {
        const chunk = assetIds.slice(i, i + BATCH_SIZE)
        const { error } = await supabase
          .from('album_assets')
          .delete()
          .eq('album_id', albumId)
          .in('asset_id', chunk)

        if (error) throw error
      }

      // If we removed the cover, auto-select a new one from remaining assets
      if (isRemovingCover) {
        const { data: remainingAssets } = await supabase
          .from('album_assets')
          .select('asset_id')
          .eq('album_id', albumId)
          .order('added_at', { ascending: false })
          .limit(1)

        const newCoverId = remainingAssets?.[0]?.asset_id || null

        await supabase
          .from('albums')
          .update({
            cover_asset_id: newCoverId,
            updated_at: new Date().toISOString(),
          })
          .eq('id', albumId)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}

export function useMergeAlbums() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      targetAlbumId,
      sourceAlbumIds,
    }: {
      targetAlbumId: string
      sourceAlbumIds: string[]
    }) => {
      // 1. Get all assets from source albums
      const { data: sourceAssets, error: fetchError } = await supabase
        .from('album_assets')
        .select('asset_id')
        .in('album_id', sourceAlbumIds)

      if (fetchError) throw fetchError

      // 2. Upsert them into target album (handles duplicates)
      if (sourceAssets && sourceAssets.length > 0) {
        const inserts = sourceAssets.map((sa) => ({
          album_id: targetAlbumId,
          asset_id: sa.asset_id,
        }))

        const { error: upsertError } = await supabase
          .from('album_assets')
          .upsert(inserts, { onConflict: 'album_id,asset_id' })

        if (upsertError) throw upsertError
      }

      // 3. Delete source album_assets, then source albums
      const { error: deleteAssetsError } = await supabase
        .from('album_assets')
        .delete()
        .in('album_id', sourceAlbumIds)

      if (deleteAssetsError) throw deleteAssetsError

      const { error: deleteError } = await supabase
        .from('albums')
        .delete()
        .in('id', sourceAlbumIds)

      if (deleteError) throw deleteError

      // 4. Update target album timestamp
      await supabase
        .from('albums')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', targetAlbumId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}

export function useSetAlbumCover() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      albumId,
      assetId,
    }: {
      albumId: string
      assetId: string | null
    }) => {
      const { error } = await supabase
        .from('albums')
        .update({ cover_asset_id: assetId, updated_at: new Date().toISOString() })
        .eq('id', albumId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}

export function useMoveAlbumsToParent() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      parentAlbumId,
      albumIds,
    }: {
      parentAlbumId: string
      albumIds: string[]
    }) => {
      const { error } = await supabase
        .from('albums')
        .update({ parent_album_id: parentAlbumId, updated_at: new Date().toISOString() })
        .in('id', albumIds)

      if (error) throw error

      // Set parent cover from first child that has one
      const { data: children } = await supabase
        .from('albums')
        .select('cover_asset_id')
        .eq('parent_album_id', parentAlbumId)
        .not('cover_asset_id', 'is', null)
        .limit(1)

      if (children?.[0]?.cover_asset_id) {
        await supabase
          .from('albums')
          .update({ cover_asset_id: children[0].cover_asset_id })
          .eq('id', parentAlbumId)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}

/**
 * Archive or unarchive a single album with cascade to its photos (direct
 * + sub-album photos). Atomic via the set_album_archived RPC.
 */
export function useToggleArchiveAlbum() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, isArchived }: { id: string; isArchived: boolean }) => {
      const { error } = await (supabase as unknown as {
        rpc: (fn: string, params: Record<string, unknown>) => Promise<{ error: unknown }>
      }).rpc('set_album_archived', { p_album_id: id, p_archived: isArchived })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
      queryClient.invalidateQueries({ queryKey: ['assets'] })
      queryClient.invalidateQueries({ queryKey: ['assets-infinite'] })
      queryClient.invalidateQueries({ queryKey: ['album-assets-infinite'] })
    },
  })
}

/**
 * Bulk archive — N parallel RPC calls. Fine for typical selections (<50);
 * a dedicated bulk RPC is a follow-up if needed.
 */
export function useBulkArchiveAlbums() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ ids, isArchived }: { ids: string[]; isArchived: boolean }) => {
      await Promise.all(
        ids.map(async (id) => {
          const { error } = await (supabase as unknown as {
            rpc: (fn: string, params: Record<string, unknown>) => Promise<{ error: unknown }>
          }).rpc('set_album_archived', { p_album_id: id, p_archived: isArchived })
          if (error) throw error
        })
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
      queryClient.invalidateQueries({ queryKey: ['assets'] })
      queryClient.invalidateQueries({ queryKey: ['assets-infinite'] })
      queryClient.invalidateQueries({ queryKey: ['album-assets-infinite'] })
    },
  })
}
