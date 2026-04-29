import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

const ASSETS_KEY = ['assets']

// Get all unique tags used across all assets
const PAGE_SIZE = 1000

export function useAllTags() {
  return useQuery({
    queryKey: [...ASSETS_KEY, 'all-tags'],
    queryFn: async () => {
      const allTags = new Set<string>()
      let from = 0

      while (true) {
        const { data, error } = await supabase
          .from('assets')
          .select('tags')
          .not('tags', 'is', null)
          .range(from, from + PAGE_SIZE - 1)

        if (error) throw error
        if (!data || data.length === 0) break

        data.forEach((asset) => {
          asset.tags?.forEach((tag: string) => allTags.add(tag))
        })

        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      return Array.from(allTags).sort()
    },
  })
}

// Update tags for a single asset
export function useUpdateAssetTags() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ assetId, tags }: { assetId: string; tags: string[] }) => {
      const { error } = await supabase
        .from('assets')
        .update({ tags, updated_at: new Date().toISOString() })
        .eq('id', assetId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

// Add a tag to an asset
export function useAddTagToAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ assetId, tag }: { assetId: string; tag: string }) => {
      // First get current tags
      const { data: asset, error: fetchError } = await supabase
        .from('assets')
        .select('tags')
        .eq('id', assetId)
        .single()

      if (fetchError) throw fetchError

      const currentTags = asset.tags || []
      if (currentTags.includes(tag)) return // Tag already exists

      const newTags = [...currentTags, tag]

      const { error } = await supabase
        .from('assets')
        .update({ tags: newTags, updated_at: new Date().toISOString() })
        .eq('id', assetId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

// Remove a tag from an asset
export function useRemoveTagFromAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ assetId, tag }: { assetId: string; tag: string }) => {
      // First get current tags
      const { data: asset, error: fetchError } = await supabase
        .from('assets')
        .select('tags')
        .eq('id', assetId)
        .single()

      if (fetchError) throw fetchError

      const currentTags = asset.tags || []
      const newTags = currentTags.filter((t: string) => t !== tag)

      const { error } = await supabase
        .from('assets')
        .update({ tags: newTags, updated_at: new Date().toISOString() })
        .eq('id', assetId)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}

// Add a tag to multiple assets
export function useAddTagToAssets() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ assetIds, tag }: { assetIds: string[]; tag: string }) => {
      // Get current tags for all assets (batched)
      const BATCH_SIZE = 200
      const assets: { id: string; tags: string[] | null }[] = []
      for (let i = 0; i < assetIds.length; i += BATCH_SIZE) {
        const chunk = assetIds.slice(i, i + BATCH_SIZE)
        const { data, error: fetchError } = await supabase
          .from('assets')
          .select('id, tags')
          .in('id', chunk)

        if (fetchError) throw fetchError
        if (data) assets.push(...data)
      }

      // Update each asset
      for (const asset of assets || []) {
        const currentTags = asset.tags || []
        if (!currentTags.includes(tag)) {
          const newTags = [...currentTags, tag]
          await supabase
            .from('assets')
            .update({ tags: newTags, updated_at: new Date().toISOString() })
            .eq('id', asset.id)
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY })
    },
  })
}
