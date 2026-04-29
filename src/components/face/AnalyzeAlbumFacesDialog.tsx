import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import { Loader2, Play, Scan, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  albumId: string
  albumName: string
}

const BATCH_SIZE = 20

export function AnalyzeAlbumFacesDialog({ open, onOpenChange, albumId, albumName }: Props) {
  const queryClient = useQueryClient()
  const [running, setRunning] = useState(false)
  const [autoRun, setAutoRun] = useState(false)
  const [processed, setProcessed] = useState(0)

  const { data: pending, isLoading, refetch } = useQuery({
    queryKey: ['asset_faces', 'pending-in-album', albumId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('pending_face_assets_in_album_count', {
        p_album_id: albumId,
      })
      if (error) throw error
      return Number(data ?? 0)
    },
  })

  const runOnce = async (): Promise<{ processed: number; remaining: number } | null> => {
    setRunning(true)
    try {
      const { data, error } = await supabase.functions.invoke('backfill-faces', {
        body: { albumId, batch: BATCH_SIZE },
      })
      if (error) throw error
      if (!data?.success) throw new Error(data?.error || 'Falha no processamento')
      setProcessed((p) => p + data.processed)
      await refetch()
      queryClient.invalidateQueries({ queryKey: ['people'] })
      queryClient.invalidateQueries({ queryKey: ['asset_faces'] })
      return { processed: data.processed, remaining: data.remaining }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro no processamento')
      return null
    } finally {
      setRunning(false)
    }
  }

  // "Processar tudo": dispara lotes até esvaziar ou autoRun virar false.
  useEffect(() => {
    if (!autoRun || running) return
    let cancelled = false
    ;(async () => {
      const res = await runOnce()
      if (cancelled) return
      if (!res || res.remaining === 0) {
        setAutoRun(false)
        if (res?.remaining === 0) toast.success('Álbum processado')
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun, running, pending])

  // Reset counters when reopening
  useEffect(() => {
    if (open) setProcessed(0)
    if (!open) setAutoRun(false)
  }, [open])

  const total = pending ?? 0
  const done = total === 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scan className="h-5 w-5" />
            Analisar rostos do álbum
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            Álbum: <span className="text-foreground font-medium">{albumName}</span>
          </p>

          {isLoading ? (
            <div className="h-6 w-32 rounded bg-muted animate-pulse" />
          ) : done ? (
            <div className="flex items-center gap-2 text-green-500">
              <CheckCircle2 className="h-4 w-4" />
              <span>Todas as fotos já foram processadas.</span>
            </div>
          ) : (
            <>
              <p>
                <span className="text-2xl font-semibold">{total}</span>{' '}
                {total === 1 ? 'foto pendente' : 'fotos pendentes'}
              </p>
              {processed > 0 && (
                <p className="text-xs text-muted-foreground">
                  Já processadas nesta sessão: {processed}
                </p>
              )}
            </>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          {!done && (
            <>
              <Button onClick={runOnce} disabled={running || autoRun} variant="outline">
                {running && !autoRun ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Play className="mr-2 h-4 w-4" />
                )}
                Processar {Math.min(BATCH_SIZE, total)}
              </Button>
              <Button onClick={() => setAutoRun(!autoRun)} disabled={running && !autoRun}>
                {autoRun ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Parar
                  </>
                ) : (
                  'Processar tudo'
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
