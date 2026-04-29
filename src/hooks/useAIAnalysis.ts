import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { getThumbnailUrl } from '@/lib/storage'
import { toast } from 'sonner'

interface AnalyzeAssetParams {
  assetId: string
  thumbnailPath: string
  model?: 'gpt-4o' | 'gpt-4o-mini'
}

interface AnalysisResult {
  success: boolean
  assetId: string
  description: string
  tags: string[]
  totalTags: number
}

export function useAnalyzeAsset() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ assetId, thumbnailPath, model }: AnalyzeAssetParams): Promise<AnalysisResult> => {
      // Call edge function
      const { data, error } = await supabase.functions.invoke('analyze-image', {
        body: {
          assetId,
          thumbnailUrl: getThumbnailUrl(thumbnailPath),
          ...(model && { model }),
        },
      })

      if (error) {
        throw new Error(error.message || 'Falha na análise de IA')
      }

      if (!data.success) {
        throw new Error(data.error || 'Falha na análise de IA')
      }

      return data as AnalysisResult
    },
    onSuccess: (data) => {
      toast.success(`Análise concluída: ${data.tags.length} tags geradas`)
      queryClient.invalidateQueries({ queryKey: ['assets'] })
      queryClient.invalidateQueries({ queryKey: ['asset', data.assetId] })
    },
    onError: (error) => {
      console.error('AI analysis failed:', error)
      toast.error('Falha na análise de IA. Tente novamente.')
    },
  })
}

// Utility function for fire-and-forget analysis (used during upload)
export async function triggerAIAnalysis(assetId: string, thumbnailPath: string, model?: 'gpt-4o' | 'gpt-4o-mini'): Promise<void> {
  try {
    const { error } = await supabase.functions.invoke('analyze-image', {
      body: {
        assetId,
        thumbnailUrl: getThumbnailUrl(thumbnailPath),
        ...(model && { model }),
      },
    })

    if (error) {
      console.warn('AI analysis failed:', error.message)
    }
  } catch (err) {
    console.warn('AI analysis error:', err)
  }
}
