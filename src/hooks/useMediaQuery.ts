import { useState, useEffect } from 'react'

// Tailwind default breakpoints
export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.matchMedia(query).matches
    }
    return false
  })

  useEffect(() => {
    const media = window.matchMedia(query)

    if (media.matches !== matches) {
      setMatches(media.matches)
    }

    const listener = (e: MediaQueryListEvent) => setMatches(e.matches)

    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [query, matches])

  return matches
}

export function useIsMobile(): boolean {
  return !useMediaQuery(`(min-width: ${breakpoints.sm}px)`)
}

export function useIsTablet(): boolean {
  return useMediaQuery(`(min-width: ${breakpoints.sm}px)`) &&
         !useMediaQuery(`(min-width: ${breakpoints.lg}px)`)
}

export function useIsDesktop(): boolean {
  return useMediaQuery(`(min-width: ${breakpoints.lg}px)`)
}
