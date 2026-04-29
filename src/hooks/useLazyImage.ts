import { useRef, useState, useEffect, RefObject } from 'react'

interface UseLazyImageOptions {
  /** Distance from viewport to start loading (default: '300px') */
  rootMargin?: string
  /** Intersection threshold (default: 0) */
  threshold?: number
}

interface UseLazyImageResult {
  /** Ref to attach to a placeholder element */
  ref: RefObject<HTMLDivElement>
  /** Whether the image should start loading */
  shouldLoad: boolean
}

/**
 * Hook for lazy loading images using IntersectionObserver
 * More control than native loading="lazy" - allows prefetching before visible
 */
export function useLazyImage(options: UseLazyImageOptions = {}): UseLazyImageResult {
  const { rootMargin = '300px', threshold = 0 } = options
  const ref = useRef<HTMLDivElement>(null)
  const [shouldLoad, setShouldLoad] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element || shouldLoad) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setShouldLoad(true)
          observer.disconnect()
        }
      },
      { rootMargin, threshold }
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [rootMargin, threshold, shouldLoad])

  return { ref, shouldLoad }
}
