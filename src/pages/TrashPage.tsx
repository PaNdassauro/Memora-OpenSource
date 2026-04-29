import { toast } from 'sonner'
import { useQuery } from '@tanstack/react-query'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/button'
import { AssetGrid } from '@/components/assets/AssetGrid'
import { AssetViewer } from '@/components/assets/AssetViewer'
import { SelectionToolbar } from '@/components/assets/SelectionToolbar'
import { GridSkeleton } from '@/components/ui/grid-skeleton'
import { useBulkDelete } from '@/hooks/useAssets'
import { useInfiniteAssets } from '@/hooks/useInfiniteAssets'
import { supabase } from '@/lib/supabase'
import { t } from '@/lib/i18n'
import { Trash2, AlertTriangle } from 'lucide-react'

export function TrashPage() {
  const { assets, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteAssets({
    isTrashed: true,
    orderBy: 'created_at',
    orderDir: 'desc',
  })

  // Banner: count of items in trash expiring in <7 days (total, not just loaded).
  const { data: expiringSoonCount = 0 } = useQuery({
    queryKey: ['assets-trash-expiring-count'],
    queryFn: async () => {
      const cutoff = new Date(Date.now() - 23 * 24 * 60 * 60 * 1000).toISOString()
      const { count, error } = await supabase
        .from('assets')
        .select('*', { count: 'exact', head: true })
        .eq('is_trashed', true)
        .lt('trashed_at', cutoff)
      if (error) throw error
      return count ?? 0
    },
  })

  const bulkDelete = useBulkDelete()
  const hasAssets = assets.length > 0
  const assetIds = assets.map((a) => a.id)

  const handleEmptyTrash = async () => {
    // Fetch every trashed asset id so we can purge the full set, not only loaded pages.
    const allIds: string[] = []
    let from = 0
    const PAGE = 1000
    while (true) {
      const { data, error } = await supabase
        .from('assets')
        .select('id')
        .eq('is_trashed', true)
        .range(from, from + PAGE - 1)
      if (error) {
        toast.error('Erro ao esvaziar lixeira')
        return
      }
      if (!data || data.length === 0) break
      allIds.push(...data.map((r) => r.id))
      if (data.length < PAGE) break
      from += PAGE
    }

    if (allIds.length === 0) return
    if (!confirm(`Excluir permanentemente ${allIds.length} item(ns)? Esta ação não pode ser desfeita.`)) return

    try {
      await bulkDelete.mutateAsync(allIds)
      toast.success('Lixeira esvaziada')
    } catch {
      toast.error('Erro ao esvaziar lixeira')
    }
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        title={t.trash.title}
        showSearch={false}
        rightAction={
          hasAssets ? (
            <Button
              size="sm"
              variant="destructive"
              onClick={handleEmptyTrash}
              disabled={bulkDelete.isPending}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {t.actions.emptyTrash}
            </Button>
          ) : undefined
        }
      />
      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-4">
        <div className="mb-4 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Trash2 className="h-4 w-4" />
            <span>{t.trash.autoDeleteWarning}</span>
          </div>
          {expiringSoonCount > 0 && (
            <div className="mt-2 flex items-center gap-2 text-orange-500">
              <AlertTriangle className="h-4 w-4" />
              <span>
                {expiringSoonCount} {expiringSoonCount === 1 ? 'item será excluído' : 'itens serão excluídos'} em menos de 7 dias
              </span>
            </div>
          )}
        </div>

        {isLoading && !hasAssets ? (
          <GridSkeleton count={8} />
        ) : hasAssets ? (
          <div className="animate-fade-in">
            <AssetGrid
              assets={assets}
              useWindowScroll
              hasNextPage={hasNextPage}
              fetchNextPage={fetchNextPage}
              isFetchingNextPage={isFetchingNextPage}
            />
          </div>
        ) : (
          <div className="flex h-[50vh] flex-col items-center justify-center text-center animate-fade-in-up">
            <div className="rounded-full bg-muted p-6">
              <Trash2 className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">{t.trash.empty}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t.trash.emptyDescription}
            </p>
          </div>
        )}
      </div>
      <AssetViewer assetIds={assetIds} />
      <SelectionToolbar isTrashView />
    </div>
  )
}
