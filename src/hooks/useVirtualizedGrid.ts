import { useMemo, RefObject } from 'react'
import { useVirtualizer, VirtualItem } from '@tanstack/react-virtual'
import { Asset } from '@/types/database.types'
import { calculateJustifiedLayout, LayoutItem, LayoutRow } from '@/lib/justifiedLayout'

interface UseVirtualizedGridOptions {
  assets: Asset[]
  containerWidth: number
  targetRowHeight: number
  gap: number
  scrollRef: RefObject<HTMLDivElement | null>
  /** External scroll container element (e.g. nearest scrollable ancestor) */
  scrollContainerElement?: HTMLElement | null
  /** Number of extra rows to render above/below viewport (default: 3) */
  overscan?: number
}

interface VirtualizedGridResult {
  /** Virtual items representing visible rows */
  virtualRows: VirtualItem[]
  /** Total height of all content */
  totalHeight: number
  /** Get layout items for a specific row index */
  getRowItems: (rowIndex: number) => LayoutItem[]
  /** All rows (for reference) */
  rows: LayoutRow[]
}

/**
 * Hook for virtualized justified grid layout
 * Virtualizes rows (not individual items) for better performance
 */
export function useVirtualizedGrid({
  assets,
  containerWidth,
  targetRowHeight,
  gap,
  scrollRef,
  scrollContainerElement,
  overscan = 3,
}: UseVirtualizedGridOptions): VirtualizedGridResult {
  // Pre-compute layout with row data
  const { rows, totalHeight } = useMemo(
    () => calculateJustifiedLayout(assets, containerWidth, targetRowHeight, gap),
    [assets, containerWidth, targetRowHeight, gap]
  )

  // Setup virtualizer for rows (include gap in row height except for last row)
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollContainerElement ?? scrollRef.current,
    estimateSize: (index) => {
      const rowHeight = rows[index]?.height ?? targetRowHeight
      // Add gap after each row except the last one
      return index < rows.length - 1 ? rowHeight + gap : rowHeight
    },
    overscan,
  })

  const getRowItems = (rowIndex: number): LayoutItem[] => {
    return rows[rowIndex]?.items ?? []
  }

  return {
    virtualRows: rowVirtualizer.getVirtualItems(),
    totalHeight: rowVirtualizer.getTotalSize() || totalHeight,
    getRowItems,
    rows,
  }
}
