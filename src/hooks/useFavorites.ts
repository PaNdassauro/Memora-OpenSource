import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'

const FAVORITES_KEY = ['favorites']
const PAGE_SIZE = 1000
const BATCH_SIZE = 200

export function useFavoriteIds() {
  const userId = useAuthStore((s) => s.user?.id)

  return useQuery({
    queryKey: [...FAVORITES_KEY, userId],
    queryFn: async () => {
      if (!userId) return new Set<string>()

      const ids: string[] = []
      let from = 0

      while (true) {
        const { data, error } = await supabase
          .from('user_asset_favorites')
          .select('asset_id')
          .eq('user_id', userId)
          .range(from, from + PAGE_SIZE - 1)

        if (error) throw error
        if (!data || data.length === 0) break

        ids.push(...data.map((r) => r.asset_id))
        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      return new Set(ids)
    },
    enabled: !!userId,
  })
}

export function useToggleFavorite() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id)

  return useMutation({
    mutationFn: async ({ id, isFavorite }: { id: string; isFavorite: boolean }) => {
      if (!userId) throw new Error('Não autenticado')

      if (isFavorite) {
        const { error } = await supabase
          .from('user_asset_favorites')
          .insert({ user_id: userId, asset_id: id })
        if (error && error.code !== '23505') throw error
      } else {
        const { error } = await supabase
          .from('user_asset_favorites')
          .delete()
          .eq('user_id', userId)
          .eq('asset_id', id)
        if (error) throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FAVORITES_KEY })
    },
  })
}

export function useBulkFavorite() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id)

  return useMutation({
    mutationFn: async ({ ids, isFavorite }: { ids: string[]; isFavorite: boolean }) => {
      if (!userId) throw new Error('Não autenticado')

      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE)

        if (isFavorite) {
          const rows = chunk.map((asset_id) => ({ user_id: userId, asset_id }))
          const { error } = await supabase
            .from('user_asset_favorites')
            .upsert(rows, { onConflict: 'user_id,asset_id', ignoreDuplicates: true })
          if (error) throw error
        } else {
          const { error } = await supabase
            .from('user_asset_favorites')
            .delete()
            .eq('user_id', userId)
            .in('asset_id', chunk)
          if (error) throw error
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FAVORITES_KEY })
    },
  })
}
