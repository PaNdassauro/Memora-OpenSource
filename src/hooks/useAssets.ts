import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { deleteFromB2 } from '@/lib/storage'
import type { Asset, InsertTables, UpdateTables } from '@/types/database.types'

const ASSETS_KEY = ['assets']

interface UseAssetsOptions {
  filter?: {
    isArchived?: boolean
    isTrashed?: boolean
    albumId?: string
    /** When true, only fetch geotagged rows (latitude AND longitude not null). */
    hasLocation?: boolean
  }
  orderBy?: 'taken_at' | 'created_at'
  orderDir?: 'asc' | 'desc'
}

const PAGE_SIZE = 1000

// Only the columns needed for grid rendering + client-side filtering
const LIST_COLUMNS = 'id,thumbnail_path,file_path,taken_at,created_at,width,height,mime_type,duration_seconds,is_archived,original_filename,city,country,camera_make,camera_model,ai_description,tags,latitude,longitude'

// Slim column set for /map (no ai_description, no tags, no camera_*).
// Used by useAssetsByBbox and useAssetsByCluster.
export const MAP_COLUMNS = 'id,thumbnail_path,file_path,taken_at,width,height,mime_type,duration_seconds,original_filename,city,country,latitude,longitude'

/**
 * @deprecated Prefer `useInfiniteAssets` for grid views — it paginates server-side and
 * pushes all filters/search to Postgres. This bulk loader is kept for MapPage + other
 * consumers that genuinely need the full dataset (e.g. distinct-country aggregation).
 */
export function useAssets(options: UseAssetsOptions = {}) {
  const {
    filter = {},
    orderBy = 'taken_at',
    orderDir = 'desc',
  } = options

  return useQuery({
    queryKey: [...ASSETS_KEY, filter, orderBy, orderDir],
    queryFn: async () => {
      const buildQuery = (withCount: boolean) => {
        const select = withCount
          ? supabase.from('assets').select(LIST_COLUMNS, { count: 'estimated' })
          : supabase.from('assets').select(LIST_COLUMNS)
        let q = select
          .eq('is_archived', filter.isArchived ?? false)
          .eq('is_trashed', filter.isTrashed ?? false)
        if (filter.hasLocation) {
          q = q.not('latitude', 'is', null).not('longitude', 'is', null)
        }
        return q.order(orderBy, { ascending: orderDir === 'asc', nullsFirst: false })
      }

      const first = await buildQuery(true).range(0, PAGE_SIZE - 1)
      if (first.error) throw first.error
      if (!first.data || first.data.length === 0) return []

      const allData = [...first.data] as Asset[]
      const total = first.count ?? first.data.length

      if (total > PAGE_SIZE) {
        const pages = Math.ceil(total / PAGE_SIZE) - 1
        const remaining = await Promise.all(
          Array.from({ length: pages }, (_, i) => {
            const rangeFrom = (i + 1) * PAGE_SIZE
            return buildQuery(false).range(rangeFrom, rangeFrom + PAGE_SIZE - 1)
          })
        )
        for (const page of remaining) {
          if (page.error) throw page.error
          if (page.data) allData.push(...(page.data as Asset[]))
        }

        // Planner estimate can undercount; drain the tail if the last parallel page came back full.
        const lastPage = remaining[remaining.length - 1]
        let tailFull = (lastPage?.data?.length ?? 0) === PAGE_SIZE
        let tailFrom = (pages + 1) * PAGE_SIZE
        while (tailFull) {
          const more = await buildQuery(false).range(tailFrom, tailFrom + PAGE_SIZE - 1)
          if (more.error) throw more.error
          if (!more.data || more.data.length === 0) break
          allData.push(...(more.data as Asset[]))
          tailFull = more.data.length === PAGE_SIZE
          tailFrom += PAGE_SIZE
        }
      }

      return allData
    },
  })
}

export function useAsset(assetId: string | null) {
  return useQuery({
    queryKey: [...ASSETS_KEY, assetId],
    queryFn: async () => {
      if (!assetId) return null

      const { data, error } = await supabase
        .from('assets')
        .select('*')
        .eq('id', assetId)
        .single()

      if (error) throw error
      return data as Asset
    },
    enabled: !!assetId,
  })
}

export function useCreateAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (asset: InsertTables<'assets'>) => {
      const { data, error } = await supabase
        .from('assets')
        .insert(asset)
        .select()
        .single()

      if (error) throw error
      return data as Asset
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

export function useUpdateAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string
      updates: UpdateTables<'assets'>
    }) => {
      const { data, error } = await supabase
        .from('assets')
        .update(updates)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data as Asset
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

export function useDeleteAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('assets')
        .delete()
        .eq('id', id)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

export function useTrashAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('assets')
        .update({
          is_trashed: true,
          trashed_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data as Asset
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

export function useRestoreAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('assets')
        .update({
          is_trashed: false,
          trashed_at: null,
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data as Asset
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

export function useToggleArchive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, isArchived }: { id: string; isArchived: boolean }) => {
      const { data, error } = await supabase
        .from('assets')
        .update({ is_archived: isArchived })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data as Asset
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

// Bulk operations
const BATCH_SIZE = 200

export function useBulkTrash() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (ids: string[]) => {
      const trashedAt = new Date().toISOString()
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE)
        const { error } = await supabase
          .from('assets')
          .update({
            is_trashed: true,
            trashed_at: trashedAt,
          })
          .in('id', chunk)

        if (error) throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

export function useBulkArchive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ ids, isArchived }: { ids: string[]; isArchived: boolean }) => {
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE)
        const { error } = await supabase
          .from('assets')
          .update({ is_archived: isArchived })
          .in('id', chunk)

        if (error) throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

export function useBulkRestore() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (ids: string[]) => {
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE)
        const { error } = await supabase
          .from('assets')
          .update({
            is_trashed: false,
            trashed_at: null,
          })
          .in('id', chunk)

        if (error) throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

export function useBulkDelete() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (ids: string[]) => {
      // First get file paths to delete from storage (batched)
      const allAssets: { file_path: string; thumbnail_path: string | null }[] = []
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE)
        const { data } = await supabase
          .from('assets')
          .select('file_path, thumbnail_path')
          .in('id', chunk)

        if (data) allAssets.push(...data)
      }

      // Delete from database (batched)
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE)
        const { error } = await supabase
          .from('assets')
          .delete()
          .in('id', chunk)

        if (error) throw error
      }

      // Delete files from storage (best effort)
      if (allAssets.length > 0) {
        const filePaths = allAssets.map(a => a.file_path).filter(Boolean)
        const thumbPaths = allAssets.map(a => a.thumbnail_path).filter(Boolean) as string[]

        if (filePaths.length > 0) {
          await deleteFromB2(filePaths, 'assets')
        }
        if (thumbPaths.length > 0) {
          await deleteFromB2(thumbPaths, 'thumbnails')
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}
