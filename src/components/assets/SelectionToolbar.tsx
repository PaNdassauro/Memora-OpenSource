import { useState } from 'react'
import { X, Star, Archive, Trash2, FolderPlus, RotateCcw, Trash, Sparkles, MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useUIStore } from '@/stores/uiStore'
import {
  useBulkArchive,
  useBulkTrash,
  useBulkRestore,
  useBulkDelete,
} from '@/hooks/useAssets'
import { useBulkFavorite } from '@/hooks/useFavorites'
import { triggerAIAnalysis } from '@/hooks/useAIAnalysis'
import { supabase } from '@/lib/supabase'
import { AddSelectedToAlbumDialog } from './AddSelectedToAlbumDialog'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface SelectionToolbarProps {
  /** Show trash-specific actions (restore, delete permanently) */
  isTrashView?: boolean
  /** Show archive-specific actions (unarchive) */
  isArchiveView?: boolean
  /** Show favorite-specific actions (unfavorite) */
  isFavoritesView?: boolean
}

export function SelectionToolbar({
  isTrashView = false,
  isArchiveView = false,
  isFavoritesView = false,
}: SelectionToolbarProps) {
  const { selectedAssetIds, clearSelection } = useUIStore()
  const [albumDialogOpen, setAlbumDialogOpen] = useState(false)
  const [aiPending, setAiPending] = useState(false)
  const isMobile = useIsMobile()

  const bulkFavorite = useBulkFavorite()
  const bulkArchive = useBulkArchive()
  const bulkTrash = useBulkTrash()
  const bulkRestore = useBulkRestore()
  const bulkDelete = useBulkDelete()

  const selectedCount = selectedAssetIds.size
  const selectedIds = Array.from(selectedAssetIds)

  if (selectedCount === 0) {
    return null
  }

  const handleFavorite = async () => {
    try {
      await bulkFavorite.mutateAsync({
        ids: selectedIds,
        isFavorite: !isFavoritesView,
      })
      toast.success(
        isFavoritesView
          ? `${selectedCount} foto(s) removida(s) dos favoritos`
          : `${selectedCount} foto(s) adicionada(s) aos favoritos`
      )
      clearSelection()
    } catch {
      toast.error('Erro ao atualizar favoritos')
    }
  }

  const handleArchive = async () => {
    try {
      await bulkArchive.mutateAsync({
        ids: selectedIds,
        isArchived: !isArchiveView,
      })
      toast.success(
        isArchiveView
          ? `${selectedCount} foto(s) desarquivada(s)`
          : `${selectedCount} foto(s) arquivada(s)`
      )
      clearSelection()
    } catch {
      toast.error('Erro ao arquivar fotos')
    }
  }

  const handleTrash = async () => {
    try {
      await bulkTrash.mutateAsync(selectedIds)
      toast.success(`${selectedCount} foto(s) movida(s) para a lixeira`)
      clearSelection()
    } catch {
      toast.error('Erro ao mover para lixeira')
    }
  }

  const handleRestore = async () => {
    try {
      await bulkRestore.mutateAsync(selectedIds)
      toast.success(`${selectedCount} foto(s) restaurada(s)`)
      clearSelection()
    } catch {
      toast.error('Erro ao restaurar fotos')
    }
  }

  const handleDeletePermanently = async () => {
    if (!confirm(`Excluir ${selectedCount} foto(s) permanentemente? Esta ação não pode ser desfeita.`)) {
      return
    }
    try {
      await bulkDelete.mutateAsync(selectedIds)
      toast.success(`${selectedCount} foto(s) excluída(s) permanentemente`)
      clearSelection()
    } catch {
      toast.error('Erro ao excluir fotos')
    }
  }

  const handleAI = async () => {
    setAiPending(true)
    try {
      const { data } = await supabase
        .from('assets')
        .select('id, thumbnail_path')
        .in('id', selectedIds)
        .not('thumbnail_path', 'is', null)
      if (data) {
        for (const a of data) {
          if (a.thumbnail_path) triggerAIAnalysis(a.id, a.thumbnail_path, 'gpt-4o-mini')
        }
        toast.success(`IA iniciada para ${data.length} fotos`)
      }
      clearSelection()
    } catch {
      toast.error('Erro ao iniciar análise de IA')
    } finally {
      setAiPending(false)
    }
  }

  const isPending =
    bulkFavorite.isPending ||
    bulkArchive.isPending ||
    bulkTrash.isPending ||
    bulkRestore.isPending ||
    bulkDelete.isPending ||
    aiPending

  return (
    <>
      <div
        className={cn(
          'fixed z-50 animate-in slide-in-from-bottom-4 fade-in duration-200',
          'flex items-center gap-1 bg-background/80 px-3 py-2.5 backdrop-blur-xl',
          'border border-white/10 shadow-2xl shadow-black/20',
          isMobile
            ? 'bottom-0 left-0 right-0 rounded-t-xl border-x-0 border-b-0'
            : 'bottom-6 left-1/2 -translate-x-1/2 rounded-full'
        )}
      >
        <span className="text-sm font-medium whitespace-nowrap px-2">
          {selectedCount}
        </span>

        <div className="h-5 w-px bg-white/20" />

        {/* Actions */}
        {isTrashView ? (
          <>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleRestore} disabled={isPending} title={t.actions.restore}>
              <RotateCcw className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive hover:text-destructive" onClick={handleDeletePermanently} disabled={isPending} title={t.actions.deletePermanently}>
              <Trash className="h-4 w-4" />
            </Button>
          </>
        ) : isMobile ? (
          // Mobile: icons only + overflow menu
          <>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setAlbumDialogOpen(true)} disabled={isPending} title={t.actions.addToAlbum}>
              <FolderPlus className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleAI} disabled={isPending} title="IA">
              <Sparkles className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleFavorite} disabled={isPending} title={isFavoritesView ? t.actions.unfavorite : t.actions.favorite}>
              <Star className={cn('h-4 w-4', isFavoritesView && 'fill-current text-yellow-400')} />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9" disabled={isPending}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleArchive}>
                  <Archive className={cn('mr-2 h-4 w-4', isArchiveView && 'fill-current')} />
                  {isArchiveView ? t.actions.unarchive : t.actions.archive}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleTrash} className="text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" />
                  {t.actions.delete}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : (
          <>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setAlbumDialogOpen(true)} disabled={isPending} title={t.actions.addToAlbum}>
              <FolderPlus className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleAI} disabled={isPending} title="IA">
              <Sparkles className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleFavorite} disabled={isPending} title={isFavoritesView ? t.actions.unfavorite : t.actions.favorite}>
              <Star className={cn('h-4 w-4', isFavoritesView && 'fill-current text-yellow-400')} />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleArchive} disabled={isPending} title={isArchiveView ? t.actions.unarchive : t.actions.archive}>
              <Archive className={cn('h-4 w-4', isArchiveView && 'fill-current')} />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive hover:text-destructive" onClick={handleTrash} disabled={isPending} title={t.actions.delete}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </>
        )}

        <div className="h-5 w-px bg-white/20" />

        <Button variant="ghost" size="icon" onClick={clearSelection} className="h-9 w-9" title={t.actions.deselectAll}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Add to Album Dialog */}
      <AddSelectedToAlbumDialog
        open={albumDialogOpen}
        onOpenChange={setAlbumDialogOpen}
        assetIds={selectedIds}
        onSuccess={clearSelection}
      />
    </>
  )
}
