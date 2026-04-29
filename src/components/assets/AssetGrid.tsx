import { useCallback, useRef, useState, useEffect, useLayoutEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Asset } from '@/types/database.types'
import { AssetCard } from './AssetCard'
import { useUIStore } from '@/stores/uiStore'
import { AddAssetToAlbumDialog } from '@/components/albums/AddAssetToAlbumDialog'
import { useVirtualizedGrid } from '@/hooks/useVirtualizedGrid'
import { useDragSelect } from '@/hooks/useDragSelect'

interface AssetGridProps {
  assets: Asset[]
  isLoading?: boolean
  targetRowHeight?: number
  gap?: number
  /** Use page scroll instead of internal scroll container */
  useWindowScroll?: boolean
  /** Album ID for context menu actions like "Set as cover" */
  albumId?: string
  /** Infinite-scroll hooks — if omitted, grid renders whatever is in `assets` without prefetching. */
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
  fetchNextPage?: () => void
}

export function AssetGrid({
  assets,
  isLoading = false,
  targetRowHeight = 260,
  gap = 4,
  useWindowScroll = false,
  albumId,
  hasNextPage = false,
  isFetchingNextPage = false,
  fetchNextPage,
}: AssetGridProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [scrollContainerElement, setScrollContainerElement] = useState<HTMLElement | null>(null)
  const [assetToAddToAlbum, setAssetToAddToAlbum] = useState<string | null>(null)
  const { selectedAssetIds, toggleAssetSelection, selectRange, openViewer, addAssetToSelection } = useUIStore()
  const drag = useDragSelect(addAssetToSelection)

  // Find the nearest scrollable ancestor when using window scroll mode
  useLayoutEffect(() => {
    if (!useWindowScroll || !containerRef.current) return
    let el: HTMLElement | null = containerRef.current.parentElement
    while (el && el !== document.body) {
      const { overflowY } = window.getComputedStyle(el)
      if (overflowY === 'auto' || overflowY === 'scroll') {
        setScrollContainerElement(el)
        return
      }
      el = el.parentElement
    }
    setScrollContainerElement(document.documentElement)
  }, [useWindowScroll])

  // Measure container width with ResizeObserver
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width)
      }
    })

    observer.observe(container)
    setContainerWidth(container.clientWidth)

    return () => observer.disconnect()
  }, [])

  // Virtualized grid with row-based virtualization
  const { virtualRows, totalHeight, getRowItems } = useVirtualizedGrid({
    assets,
    containerWidth,
    targetRowHeight,
    gap,
    scrollRef,
    scrollContainerElement: useWindowScroll ? scrollContainerElement : null,
    overscan: 3,
  })

  // Infinite-scroll sentinel: fetch next page ~1 viewport before we run out.
  // Wait until the grid has measured its width and has real layout — otherwise
  // the sentinel sits at scroll top and IntersectionObserver fires on attach.
  useEffect(() => {
    if (!fetchNextPage || !hasNextPage) return
    if (totalHeight <= 0) return
    const node = sentinelRef.current
    if (!node) return

    const root = useWindowScroll ? (scrollContainerElement === document.documentElement ? null : scrollContainerElement) : scrollRef.current
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !isFetchingNextPage) {
            fetchNextPage()
            break
          }
        }
      },
      { root, rootMargin: '800px 0px' }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, useWindowScroll, scrollContainerElement, totalHeight])

  const handleClick = useCallback(
    (asset: Asset, event: React.MouseEvent) => {
      // If a drag-select just ended on this card, suppress the toggle/open behavior.
      if (drag.consumeClickIfDragged()) return
      if (event.shiftKey) {
        selectRange(asset.id, assets.map(a => a.id))
      } else if (event.ctrlKey || event.metaKey) {
        toggleAssetSelection(asset.id)
      } else {
        openViewer(asset.id)
      }
    },
    [selectRange, toggleAssetSelection, openViewer, assets, drag]
  )

  const handleSelect = useCallback(
    (asset: Asset, event: React.MouseEvent) => {
      event.stopPropagation()
      if (event.shiftKey) {
        selectRange(asset.id, assets.map(a => a.id))
      } else {
        toggleAssetSelection(asset.id)
      }
    },
    [selectRange, toggleAssetSelection, assets]
  )

  const handleAddToAlbum = useCallback((assetId: string) => {
    setAssetToAddToAlbum(assetId)
  }, [])

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="aspect-square animate-pulse bg-muted" />
        ))}
      </div>
    )
  }

  if (assets.length === 0) {
    return null
  }

  const gridContent = (
    <>
    <div ref={containerRef} className="relative w-full" style={{ height: totalHeight }}>
      {containerWidth > 0 && virtualRows.map((virtualRow) => {
        const rowItems = getRowItems(virtualRow.index)
        return (
          <div
            key={virtualRow.key}
            className="absolute left-0 right-0"
            style={{
              top: virtualRow.start,
              height: virtualRow.size,
            }}
          >
            {rowItems.map((item) => (
              <div
                key={item.asset.id}
                className="absolute"
                style={{
                  left: item.left,
                  top: 0,
                  width: item.width,
                  height: item.height,
                }}
              >
                <AssetCard
                  asset={item.asset}
                  isSelected={selectedAssetIds.has(item.asset.id)}
                  onClick={(e) => handleClick(item.asset, e)}
                  onSelect={(e) => handleSelect(item.asset, e)}
                  onAddToAlbum={() => handleAddToAlbum(item.asset.id)}
                  albumId={albumId}
                  onCardMouseDown={(e) => drag.onItemMouseDown(item.asset.id, e)}
                  onCardMouseEnter={() => drag.onItemMouseEnter(item.asset.id)}
                />
              </div>
            ))}
          </div>
        )
      })}
    </div>
    {fetchNextPage && hasNextPage && totalHeight > 0 && (
      <>
        <div ref={sentinelRef} aria-hidden className="h-1 w-full" />
        {isFetchingNextPage && (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Carregando mais fotos…</span>
          </div>
        )}
      </>
    )}
    </>
  )

  return (
    <>
      {useWindowScroll ? (
        gridContent
      ) : (
        <div
          ref={scrollRef}
          className="h-full overflow-auto scrollbar-hide"
        >
          {gridContent}
        </div>
      )}

      <AddAssetToAlbumDialog
        assetId={assetToAddToAlbum}
        open={!!assetToAddToAlbum}
        onOpenChange={(open) => !open && setAssetToAddToAlbum(null)}
      />
    </>
  )
}
