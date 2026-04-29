import { useCallback, useEffect, useRef } from 'react'

/**
 * Google-Photos-style drag selection. Bind handlers to each item:
 *   onMouseDown={(e) => drag.onItemMouseDown(item.id, e)}
 *   onMouseEnter={() => drag.onItemMouseEnter(item.id)}
 *
 * On the click handler, call `consumeClickIfDragged()` first — returns true when
 * a drag just completed so you can suppress the default click action.
 *
 * Behavior:
 *   - Ctrl/Cmd + mousedown on a card "arms" the drag for that anchor.
 *   - First time the cursor enters a different card, the anchor + that card are
 *     added to the selection (caller's `onAdd` is called for each new id).
 *   - Subsequent mouseenter events keep adding cards as long as the mouse button
 *     is held. Releasing the button (anywhere) ends the drag. Escape cancels.
 *   - Plain Ctrl+click without movement is unaffected — falls through to your
 *     existing click handler so the previous toggle behavior still works.
 */
export interface DragSelectHandlers {
  onItemMouseDown: (id: string, e: React.MouseEvent) => void
  onItemMouseEnter: (id: string) => void
  /** Returns true when the just-fired click was the tail of a drag — skip your click logic. */
  consumeClickIfDragged: () => boolean
}

export function useDragSelect(onAdd: (id: string) => void): DragSelectHandlers {
  const startIdRef = useRef<string | null>(null)
  const draggedRef = useRef(false)
  const recentDragRef = useRef(false)

  useEffect(() => {
    const handleUp = () => {
      if (startIdRef.current && draggedRef.current) {
        recentDragRef.current = true
      }
      startIdRef.current = null
      draggedRef.current = false
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        startIdRef.current = null
        draggedRef.current = false
        recentDragRef.current = false
      }
    }
    window.addEventListener('mouseup', handleUp)
    window.addEventListener('keydown', handleEsc)
    return () => {
      window.removeEventListener('mouseup', handleUp)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [])

  const onItemMouseDown = useCallback((id: string, e: React.MouseEvent) => {
    // Stale flag from a previous interaction — clear it now.
    recentDragRef.current = false
    if (e.button !== 0) return
    if (!(e.ctrlKey || e.metaKey)) return
    // Suppress the browser's text-selection that starts on mousedown.
    e.preventDefault()
    startIdRef.current = id
    draggedRef.current = false
  }, [])

  const onItemMouseEnter = useCallback((id: string) => {
    if (!startIdRef.current) return
    if (id === startIdRef.current && !draggedRef.current) return
    if (!draggedRef.current) {
      // First card we leave the anchor for — bootstrap by adding the anchor too.
      onAdd(startIdRef.current)
      draggedRef.current = true
    }
    onAdd(id)
  }, [onAdd])

  const consumeClickIfDragged = useCallback(() => {
    if (recentDragRef.current) {
      recentDragRef.current = false
      return true
    }
    return false
  }, [])

  return { onItemMouseDown, onItemMouseEnter, consumeClickIfDragged }
}
