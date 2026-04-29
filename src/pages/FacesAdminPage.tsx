import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import { Play, Loader2, ShieldAlert } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { toast } from 'sonner'

async function fetchCounts() {
  const [pending, total, people] = await Promise.all([
    supabase.rpc('pending_face_assets_count'),
    supabase.from('assets').select('id', { count: 'exact', head: true }).like('mime_type', 'image/%').eq('is_trashed', false),
    supabase.from('people').select('id', { count: 'exact', head: true }).eq('is_hidden', false),
  ])
  return {
    pending: Number(pending.data ?? 0),
    totalImages: Number(total.count ?? 0),
    peopleCount: Number(people.count ?? 0),
  }
}

async function fetchIsAdmin(userId: string | undefined) {
  if (!userId) return false
  const { data, error } = await supabase.from('profiles').select('is_admin').eq('id', userId).maybeSingle()
  if (error) {
    console.warn('[faces admin] failed to load profile', error)
    return false
  }
  return Boolean(data?.is_admin)
}

export function FacesAdminPage() {
  const user = useAuthStore((s) => s.user)
  const queryClient = useQueryClient()
  const [running, setRunning] = useState(false)
  const [lastRun, setLastRun] = useState<{ processed: number; remaining: number } | null>(null)

  const { data: isAdmin = false, isLoading: isAdminLoading } = useQuery({
    queryKey: ['faces', 'is-admin', user?.id],
    queryFn: () => fetchIsAdmin(user?.id),
    enabled: Boolean(user?.id),
  })
  const { data, isLoading } = useQuery({
    queryKey: ['faces', 'admin-counts'],
    queryFn: fetchCounts,
    enabled: isAdmin,
  })

  if (isAdminLoading) {
    return (
      <div className="flex flex-col h-full">
        <Header title="Reconhecimento facial — admin" />
        <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
          Carregando...
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col h-full">
        <Header title="Reconhecimento facial — admin" />
        <div className="flex h-[60vh] flex-col items-center justify-center text-center">
          <ShieldAlert className="h-12 w-12 text-muted-foreground" />
          <h2 className="mt-4 text-xl font-semibold">Acesso restrito</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Este painel está disponível apenas para administradores. Marque{' '}
            <code>profiles.is_admin = true</code> para o seu usuário no Supabase.
          </p>
        </div>
      </div>
    )
  }

  const runBatch = async (batch: number) => {
    setRunning(true)
    try {
      const { data: resp, error } = await supabase.functions.invoke('backfill-faces', {
        body: { batch },
      })
      if (error) throw error
      if (!resp?.success) throw new Error(resp?.error || 'Falha no backfill')
      setLastRun({ processed: resp.processed, remaining: resp.remaining })
      toast.success(`Lote processado: ${resp.processed} fotos. Restantes: ${resp.remaining}`)
      queryClient.invalidateQueries({ queryKey: ['faces', 'admin-counts'] })
      queryClient.invalidateQueries({ queryKey: ['people'] })
    } catch (err) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : 'Erro no backfill')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <Header title="Reconhecimento facial — admin" />
      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-4">
        <div className="max-w-2xl space-y-6">
          <section className="rounded-lg border border-border p-4">
            <h2 className="text-lg font-semibold mb-2">Status</h2>
            {isLoading ? (
              <div className="h-20 animate-pulse rounded bg-muted" />
            ) : (
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Pessoas</p>
                  <p className="text-2xl font-semibold">{data?.peopleCount ?? 0}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Fotos no total</p>
                  <p className="text-2xl font-semibold">{data?.totalImages ?? 0}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Pendentes</p>
                  <p className="text-2xl font-semibold">{data?.pending ?? 0}</p>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-lg border border-border p-4 space-y-3">
            <div>
              <h2 className="text-lg font-semibold">Backfill</h2>
              <p className="text-sm text-muted-foreground">
                Processa fotos já existentes que ainda não passaram pelo reconhecimento facial.
                Aperte até "Pendentes" chegar em 0.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => runBatch(20)} disabled={running}>
                {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                Processar 20
              </Button>
              <Button onClick={() => runBatch(50)} disabled={running} variant="outline">
                Processar 50
              </Button>
              <Button onClick={() => runBatch(100)} disabled={running} variant="outline">
                Processar 100
              </Button>
            </div>
            {lastRun && (
              <p className="text-xs text-muted-foreground">
                Último lote: {lastRun.processed} processadas, {lastRun.remaining} restantes
              </p>
            )}
          </section>

          <section className="rounded-lg border border-border p-4 space-y-2">
            <h2 className="text-lg font-semibold">Reatribuir órfãos</h2>
            <p className="text-sm text-muted-foreground">
              Rostos detectados que ainda não foram agrupados em uma pessoa podem ser reagrupados
              assim que outros rostos parecidos chegarem. Esta ação dispara uma varredura manual.
            </p>
            <Button
              variant="outline"
              disabled={running}
              onClick={async () => {
                setRunning(true)
                try {
                  const { data: resp, error } = await supabase.functions.invoke('reassign-orphan-faces')
                  if (error) throw error
                  toast.success(`Reatribuídos: ${resp?.assigned ?? 0}`)
                  queryClient.invalidateQueries({ queryKey: ['people'] })
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Erro')
                } finally {
                  setRunning(false)
                }
              }}
            >
              Rodar varredura
            </Button>
          </section>
        </div>
      </div>
    </div>
  )
}
