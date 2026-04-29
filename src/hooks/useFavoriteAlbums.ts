import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'

const FAVORITE_ALBUMS_KEY = ['favorite-albums']
const PAGE_SIZE = 1000
const BATCH_SIZE = 200

// Generated DB types don't include user_album_favorites yet (added in
// migration 20260418). Cast through to keep this hook strongly-typed locally
// without forcing a types regen for every consumer.
type FavRow = { user_id: string; album_id: string; created_at?: string }
const tbl = () =>
  (supabase as unknown as {
    from: (t: string) => {
      select: (cols: string) => {
        eq: (k: string, v: string) => {
          range: (a: number, b: number) => Promise<{ data: FavRow[] | null; error: { code?: string; message?: string } | null }>
        }
      }
      insert: (row: Record<string, unknown>) => Promise<{ error: { code?: string; message?: string } | null }>
      upsert: (rows: Record<string, unknown>[], opts: { onConflict: string; ignoreDuplicates: boolean }) => Promise<{ error: { code?: string; message?: string } | null }>
      delete: () => {
        eq: (k: string, v: string) => {
          eq: (k: string, v: string) => Promise<{ error: { code?: string; message?: string } | null }>
          in: (k: string, v: string[]) => Promise<{ error: { code?: string; message?: string } | null }>
        }
      }
    }
  }).from('user_album_favorites')

export function useFavoriteAlbumIds() {
  const userId = useAuthStore((s) => s.user?.id)

  return useQuery({
    queryKey: [...FAVORITE_ALBUMS_KEY, userId],
    queryFn: async () => {
      if (!userId) return new Set<string>()

      const ids: string[] = []
      let from = 0

      while (true) {
        const { data, error } = await tbl()
          .select('album_id')
          .eq('user_id', userId)
          .range(from, from + PAGE_SIZE - 1)

        if (error) throw error
        if (!data || data.length === 0) break

        ids.push(...data.map((r) => r.album_id))
        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      return new Set(ids)
    },
    enabled: !!userId,
  })
}

export function useToggleFavoriteAlbum() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id)

  return useMutation({
    mutationFn: async ({ id, isFavorite }: { id: string; isFavorite: boolean }) => {
      if (!userId) throw new Error('Não autenticado')

      if (isFavorite) {
        const { error } = await tbl().insert({ user_id: userId, album_id: id })
        if (error && error.code !== '23505') throw error
      } else {
        const { error } = await tbl()
          .delete()
          .eq('user_id', userId)
          .eq('album_id', id)
        if (error) throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FAVORITE_ALBUMS_KEY })
    },
  })
}

export function useBulkFavoriteAlbums() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id)

  return useMutation({
    mutationFn: async ({ ids, isFavorite }: { ids: string[]; isFavorite: boolean }) => {
      if (!userId) throw new Error('Não autenticado')

      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE)

        if (isFavorite) {
          const rows = chunk.map((album_id) => ({ user_id: userId, album_id }))
          const { error } = await tbl()
            .upsert(rows, { onConflict: 'user_id,album_id', ignoreDuplicates: true })
          if (error) throw error
        } else {
          const { error } = await tbl()
            .delete()
            .eq('user_id', userId)
            .in('album_id', chunk)
          if (error) throw error
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FAVORITE_ALBUMS_KEY })
    },
  })
}
