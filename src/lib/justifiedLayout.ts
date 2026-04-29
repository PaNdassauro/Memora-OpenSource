import { Asset } from '@/types/database.types'

export interface LayoutItem {
  asset: Asset
  width: number
  height: number
  left: number
  top: number
  rowIndex: number
}

export interface LayoutRow {
  index: number
  height: number
  top: number
  items: LayoutItem[]
}

export interface LayoutResult {
  items: LayoutItem[]
  rows: LayoutRow[]
  totalHeight: number
}

/**
 * Smart grid layout algorithm - justified rows like Google Photos
 * Adjusts row heights to fit images perfectly with straight edges
 * Returns both flat items array and rows array for virtualization
 */
export function calculateJustifiedLayout(
  assets: Asset[],
  containerWidth: number,
  targetRowHeight: number,
  gap: number
): LayoutResult {
  if (assets.length === 0 || containerWidth <= 0) {
    return { items: [], rows: [], totalHeight: 0 }
  }

  const items: LayoutItem[] = []
  const rows: LayoutRow[] = []
  let currentRow: { asset: Asset; aspectRatio: number }[] = []
  let currentRowAspectRatioSum = 0
  let currentTop = 0
  let rowIndex = 0

  const processRow = (row: typeof currentRow, isLastRow: boolean) => {
    if (row.length === 0) return

    const totalGapWidth = (row.length - 1) * gap
    const availableWidth = containerWidth - totalGapWidth

    // Calculate row height based on aspect ratios
    let rowHeight: number
    const aspectSum = row.reduce((sum, item) => sum + item.aspectRatio, 0)

    if (isLastRow && row.length < 3) {
      // Last row with few items - don't stretch too much
      rowHeight = Math.min(targetRowHeight, availableWidth / aspectSum)
    } else {
      rowHeight = availableWidth / aspectSum
    }

    // Clamp row height to reasonable bounds
    rowHeight = Math.max(120, Math.min(rowHeight, targetRowHeight * 1.8))

    const rowItems: LayoutItem[] = []
    let currentLeft = 0

    row.forEach((item, index) => {
      const itemWidth = rowHeight * item.aspectRatio

      const layoutItem: LayoutItem = {
        asset: item.asset,
        width: itemWidth,
        height: rowHeight,
        left: currentLeft,
        top: currentTop,
        rowIndex,
      }

      items.push(layoutItem)
      rowItems.push(layoutItem)

      currentLeft += itemWidth + (index < row.length - 1 ? gap : 0)
    })

    rows.push({
      index: rowIndex,
      height: rowHeight,
      top: currentTop,
      items: rowItems,
    })

    currentTop += rowHeight + gap
    rowIndex++
  }

  // Process each asset
  assets.forEach((asset, index) => {
    // Calculate aspect ratio (default to 4:3 if no dimensions)
    const width = asset.width || 4
    const height = asset.height || 3
    const aspectRatio = Math.max(0.3, Math.min(3, width / height)) // Clamp extreme ratios

    // Add to current row
    currentRow.push({ asset, aspectRatio })
    currentRowAspectRatioSum += aspectRatio

    // Calculate if row is full
    const totalGapWidth = (currentRow.length - 1) * gap
    const availableWidth = containerWidth - totalGapWidth
    const projectedRowHeight = availableWidth / currentRowAspectRatioSum

    // If row height would be less than target, process the row
    if (projectedRowHeight < targetRowHeight) {
      processRow(currentRow, false)
      currentRow = []
      currentRowAspectRatioSum = 0
    } else if (index === assets.length - 1) {
      // Last item - process remaining
      processRow(currentRow, true)
    }
  })

  return { items, rows, totalHeight: Math.max(0, currentTop - gap) }
}
