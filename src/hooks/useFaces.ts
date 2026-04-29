import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { requireUserId } from '@/stores/authStore'
import type { AssetFace, Person } from '@/types/database.types'

const PEOPLE_KEY = ['people']
const FACES_KEY = ['asset_faces']
const PAGE_SIZE = 1000

export function usePerson(personId: string | undefined) {
  return useQuery({
    queryKey: [...PEOPLE_KEY, personId],
    enabled: !!personId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('people')
        .select('*')
        .eq('id', personId!)
        .single()
      if (error) throw error
      return data as Person
    },
  })
}

export function useFacesByAssetIds(assetIds: string[]) {
  return useQuery({
    queryKey: [...FACES_KEY, 'byAssets', assetIds.sort().join(',')],
    enabled: assetIds.length > 0,
    queryFn: async () => {
      const all: AssetFace[] = []
      const chunkSize = 100
      for (let c = 0; c < assetIds.length; c += chunkSize) {
        const chunk = assetIds.slice(c, c + chunkSize)
        let from = 0
        while (true) {
          const { data, error } = await supabase
            .from('asset_faces')
            .select('*')
            .in('asset_id', chunk)
            .range(from, from + PAGE_SIZE - 1)
          if (error) throw error
          if (!data || data.length === 0) break
          all.push(...data)
          if (data.length < PAGE_SIZE) break
          from += PAGE_SIZE
        }
      }
      return all
    },
  })
}

export function useFacesByPersonId(personId: string | undefined) {
  return useQuery({
    queryKey: [...FACES_KEY, 'byPerson', personId],
    enabled: !!personId,
    queryFn: async () => {
      const all: AssetFace[] = []
      let from = 0
      while (true) {
        const { data, error } = await supabase
          .from('asset_faces')
          .select('*')
          .eq('person_id', personId!)
          .range(from, from + PAGE_SIZE - 1)
        if (error) throw error
        if (!data || data.length === 0) break
        all.push(...data)
        if (data.length < PAGE_SIZE) break
        from += PAGE_SIZE
      }
      return all
    },
  })
}

export function useRenamePerson() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { error } = await supabase
        .from('people')
        .update({ name, updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PEOPLE_KEY })
    },
  })
}

export function useHidePerson() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('people')
        .update({ is_hidden: true, updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PEOPLE_KEY })
    },
  })
}

export function useMergePeople() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ sourceId, targetId }: { sourceId: string; targetId: string }) => {
      const { data, error } = await supabase.rpc('merge_people', {
        p_source_id: sourceId,
        p_target_id: targetId,
      })
      if (error) throw error
      return Number(data ?? 0)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PEOPLE_KEY })
      queryClient.invalidateQueries({ queryKey: FACES_KEY })
    },
  })
}

export function useUnassignFace() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (faceId: string) => {
      const { error } = await supabase.rpc('unassign_face', { p_face_id: faceId })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FACES_KEY })
      queryClient.invalidateQueries({ queryKey: PEOPLE_KEY })
    },
  })
}

export function useAssignFaceToPerson() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ faceId, personId }: { faceId: string; personId: string }) => {
      const { error } = await supabase
        .from('asset_faces')
        .update({ person_id: personId, source_type: 'manual' })
        .eq('id', faceId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FACES_KEY })
      queryClient.invalidateQueries({ queryKey: PEOPLE_KEY })
    },
  })
}

export function useCreatePersonFromFace() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ faceId, name }: { faceId: string; name: string }) => {
      const { data: person, error: personErr } = await supabase
        .from('people')
        .insert({
          user_id: requireUserId(),
          name,
          cover_face_id: faceId,
          face_count: 1,
        })
        .select()
        .single()
      if (personErr) throw personErr

      const { error: assignErr } = await supabase
        .from('asset_faces')
        .update({ person_id: person.id })
        .eq('id', faceId)
      if (assignErr) throw assignErr

      return person as Person
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PEOPLE_KEY })
      queryClient.invalidateQueries({ queryKey: FACES_KEY })
    },
  })
}

/** Fire-and-forget trigger invoked from upload hooks. Never throws. */
export async function triggerFaceDetection(assetId: string): Promise<void> {
  try {
    const { error } = await supabase.functions.invoke('detect-faces', {
      body: { assetId },
    })
    if (error) console.warn('detect-faces failed:', error.message)
  } catch (err) {
    console.warn('detect-faces error:', err)
  }
}
