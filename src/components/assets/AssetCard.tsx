import { useState } from 'react'
import { toast } from 'sonner'
import { Asset } from '@/types/database.types'
import { cn } from '@/lib/utils'
import { Star, Check, Archive, Trash2, FolderPlus, Download, Info, Play, Image } from 'lucide-react'
import { getAssetUrl, getThumbnailUrl } from '@/lib/storage'
import { formatDuration } from '@/lib/video'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { useToggleArchive, useTrashAsset } from '@/hooks/useAssets'
import { useToggleFavorite, useFavoriteIds } from '@/hooks/useFavorites'
import { useSetAlbumCover } from '@/hooks/useAlbums'
import { useUIStore } from '@/stores/uiStore'
import { useLazyImage } from '@/hooks/useLazyImage'

interface AssetCardProps {
  asset: Asset
  isSelected: boolean
  onClick: (e: React.MouseEvent) => void
  onSelect: (e: React.MouseEvent) => void
  onAddToAlbum?: () => void
  albumId?: string
  onCardMouseDown?: (e: React.MouseEvent) => void
  onCardMouseEnter?: () => void
}

export function AssetCard({ asset, isSelected, onClick, onSelect, onAddToAlbum, albumId, onCardMouseDown, onCardMouseEnter }: AssetCardProps) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  const toggleFavorite = useToggleFavorite()
  const toggleArchive = useToggleArchive()
  const trashAsset = useTrashAsset()
  const setAlbumCover = useSetAlbumCover()
  const { data: favoriteIds } = useFavoriteIds()
  const isFavorite = favoriteIds?.has(asset.id) ?? false
  const { openViewer } = useUIStore()
  const { ref: lazyRef, shouldLoad } = useLazyImage({ rootMargin: '300px' })

  // Only construct URL when image should load (visible or near viewport)
  const imageUrl = shouldLoad
    ? (asset.thumbnail_path
        ? getThumbnailUrl(asset.thumbnail_path)
        : getAssetUrl(asset.file_path))
    : undefined

  const handleFavorite = async () => {
    try {
      await toggleFavorite.mutateAsync({ id: asset.id, isFavorite: !isFavorite })
      toast.success(isFavorite ? 'Removido dos favoritos' : 'Adicionado aos favoritos')
    } catch {
      toast.error('Erro ao atualizar favorito')
    }
  }

  const handleArchive = async () => {
    try {
      await toggleArchive.mutateAsync({ id: asset.id, isArchived: !asset.is_archived })
      toast.success(asset.is_archived ? 'Foto desarquivada' : 'Foto arquivada')
    } catch {
      toast.error('Erro ao arquivar foto')
    }
  }

  const handleTrash = async () => {
    try {
      await trashAsset.mutateAsync(asset.id)
      toast.success('Foto movida para a lixeira')
    } catch {
      toast.error('Erro ao excluir foto')
    }
  }

  const handleDownload = async () => {
    const url = getAssetUrl(asset.file_path)
    const link = document.createElement('a')
    link.href = url
    link.download = asset.original_filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success('Download iniciado')
  }

  const handleSetAsCover = async () => {
    if (!albumId) return
    try {
      await setAlbumCover.mutateAsync({ albumId, assetId: asset.id })
      toast.success('Capa do álbum atualizada')
    } catch {
      toast.error('Erro ao definir capa')
    }
  }

  const handleViewInfo = () => {
    openViewer(asset.id)
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={lazyRef}
          className={cn(
            'group relative h-full w-full cursor-pointer overflow-hidden bg-muted select-none',
            'transition-[box-shadow,transform,border-color] duration-200 ease-out',
            isSelected && 'ring-2 ring-primary ring-offset-1 ring-offset-background shadow-[0_0_20px_hsl(var(--primary)/0.4)]',
            isHovered && !isSelected && 'shadow-lg shadow-black/30'
          )}
          onClick={onClick}
          onMouseDown={onCardMouseDown}
          onMouseEnter={() => {
            setIsHovered(true)
            onCardMouseEnter?.()
          }}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Image - only rendered when near viewport */}
          {shouldLoad && imageUrl && (
            <img
              src={imageUrl}
              alt={asset.original_filename}
              className={cn(
                'h-full w-full object-cover transition-[transform,opacity] duration-250 ease-out',
                !isLoaded && 'opacity-0',
                isLoaded && 'opacity-100',
                (isHovered || isSelected) && 'scale-[1.03]'
              )}
              onLoad={() => setIsLoaded(true)}
            />
          )}

          {/* Loading placeholder - shown until image is loaded */}
          {(!shouldLoad || !isLoaded) && (
            <div className={cn(
              'absolute inset-0 bg-muted',
              shouldLoad && 'animate-pulse'
            )} />
          )}

          {/* Overlay gradient on hover */}
          <div
            className={cn(
              'absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20',
              'opacity-0 transition-opacity duration-200 ease-out',
              (isHovered || isSelected) && 'opacity-100'
            )}
          />

          {/* Selection checkbox */}
          <button
            className={cn(
              'absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md',
              'border-2 bg-black/40 backdrop-blur-md transition duration-200 ease-out',
              isSelected
                ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_10px_hsl(var(--primary)/0.5)]'
                : 'border-white/50 text-white hover:border-white/80 hover:bg-black/50',
              !isHovered && !isSelected && 'opacity-0 scale-90',
              (isHovered || isSelected) && 'opacity-100 scale-100'
            )}
            onClick={onSelect}
          >
            {isSelected && <Check className="h-4 w-4" strokeWidth={3} />}
          </button>

          {/* Favorite indicator */}
          {isFavorite && (
            <div className="absolute right-2 top-2 animate-scale-in">
              <Star className="h-5 w-5 fill-yellow-400 text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.6)]" />
            </div>
          )}

          {/* Video duration badge (if video) */}
          {asset.mime_type.startsWith('video/') && (
            <>
              {/* Play icon overlay */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="rounded-full bg-black/40 backdrop-blur-sm p-3 border border-white/20 shadow-xl transition-transform duration-200 ease-out group-hover:scale-110">
                  <Play className="h-6 w-6 fill-white text-white" />
                </div>
              </div>
              {/* Duration badge */}
              <div className="absolute bottom-2 right-2 rounded-md bg-black/50 backdrop-blur-sm px-2 py-0.5 text-xs font-medium text-white border border-white/10">
                {formatDuration(asset.duration_seconds)}
              </div>
            </>
          )}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-48">
        <ContextMenuItem onClick={handleViewInfo}>
          <Info className="mr-2 h-4 w-4" />
          Ver detalhes
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={handleFavorite}>
          <Star className={cn('mr-2 h-4 w-4', isFavorite && 'fill-current text-yellow-400')} />
          {isFavorite ? 'Remover favorito' : 'Favoritar'}
        </ContextMenuItem>
        {onAddToAlbum && (
          <ContextMenuItem onClick={onAddToAlbum}>
            <FolderPlus className="mr-2 h-4 w-4" />
            Adicionar ao álbum
          </ContextMenuItem>
        )}
        {albumId && (
          <ContextMenuItem onClick={handleSetAsCover}>
            <Image className="mr-2 h-4 w-4" />
            Definir como capa
          </ContextMenuItem>
        )}
        <ContextMenuItem onClick={handleArchive}>
          <Archive className={cn('mr-2 h-4 w-4', asset.is_archived && 'fill-current')} />
          {asset.is_archived ? 'Desarquivar' : 'Arquivar'}
        </ContextMenuItem>
        <ContextMenuItem onClick={handleDownload}>
          <Download className="mr-2 h-4 w-4" />
          Baixar
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={handleTrash} className="text-destructive focus:text-destructive">
          <Trash2 className="mr-2 h-4 w-4" />
          Excluir
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}
