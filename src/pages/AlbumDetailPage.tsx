import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, MoreHorizontal, Pencil, Trash2, ImagePlus, Image, MapPin, Calendar, FolderX, FolderPlus, ClipboardList, Tag, Star, Archive, Scan } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { AssetGrid } from '@/components/assets/AssetGrid'
import { AssetViewer } from '@/components/assets/AssetViewer'
import { SelectionToolbar } from '@/components/assets/SelectionToolbar'
import { EditAlbumDialog } from '@/components/albums/EditAlbumDialog'
import { AddToAlbumDialog } from '@/components/albums/AddToAlbumDialog'
import { SetCoverDialog } from '@/components/albums/SetCoverDialog'
import { BulkLocationEditDialog } from '@/components/assets/BulkLocationEditDialog'
import { BulkDateEditDialog } from '@/components/assets/BulkDateEditDialog'
import { TechnicalSheetPanel } from '@/components/albums/TechnicalSheetPanel'
import { AlbumTagsDialog } from '@/components/tags/AlbumTagsDialog'
import { AnalyzeAlbumFacesDialog } from '@/components/face/AnalyzeAlbumFacesDialog'
import { AlbumPeopleStrip } from '@/components/face/AlbumPeopleStrip'
import { Header } from '@/components/layout/Header'
import { useAlbum, useSubAlbums, useDeleteAlbum, useDeleteAlbumWithAssets, useToggleArchiveAlbum } from '@/hooks/useAlbums'
import { useInfiniteAlbumAssets, useAlbumAssetIds } from '@/hooks/useInfiniteAlbumAssets'
import { useFavoriteIds } from '@/hooks/useFavorites'
import { useFavoriteAlbumIds, useToggleFavoriteAlbum } from '@/hooks/useFavoriteAlbums'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { AlbumGrid } from '@/components/albums/AlbumGrid'
import { CreateAlbumDialog } from '@/components/albums/CreateAlbumDialog'
import { useUIStore } from '@/stores/uiStore'
import { t } from '@/lib/i18n'

