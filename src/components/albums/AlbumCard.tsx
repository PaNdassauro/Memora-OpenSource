import { useState } from 'react'
import { Link } from 'react-router-dom'
import ReactCountryFlag from 'react-country-flag'
import { toast } from 'sonner'
import { Star, Check, Archive, FolderHeart } from 'lucide-react'
import { AlbumWithCover } from '@/hooks/useAlbums'
import { useToggleFavoriteAlbum } from '@/hooks/useFavoriteAlbums'
import { useToggleArchiveAlbum } from '@/hooks/useAlbums'
import { getAssetUrl, getThumbnailUrl } from '@/lib/storage'
import { getCountryIso } from '@/components/map/useMapAssets'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { cn } from '@/lib/utils'

interface AlbumCardProps {
  album: AlbumWithCover
  compact?: boolean
  isSelected?: boolean
  isFavorite?: boolean
  onSelect?: (e: React.MouseEvent) => void
  onClick?: (e: React.MouseEvent) => void
  onCardMouseDown?: (e: React.MouseEvent) => void
  onCardMouseEnter?: () => void
}

export function AlbumCard({ album, compact, isSelected, isFavorite = false, onSelect, onClick, onCardMouseDown, onCardMouseEnter }: AlbumCardProps) {
  const [isHovered, setIsHovered] = useState(false)
  const toggleFavorite = useToggleFavoriteAlbum()
  const toggleArchive = useToggleArchiveAlbum()
  const isArchived = album.is_archived ?? false

  const coverUrl = album.cover_asset?.thumbnail_path
    ? getThumbnailUrl(album.cover_asset.thumbnail_path)
    : album.cover_asset?.file_path
    ? getAssetUrl(album.cover_asset.file_path)
    : null

  const country = album.cover_asset?.country || album.fallback_country
  const isoCode = country ? getCountryIso(country) : null
  const selectable = !compact && onSelect

  const handleFavorite = async () => {
    try {
      await toggleFavorite.mutateAsync({ id: album.id, isFavorite: !isFavorite })
      toast.success(isFavorite ? 'Álbum removido dos favoritos' : 'Álbum favoritado')
    } catch {
      toast.error('Erro ao atualizar favorito')
    }
  }

  const handleArchive = async () => {
    const action = isArchived ? 'Desarquivar' : 'Arquivar'
    const cascade = isArchived ? 'As fotos voltam para a biblioteca.' : 'Todas as fotos do álbum também serão arquivadas.'
    if (!confirm(`${action} o álbum "${album.name}"? ${cascade}`)) return
    try {
      await toggleArchive.mutateAsync({ id: album.id, isArchived: !isArchived })
      toast.success(isArchived ? 'Álbum desarquivado' : 'Álbum arquivado')
    } catch {
      toast.error('Erro ao atualizar arquivo')
    }
  }

  const content = (
    <div
      className={cn(
        'relative overflow-hidden bg-muted',
        compact ? 'aspect-[2.5/1]' : 'aspect-square',
        isSelected && 'ring-2 ring-primary ring-offset-1 ring-offset-background shadow-[0_0_20px_hsl(var(--primary)/0.4)]',
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {coverUrl ? (
        <img
          src={coverUrl}
          alt={album.name}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-110"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-muted to-muted/50">
          <FolderHeart className={`text-muted-foreground/30 transition-transform duration-200 ease-out group-hover:scale-110 ${compact ? 'h-6 w-6' : 'h-16 w-16'}`} />
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-80 transition-opacity duration-200 ease-out group-hover:opacity-100" />

      {isoCode && !compact && (
        <div className="absolute top-3 left-3 px-2 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center gap-1.5">
          <ReactCountryFlag
            countryCode={isoCode.toUpperCase()}
            svg
            style={{ width: '1.1em', height: '1.1em', borderRadius: '2px' }}
          />
          <span className="text-xs font-medium text-white">{country}</span>
        </div>
      )}

      {!compact && (
        <div className="absolute top-3 right-3 px-2 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-xs font-medium text-white">
          {album.asset_count || 0}
        </div>
      )}

      {/* Selection checkbox */}
      {selectable && (
        <button
          className={cn(
            'absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md z-10',
            'border-2 bg-black/40 backdrop-blur-md transition duration-200 ease-out',
            isSelected
              ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_10px_hsl(var(--primary)/0.5)]'
              : 'border-white/50 text-white hover:border-white/80 hover:bg-black/50',
            !isHovered && !isSelected && 'opacity-0 scale-90',
            (isHovered || isSelected) && 'opacity-100 scale-100'
          )}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSelect(e) }}
        >
          {isSelected && <Check className="h-4 w-4" strokeWidth={3} />}
        </button>
      )}

      {/* Quick favorite button on hover */}
      {!compact && (
        <button
          aria-label={isFavorite ? 'Desfavoritar álbum' : 'Favoritar álbum'}
          className={cn(
            'absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full z-10',
            'bg-black/40 backdrop-blur-md border border-white/10 transition duration-200 ease-out',
            isFavorite ? 'text-yellow-400' : 'text-white hover:text-yellow-300',
            !isHovered && !isFavorite && 'opacity-0 scale-90',
            (isHovered || isFavorite) && 'opacity-100 scale-100'
          )}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleFavorite() }}
        >
          <Star className={cn('h-4 w-4', isFavorite && 'fill-current')} />
        </button>
      )}

      <div className={`absolute bottom-0 left-0 right-0 text-white ${compact ? 'px-2 pb-1.5 pt-2' : 'px-4 pb-2 pt-4'}`}>
        <h3 className={`truncate font-semibold ${compact ? 'text-xs' : 'text-lg'}`}>{album.name}</h3>
        {!compact && album.tags && album.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {album.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="px-1.5 py-0.5 rounded-sm bg-white/20 backdrop-blur-sm text-[10px] font-medium leading-none"
              >
                {tag}
              </span>
            ))}
            {album.tags.length > 3 && (
              <span className="text-[10px] text-white/70">+{album.tags.length - 3}</span>
            )}
          </div>
        )}
      </div>
    </div>
  )

  const wrappedContent = onClick ? (
    <div
      onClick={onClick}
      onMouseDown={onCardMouseDown}
      onMouseEnter={onCardMouseEnter}
      className="group block overflow-hidden border border-white/10 transition-[border-color,box-shadow,transform] duration-200 ease-out hover:scale-[1.02] hover:shadow-xl hover:shadow-black/20 hover:border-white/20 cursor-pointer select-none"
    >
      {content}
    </div>
  ) : (
    <Link
      to={`/albums/${album.id}`}
      onMouseDown={onCardMouseDown}
      onMouseEnter={onCardMouseEnter}
      className="group block overflow-hidden border border-white/10 transition-[border-color,box-shadow,transform] duration-200 ease-out hover:scale-[1.02] hover:shadow-xl hover:shadow-black/20 hover:border-white/20 select-none"
    >
      {content}
    </Link>
  )

  // Compact (sub-album) cards have no context menu — keep them simple.
  if (compact) return wrappedContent

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{wrappedContent}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={handleFavorite}>
          <Star className={cn('mr-2 h-4 w-4', isFavorite && 'fill-current text-yellow-500')} />
          {isFavorite ? 'Desfavoritar álbum' : 'Favoritar álbum'}
        </ContextMenuItem>
        <ContextMenuItem onClick={handleArchive}>
          <Archive className={cn('mr-2 h-4 w-4', isArchived && 'fill-current')} />
          {isArchived ? 'Desarquivar álbum' : 'Arquivar álbum'}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}
