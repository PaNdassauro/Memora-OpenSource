import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

const ALBUMS_KEY = ['albums']

const PAGE_SIZE = 1000

/** Collect all unique tags used across albums */
export function useAllAlbumTags() {
  return useQuery({
    queryKey: [...ALBUMS_KEY, 'all-tags'],
    queryFn: async () => {
      const allTags = new Set<string>()
      let from = 0

      while (true) {
        const { data, error } = await supabase
          .from('albums')
          .select('tags')
          .not('tags', 'is', null)
          .range(from, from + PAGE_SIZE - 1)

        if (error) throw error
        if (!data || data.length === 0) break

        data.forEach((album) => {
          album.tags?.forEach((tag: string) => allTags.add(tag))
        })

        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      return Array.from(allTags).sort()
    },
  })
}

/** Add a tag to an album */
export function useAddTagToAlbum() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ albumId, tag }: { albumId: string; tag: string }) => {
      const { data: album, error: fetchError } = await supabase
        .from('albums')
        .select('tags')
        .eq('id', albumId)
        .single()

      if (fetchError) throw fetchError

      const currentTags: string[] = album.tags || []
      if (currentTags.includes(tag)) return

      const { error } = await supabase
        .from('albums')
        .update({ tags: [...currentTags, tag], updated_at: new Date().toISOString() })
        .eq('id', albumId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}

/** Remove a tag from an album */
export function useRemoveTagFromAlbum() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ albumId, tag }: { albumId: string; tag: string }) => {
      const { data: album, error: fetchError } = await supabase
        .from('albums')
        .select('tags')
        .eq('id', albumId)
        .single()

      if (fetchError) throw fetchError

      const currentTags: string[] = album.tags || []
      const newTags = currentTags.filter((t: string) => t !== tag)

      const { error } = await supabase
        .from('albums')
        .update({ tags: newTags, updated_at: new Date().toISOString() })
        .eq('id', albumId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALBUMS_KEY })
    },
  })
}
