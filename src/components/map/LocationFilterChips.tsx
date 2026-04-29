import { useState, useRef, useMemo, useCallback } from 'react'
import ReactCountryFlag from 'react-country-flag'
import { ChevronLeft, ChevronRight, Search, Images } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MapStats } from './useMapAssets'

interface LocationFilterChipsProps {
  stats: MapStats
  activeFilter: string | null
  onSelect: (name: string, center: [number, number]) => void
  onClear: () => void
  onGoToPhotos?: (country: string) => void
}

export function LocationFilterChips({ stats, activeFilter, onSelect, onClear, onGoToPhotos }: LocationFilterChipsProps) {
  const [search, setSearch] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  const filteredCountries = useMemo(() => {
    if (!search.trim()) return stats.countries
    const q = search.trim().toLowerCase()
    return stats.countries.filter(c => c.name.toLowerCase().includes(q))
  }, [stats.countries, search])

  const scroll = useCallback((direction: 'left' | 'right') => {
    if (!scrollRef.current) return
    const amount = 300
    scrollRef.current.scrollBy({
      left: direction === 'left' ? -amount : amount,
      behavior: 'smooth',
    })
  }, [])

  if (stats.countries.length === 0) return null

  return (
    <div className="flex items-center gap-1.5 px-4 py-4">
      {/* Search input */}
      <div className="relative shrink-0">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          placeholder="Buscar país..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 w-32 rounded-full bg-white/[0.05] border border-white/10 pl-7 pr-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-sky-400/40 transition-colors"
        />
      </div>

      {/* Left arrow */}
      <button
        onClick={() => scroll('left')}
        className="shrink-0 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-white/[0.06] transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {/* Scrollable chips */}
      <div
        ref={scrollRef}
        className="flex items-center gap-2 overflow-x-auto scrollbar-hide"
      >
        {activeFilter && (
          <button
            onClick={onClear}
            className="shrink-0 px-3 py-1.5 rounded-full text-xs font-medium bg-sky-500/20 text-sky-400 border border-sky-400/30 hover:bg-sky-500/30 transition-colors"
          >
            Limpar
          </button>
        )}
        {filteredCountries.map(({ name, isoCode, count, center }) => (
          <div key={name} className="shrink-0 flex items-center gap-1">
            <button
              onClick={() => onSelect(name, center)}
              className={cn(
                'shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200',
                activeFilter === name
                  ? 'bg-sky-500/15 text-sky-400 border border-sky-400/40'
                  : 'bg-white/[0.03] text-muted-foreground border border-white/5 hover:bg-white/[0.06] hover:text-foreground'
              )}
            >
              {isoCode && (
                <ReactCountryFlag
                  countryCode={isoCode.toUpperCase()}
                  svg
                  style={{ width: '1em', height: '1em', borderRadius: '2px' }}
                />
              )}
              <span>{name}</span>
              <span className="text-muted-foreground/60">{count}</span>
            </button>
            {activeFilter === name && onGoToPhotos && (
              <button
                onClick={() => onGoToPhotos(name)}
                className="shrink-0 p-1.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-400/40 hover:bg-sky-500/30 transition-colors"
                title="Ver fotos deste país"
              >
                <Images className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Right arrow */}
      <button
        onClick={() => scroll('right')}
        className="shrink-0 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-white/[0.06] transition-colors"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}
