import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { AlbumWithCover } from '@/hooks/useAlbums'
import { AlbumCard } from './AlbumCard'
import { useUIStore } from '@/stores/uiStore'
import { useDragSelect } from '@/hooks/useDragSelect'

interface AlbumGridProps {
  albums: AlbumWithCover[]
  isLoading?: boolean
  compact?: boolean
  selectedAlbumIds?: Set<string>
  onToggleSelect?: (albumId: string) => void
  onSelectRange?: (albumId: string, allIds: string[]) => void
  /** Per-user favorite album IDs — drives the heart indicator on each card. */
  favoriteIds?: Set<string>
  /** Infinite-scroll hooks — when omitted the grid is static. */
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
  fetchNextPage?: () => void
}

export function AlbumGrid({
  albums,
  isLoading,
  compact,
  selectedAlbumIds,
  onToggleSelect,
  onSelectRange,
  favoriteIds,
  hasNextPage = false,
  isFetchingNextPage = false,
  fetchNextPage,
}: AlbumGridProps) {
  const navigate = useNavigate()
  const sentinelRef = useRef<HTMLDivElement>(null)
  const selectable = !compact && !!onToggleSelect
  const addAlbumToSelection = useUIStore((s) => s.addAlbumToSelection)
  const drag = useDragSelect(addAlbumToSelection)

  const allIds = useMemo(() => albums.map(a => a.id), [albums])

  const handleClick = useCallback((album: AlbumWithCover, e: React.MouseEvent) => {
    if (!selectable) return
    if (drag.consumeClickIfDragged()) {
      e.preventDefault()
      return
    }
    if (e.shiftKey && onSelectRange) {
      e.preventDefault()
      onSelectRange(album.id, allIds)
    } else if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      onToggleSelect!(album.id)
    } else if (selectedAlbumIds && selectedAlbumIds.size > 0) {
      e.preventDefault()
      onToggleSelect!(album.id)
    } else {
      navigate(`/albums/${album.id}`)
    }
  }, [selectable, onToggleSelect, onSelectRange, selectedAlbumIds, allIds, navigate, drag])

  const handleSelect = useCallback((album: AlbumWithCover, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.shiftKey && onSelectRange) {
      onSelectRange(album.id, allIds)
    } else {
      onToggleSelect?.(album.id)
    }
  }, [onToggleSelect, onSelectRange, allIds])

  // Sentinel-driven prefetch — only attaches once we have rendered cards.
  useEffect(() => {
    if (!fetchNextPage || !hasNextPage) return
    if (albums.length === 0) return
    const node = sentinelRef.current
    if (!node) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !isFetchingNextPage) {
            fetchNextPage()
            break
          }
        }
      },
      { rootMargin: '600px 0px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, albums.length])

  const gridClass = compact
    ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4'
    : 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'

  if (isLoading) {
    return (
      <div className={gridClass}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="aspect-square animate-pulse bg-muted" />
        ))}
      </div>
    )
  }

  return (
    <>
      <div className={gridClass}>
        {albums.map((album) => (
          <AlbumCard
            key={album.id}
            album={album}
            compact={compact}
            isSelected={selectedAlbumIds?.has(album.id)}
            isFavorite={favoriteIds?.has(album.id)}
            onSelect={selectable ? (e) => handleSelect(album, e) : undefined}
            onClick={selectable ? (e) => handleClick(album, e) : undefined}
            onCardMouseDown={selectable ? (e) => drag.onItemMouseDown(album.id, e) : undefined}
            onCardMouseEnter={selectable ? () => drag.onItemMouseEnter(album.id) : undefined}
          />
        ))}
      </div>
      {fetchNextPage && hasNextPage && albums.length > 0 && (
        <>
          <div ref={sentinelRef} aria-hidden className="h-1 w-full" />
          {isFetchingNextPage && (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Carregando mais álbuns…</span>
            </div>
          )}
        </>
      )}
    </>
  )
}
