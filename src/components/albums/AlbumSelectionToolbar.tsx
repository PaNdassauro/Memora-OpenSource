import { useState, useCallback } from 'react'
import { FolderTree, MapPin, Calendar, Sparkles, Trash2, X, Star, Archive } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { GroupAlbumsDialog } from './GroupAlbumsDialog'
import { BulkLocationEditDialog } from '@/components/assets/BulkLocationEditDialog'
import { BulkDateEditDialog } from '@/components/assets/BulkDateEditDialog'
import { useUIStore } from '@/stores/uiStore'
import { useDeleteAlbum, useBulkArchiveAlbums } from '@/hooks/useAlbums'
import { useFavoriteAlbumIds, useBulkFavoriteAlbums } from '@/hooks/useFavoriteAlbums'
import { supabase } from '@/lib/supabase'
import { triggerAIAnalysis } from '@/hooks/useAIAnalysis'

interface AlbumSelectionToolbarProps {
  /** When the user is browsing the archive view, the Archive button toggles to "unarchive". */
  isArchiveView?: boolean
}

const PAGE_SIZE = 1000

async function resolveAlbumIds(albumIds: string[]): Promise<string[]> {
  const allChildIds: string[] = []
  let from = 0
  while (true) {
    const { data } = await supabase
      .from('albums')
      .select('id')
      .in('parent_album_id', albumIds)
      .range(from, from + PAGE_SIZE - 1)
    if (!data || data.length === 0) break
    allChildIds.push(...data.map(c => c.id))
    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return [...new Set([...albumIds, ...allChildIds])]
}

async function getAssetIdsForAlbums(albumIds: string[]): Promise<string[]> {
  const resolved = await resolveAlbumIds(albumIds)
  const allAssetIds: string[] = []
  let from = 0
  while (true) {
    const { data } = await supabase
      .from('album_assets')
      .select('asset_id')
      .in('album_id', resolved)
      .range(from, from + PAGE_SIZE - 1)
    if (!data || data.length === 0) break
    allAssetIds.push(...data.map(d => d.asset_id))
    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return [...new Set(allAssetIds)]
}

async function getAssetsForAI(albumIds: string[]) {
  const resolved = await resolveAlbumIds(albumIds)
  const seen = new Set<string>()
  const assets: { id: string; thumbnail_path: string }[] = []
  let from = 0
  while (true) {
    const { data } = await supabase
      .from('album_assets')
      .select('asset:assets!inner(id, thumbnail_path)')
      .in('album_id', resolved)
      .range(from, from + PAGE_SIZE - 1)
    if (!data || data.length === 0) break
    for (const d of data) {
      const a = d.asset as unknown as { id: string; thumbnail_path: string | null }
      if (a?.thumbnail_path && !seen.has(a.id)) {
        seen.add(a.id)
        assets.push({ id: a.id, thumbnail_path: a.thumbnail_path })
      }
    }
    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return assets
}

export function AlbumSelectionToolbar({ isArchiveView = false }: AlbumSelectionToolbarProps = {}) {
  const { selectedAlbumIds, clearAlbumSelection } = useUIStore()
  const deleteAlbum = useDeleteAlbum()
  const bulkFavorite = useBulkFavoriteAlbums()
  const bulkArchive = useBulkArchiveAlbums()
  const { data: favoriteAlbumIds } = useFavoriteAlbumIds()
  const [groupDialogOpen, setGroupDialogOpen] = useState(false)
  const [locationDialogOpen, setLocationDialogOpen] = useState(false)
  const [dateDialogOpen, setDateDialogOpen] = useState(false)
  const [resolvedAssetIds, setResolvedAssetIds] = useState<string[]>([])
  const [aiPending, setAiPending] = useState(false)
  const count = selectedAlbumIds.size

  // Favorite toggle: if majority of selected are already favorites, unfavorite all; else favorite all.
  const selectedIds = Array.from(selectedAlbumIds)
  const favCount = selectedIds.filter((id) => favoriteAlbumIds?.has(id)).length
  const willFavorite = favCount < selectedIds.length / 2

  const resolveAssets = useCallback(async () => {
    const ids = await getAssetIdsForAlbums(Array.from(selectedAlbumIds))
    setResolvedAssetIds(ids)
    return ids
  }, [selectedAlbumIds])

  const handleLocation = async () => {
    await resolveAssets()
    setLocationDialogOpen(true)
  }

  const handleDate = async () => {
    await resolveAssets()
    setDateDialogOpen(true)
  }

  const handleAI = async () => {
    setAiPending(true)
    try {
      const assets = await getAssetsForAI(Array.from(selectedAlbumIds))
      for (const asset of assets) {
        triggerAIAnalysis(asset.id, asset.thumbnail_path, 'gpt-4o-mini')
      }
      toast.success(`IA iniciada para ${assets.length} fotos`)
      clearAlbumSelection()
    } catch {
      toast.error('Erro ao iniciar análise de IA')
    } finally {
      setAiPending(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm(`Excluir ${count} álbum(ns)? As fotos não serão excluídas.`)) return
    try {
      for (const id of selectedAlbumIds) {
        await deleteAlbum.mutateAsync(id)
      }
      clearAlbumSelection()
      toast.success(`${count} álbum(ns) excluído(s)`)
    } catch {
      toast.error('Erro ao excluir álbuns')
    }
  }

  const handleFavorite = async () => {
    try {
      await bulkFavorite.mutateAsync({ ids: selectedIds, isFavorite: willFavorite })
      toast.success(willFavorite ? `${count} álbum(ns) favoritado(s)` : `${count} álbum(ns) desfavoritado(s)`)
      clearAlbumSelection()
    } catch {
      toast.error('Erro ao atualizar favoritos')
    }
  }

  const handleArchive = async () => {
    const archive = !isArchiveView
    const action = archive ? 'Arquivar' : 'Desarquivar'
    const cascade = archive ? 'Todas as fotos também serão arquivadas.' : 'As fotos voltam para a biblioteca.'
    if (!confirm(`${action} ${count} álbum(ns)? ${cascade}`)) return
    try {
      await bulkArchive.mutateAsync({ ids: selectedIds, isArchived: archive })
      toast.success(archive ? `${count} álbum(ns) arquivado(s)` : `${count} álbum(ns) desarquivado(s)`)
      clearAlbumSelection()
    } catch {
      toast.error('Erro ao atualizar arquivo')
    }
  }

  if (count === 0) return null

  return (
    <>
      <div className="fixed z-50 bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-background/80 px-3 py-2.5 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/20 rounded-full animate-in slide-in-from-bottom-4 fade-in duration-200">
        <span className="text-sm font-medium whitespace-nowrap px-2">
          {count}
        </span>

        <div className="h-5 w-px bg-white/20" />

        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setGroupDialogOpen(true)} title="Agrupar">
          <FolderTree className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleAI} disabled={aiPending} title="IA">
          <Sparkles className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleLocation} title="Local">
          <MapPin className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleDate} title="Data">
          <Calendar className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleFavorite} disabled={bulkFavorite.isPending} title={willFavorite ? 'Favoritar' : 'Desfavoritar'}>
          <Star className={willFavorite ? 'h-4 w-4' : 'h-4 w-4 fill-current text-yellow-400'} />
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleArchive} disabled={bulkArchive.isPending} title={isArchiveView ? 'Desarquivar' : 'Arquivar'}>
          <Archive className={isArchiveView ? 'h-4 w-4 fill-current' : 'h-4 w-4'} />
        </Button>
        <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive hover:text-destructive" onClick={handleDelete} title="Excluir">
          <Trash2 className="h-4 w-4" />
        </Button>

        <div className="h-5 w-px bg-white/20" />

        <Button variant="ghost" size="icon" onClick={clearAlbumSelection} className="h-9 w-9">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <GroupAlbumsDialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen} />

      {resolvedAssetIds.length > 0 && (
        <>
          <BulkLocationEditDialog
            assetIds={resolvedAssetIds}
            open={locationDialogOpen}
            onOpenChange={setLocationDialogOpen}
          />
          <BulkDateEditDialog
            assetIds={resolvedAssetIds}
            open={dateDialogOpen}
            onOpenChange={setDateDialogOpen}
          />
        </>
      )}
    </>
  )
}
