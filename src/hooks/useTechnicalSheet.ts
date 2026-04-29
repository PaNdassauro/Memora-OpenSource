import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Json, TechnicalSheet, Vendor } from '@/types/database.types'

const TECHNICAL_SHEETS_KEY = ['technical-sheets']

export type TechnicalSheetWithVendors = Omit<TechnicalSheet, 'vendors' | 'custom_data'> & {
  vendors: Vendor[]
  custom_data: Record<string, unknown>
}

const PAGE_SIZE = 1000

export function useAllTechnicalSheets() {
  return useQuery({
    queryKey: TECHNICAL_SHEETS_KEY,
    queryFn: async () => {
      const map = new Map<string, TechnicalSheetWithVendors>()
      let from = 0

      while (true) {
        const { data, error } = await supabase
          .from('technical_sheets')
          .select('*')
          .range(from, from + PAGE_SIZE - 1)

        if (error) throw error
        if (!data || data.length === 0) break

        for (const row of data) {
          map.set(row.album_id, {
            ...row,
            vendors: Array.isArray(row.vendors) ? (row.vendors as unknown as Vendor[]) : [],
            custom_data: (row.custom_data && typeof row.custom_data === 'object' && !Array.isArray(row.custom_data))
              ? row.custom_data as Record<string, unknown>
              : {},
          } as TechnicalSheetWithVendors)
        }

        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }

      return map
    },
  })
}

export function useTechnicalSheet(albumId: string | null) {
  return useQuery({
    queryKey: [...TECHNICAL_SHEETS_KEY, albumId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('technical_sheets')
        .select('*')
        .eq('album_id', albumId!)
        .maybeSingle()

      if (error) throw error
      if (!data) return null

      return {
        ...data,
        vendors: Array.isArray(data.vendors) ? (data.vendors as unknown as Vendor[]) : [],
        custom_data: (data.custom_data && typeof data.custom_data === 'object' && !Array.isArray(data.custom_data))
          ? data.custom_data as Record<string, unknown>
          : {},
      } as TechnicalSheetWithVendors
    },
    enabled: !!albumId,
  })
}

export function useUpsertTechnicalSheet() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      albumId,
      data,
    }: {
      albumId: string
      data: Partial<Omit<TechnicalSheet, 'id' | 'album_id' | 'created_at' | 'updated_at' | 'vendors' | 'custom_data'>> & {
        vendors?: Vendor[]
        custom_data?: Record<string, unknown>
      }
    }) => {
      const payload = {
        album_id: albumId,
        ...data,
        vendors: (data.vendors ?? []) as unknown as Json,
        custom_data: (data.custom_data ?? {}) as unknown as Json,
        updated_at: new Date().toISOString(),
      }

      const { data: result, error } = await supabase
        .from('technical_sheets')
        .upsert(payload, { onConflict: 'album_id' })
        .select()
        .single()

      if (error) throw error
      return result
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: TECHNICAL_SHEETS_KEY })
      queryClient.invalidateQueries({ queryKey: [...TECHNICAL_SHEETS_KEY, variables.albumId] })
    },
  })
}

export function useDeleteTechnicalSheet() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (albumId: string) => {
      const { error } = await supabase
        .from('technical_sheets')
        .delete()
        .eq('album_id', albumId)

      if (error) throw error
    },
    onSuccess: (_data, albumId) => {
      queryClient.invalidateQueries({ queryKey: TECHNICAL_SHEETS_KEY })
      queryClient.invalidateQueries({ queryKey: [...TECHNICAL_SHEETS_KEY, albumId] })
    },
  })
}
