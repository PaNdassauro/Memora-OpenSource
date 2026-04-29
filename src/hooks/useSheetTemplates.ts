import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { requireUserId } from '@/stores/authStore'
import type { Json } from '@/types/database.types'
import {
  getWeddingSeedSections,
  type TemplateDefinition,
  type TemplateSection,
} from '@/lib/sheetTemplates'

const SHEET_TEMPLATES_KEY = ['sheet-templates']

function dbRowToDefinition(row: {
  id: string
  name: string
  sections: Json
}): TemplateDefinition {
  return {
    id: row.id,
    name: row.name,
    sections: Array.isArray(row.sections)
      ? (row.sections as unknown as TemplateSection[])
      : [],
  }
}

export function useSheetTemplates() {
  return useQuery({
    queryKey: SHEET_TEMPLATES_KEY,
    queryFn: async (): Promise<TemplateDefinition[]> => {
      const { data, error } = await supabase
        .from('sheet_templates')
        .select('*')
        .order('created_at')

      if (error) throw error

      // Seed the default "Casamento" template if no templates exist
      if (!data || data.length === 0) {
        const { data: seeded, error: seedError } = await supabase
          .from('sheet_templates')
          .insert({
            user_id: requireUserId(),
            name: 'Casamento',
            sections: getWeddingSeedSections() as unknown as Json,
          })
          .select()
          .single()

        if (seedError) throw seedError
        return [dbRowToDefinition(seeded)]
      }

      return data.map(dbRowToDefinition)
    },
  })
}

export function useCreateSheetTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ name, sections }: { name: string; sections: TemplateSection[] }) => {
      const { data, error } = await supabase
        .from('sheet_templates')
        .insert({
          user_id: requireUserId(),
          name,
          sections: sections as unknown as Json,
        })
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SHEET_TEMPLATES_KEY })
    },
  })
}

export function useUpdateSheetTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, name, sections }: { id: string; name: string; sections: TemplateSection[] }) => {
      const { data, error } = await supabase
        .from('sheet_templates')
        .update({
          name,
          sections: sections as unknown as Json,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SHEET_TEMPLATES_KEY })
    },
  })
}

export function useDeleteSheetTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('sheet_templates')
        .delete()
        .eq('id', id)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SHEET_TEMPLATES_KEY })
    },
  })
}