export function AlbumDetailPage() {
  const { albumId } = useParams<{ albumId: string }>()
  const navigate = useNavigate()
  const { searchQuery, filters, hasActiveFilters } = useUIStore()
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 250)

  const { data: album, isLoading: albumLoading } = useAlbum(albumId || null)
  const { data: subAlbums, isSuccess: subAlbumsReady } = useSubAlbums(albumId || null)
  const subAlbumIds = subAlbums && subAlbums.length > 0 ? subAlbums.map(s => s.id) : undefined
  const { data: favoriteIds } = useFavoriteIds()

  const { assets, isLoading: assetsLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteAlbumAssets(
    subAlbumsReady ? (albumId || null) : null,
    subAlbumIds,
    {
      isFavorite: filters.isFavorite,
      favoriteIds,
      fileType: filters.fileType,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      country: filters.country,
      tags: filters.tags,
      search: debouncedSearch,
    }
  )

  // For bulk operations (delete-with-assets, set location/date) we need every id,
  // not just loaded pages. Cheap id-only fetch — also used as the source of truth
  // for "is this album empty" (so the empty-state never flashes during initial load).
  const { data: allAssetIds = [], isPending: idsPending } = useAlbumAssetIds(
    subAlbumsReady ? (albumId || null) : null,
    subAlbumIds
  )

  const deleteAlbum = useDeleteAlbum()
  const deleteAlbumWithAssets = useDeleteAlbumWithAssets()
  const toggleFavoriteAlbum = useToggleFavoriteAlbum()
  const toggleArchiveAlbum = useToggleArchiveAlbum()
  const { data: favoriteAlbumIds } = useFavoriteAlbumIds()
  const isAlbumFavorite = album ? (favoriteAlbumIds?.has(album.id) ?? false) : false
  const isAlbumArchived = album?.is_archived ?? false

  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [createSubAlbumOpen, setCreateSubAlbumOpen] = useState(false)
  const [addPhotosDialogOpen, setAddPhotosDialogOpen] = useState(false)
  const [setCoverDialogOpen, setSetCoverDialogOpen] = useState(false)
  const [bulkLocationDialogOpen, setBulkLocationDialogOpen] = useState(false)
  const [bulkDateDialogOpen, setBulkDateDialogOpen] = useState(false)
  const [technicalSheetOpen, setTechnicalSheetOpen] = useState(false)
  const [tagsDialogOpen, setTagsDialogOpen] = useState(false)
  const [analyzeFacesOpen, setAnalyzeFacesOpen] = useState(false)
  const assetIds = assets.map(a => a.id)

  const backPath = album?.parent_album_id ? `/albums/${album.parent_album_id}` : '/albums'

  const handleDelete = async () => {
    if (!album) return
    if (!confirm(`Excluir o álbum "${album.name}"? As fotos não serão excluídas.`)) return

    try {
      await deleteAlbum.mutateAsync(album.id)
      navigate(backPath)
    } catch (error) {
      console.error('Failed to delete album:', error)
    }
  }

  const handleDeleteWithAssets = async () => {
    if (!album) return
    const count = allAssetIds.length
    if (!confirm(`Excluir o álbum "${album.name}" e mover ${count} foto(s) para a lixeira?`)) return

    try {
      await deleteAlbumWithAssets.mutateAsync(album.id)
      navigate(backPath)
    } catch (error) {
      console.error('Failed to delete album with assets:', error)
    }
  }

  const handleAlbumFavorite = async () => {
    if (!album) return
    try {
      await toggleFavoriteAlbum.mutateAsync({ id: album.id, isFavorite: !isAlbumFavorite })
      toast.success(isAlbumFavorite ? 'Álbum removido dos favoritos' : 'Álbum favoritado')
    } catch {
      toast.error('Erro ao atualizar favorito')
    }
  }

  const handleAlbumArchive = async () => {
    if (!album) return
    const count = allAssetIds.length
    const action = isAlbumArchived ? 'Desarquivar' : 'Arquivar'
    const cascade = isAlbumArchived
      ? `As ${count} foto(s) voltam para a biblioteca.`
      : `Todas as ${count} foto(s) também irão para o arquivo.`
    if (!confirm(`${action} o álbum "${album.name}"? ${cascade}`)) return
    try {
      await toggleArchiveAlbum.mutateAsync({ id: album.id, isArchived: !isAlbumArchived })
      toast.success(isAlbumArchived ? 'Álbum desarquivado' : 'Álbum arquivado')
    } catch {
      toast.error('Erro ao atualizar arquivo')
    }
  }

  const hasAssets = assets.length > 0
  const hasAnyAssets = allAssetIds.length > 0
  // We don't yet know what the album contains (waiting on subAlbums or the id list).
  const isInitialLoad = albumLoading || !subAlbumsReady || idsPending
  // Album has photos but the first asset page hasn't rendered yet.
  const isLoadingFirstPage = !isInitialLoad && hasAnyAssets && !hasAssets && assetsLoading
  const showSkeleton = isInitialLoad || isLoadingFirstPage

  const albumActions = (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" onClick={() => setTagsDialogOpen(true)} aria-label="Tags" title="Tags">
        <Tag className="h-5 w-5" />
      </Button>
      <Button variant="ghost" size="icon" onClick={() => setTechnicalSheetOpen(true)} aria-label="Ficha Técnica" title="Ficha Técnica">
        <ClipboardList className="h-5 w-5" />
      </Button>
      <Button variant="ghost" size="icon" onClick={() => setCreateSubAlbumOpen(true)} aria-label={t.albums.createSubAlbum} title={t.albums.createSubAlbum}>
        <FolderPlus className="h-5 w-5" />
      </Button>
      <Button variant="ghost" size="icon" onClick={() => setAddPhotosDialogOpen(true)} aria-label="Adicionar Fotos" title="Adicionar Fotos">
        <ImagePlus className="h-5 w-5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleAlbumFavorite}
        disabled={toggleFavoriteAlbum.isPending || !album}
        aria-label={isAlbumFavorite ? 'Desfavoritar álbum' : 'Favoritar álbum'}
        title={isAlbumFavorite ? 'Desfavoritar álbum' : 'Favoritar álbum'}
      >
        <Star className={cn('h-5 w-5', isAlbumFavorite && 'fill-current text-yellow-400')} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleAlbumArchive}
        disabled={toggleArchiveAlbum.isPending || !album}
        aria-label={isAlbumArchived ? 'Desarquivar álbum' : 'Arquivar álbum'}
        title={isAlbumArchived ? 'Desarquivar álbum' : 'Arquivar álbum'}
      >
        <Archive className={cn('h-5 w-5', isAlbumArchived && 'fill-current')} />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Mais opções" title="Mais opções">
            <MoreHorizontal className="h-5 w-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditDialogOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" />
            {t.actions.edit}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setSetCoverDialogOpen(true)}>
            <Image className="mr-2 h-4 w-4" />
            Escolher Capa
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setBulkLocationDialogOpen(true)}
            disabled={!hasAnyAssets}
          >
            <MapPin className="mr-2 h-4 w-4" />
            {t.location.setForAlbum}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setBulkDateDialogOpen(true)}
            disabled={!hasAnyAssets}
          >
            <Calendar className="mr-2 h-4 w-4" />
            Definir data
          </DropdownMenuItem>
          {/* "Analisar rostos" escondido: VPS atual nao aguenta o volume.
              Reabilitar trocando esta condicao quando a infra comportar. */}
          {false && (
            <DropdownMenuItem
              onClick={() => setAnalyzeFacesOpen(true)}
              disabled={!hasAnyAssets}
            >
              <Scan className="mr-2 h-4 w-4" />
              Analisar rostos
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={handleDelete}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Excluir álbum
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={handleDeleteWithAssets}
            className="text-destructive focus:text-destructive"
            disabled={!hasAnyAssets}
          >
            <FolderX className="mr-2 h-4 w-4" />
            Excluir álbum e fotos
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )

  return (
    <div className="flex flex-col h-full">
      <Header
        title={album?.name || 'Carregando...'}
        leftAction={
          <Button variant="ghost" size="icon" onClick={() => navigate(backPath)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
        }
        rightAction={albumActions}
      />

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-4">
        {/* Sub-albums */}
        {subAlbums && subAlbums.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-medium text-muted-foreground mb-3">
              {t.albums.subAlbums} ({subAlbums.length})
            </h3>
            <AlbumGrid albums={subAlbums} compact />
          </div>
        )}

        {/* People in this album */}
        {album && hasAnyAssets && (
          <div className="mb-4">
            <AlbumPeopleStrip albumId={album.id} />
          </div>
        )}

        {showSkeleton ? (
          <div className="grid grid-cols-4 gap-1">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse bg-muted" />
            ))}
          </div>
        ) : hasAssets ? (
          <AssetGrid
            assets={assets}
            useWindowScroll
            albumId={albumId}
            hasNextPage={hasNextPage}
            fetchNextPage={fetchNextPage}
            isFetchingNextPage={isFetchingNextPage}
          />
        ) : hasAnyAssets && (debouncedSearch || hasActiveFilters()) ? (
          <div className="flex h-[50vh] flex-col items-center justify-center text-center">
            <div className="rounded-full bg-muted p-6">
              <ImagePlus className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">{t.search.noResults}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t.search.noResultsDescription}
            </p>
          </div>
        ) : (
          <div className="flex h-[50vh] flex-col items-center justify-center text-center">
            <div className="rounded-full bg-muted p-6">
              <ImagePlus className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">Álbum vazio</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Adicione fotos a este álbum
            </p>
            <Button
              className="mt-4"
              onClick={() => setAddPhotosDialogOpen(true)}
            >
              <ImagePlus className="mr-2 h-4 w-4" />
              Adicionar Fotos
            </Button>
          </div>
        )}
      </div>

      {/* Viewer */}
      <AssetViewer assetIds={assetIds} />

      {/* Edit Dialog */}
      <EditAlbumDialog
        album={album || null}
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
      />

      {/* Add Photos Dialog */}
      {album && (
        <AddToAlbumDialog
          albumId={album.id}
          open={addPhotosDialogOpen}
          onOpenChange={setAddPhotosDialogOpen}
        />
      )}

      {/* Set Cover Dialog */}
      {album && (
        <SetCoverDialog
          albumId={album.id}
          currentCoverId={album.cover_asset_id}
          open={setCoverDialogOpen}
          onOpenChange={setSetCoverDialogOpen}
        />
      )}

      {/* Bulk Location Edit Dialog */}
      {album && hasAnyAssets && (
        <BulkLocationEditDialog
          assetIds={allAssetIds}
          albumName={album.name}
          open={bulkLocationDialogOpen}
          onOpenChange={setBulkLocationDialogOpen}
        />
      )}

      {/* Bulk Date Edit Dialog */}
      {album && hasAnyAssets && (
        <BulkDateEditDialog
          assetIds={allAssetIds}
          albumName={album.name}
          open={bulkDateDialogOpen}
          onOpenChange={setBulkDateDialogOpen}
        />
      )}

      {/* Album Tags Dialog */}
      {album && (
        <AlbumTagsDialog
          albumId={album.id}
          open={tagsDialogOpen}
          onOpenChange={setTagsDialogOpen}
        />
      )}

      {/* Analyze Album Faces Dialog */}
      {album && (
        <AnalyzeAlbumFacesDialog
          albumId={album.id}
          albumName={album.name}
          open={analyzeFacesOpen}
          onOpenChange={setAnalyzeFacesOpen}
        />
      )}

      {/* Technical Sheet Panel */}
      {album && (
        <TechnicalSheetPanel
          albumId={album.id}
          open={technicalSheetOpen}
          onOpenChange={setTechnicalSheetOpen}
        />
      )}

      {/* Create Sub-album Dialog */}
      {album && (
        <CreateAlbumDialog
          open={createSubAlbumOpen}
          onOpenChange={setCreateSubAlbumOpen}
          parentAlbumId={album.id}
        />
      )}

      {/* Selection Toolbar */}
      <SelectionToolbar />
    </div>
  )
}
