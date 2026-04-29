import { useEffect } from 'react'
import { Header } from '@/components/layout/Header'
import { AssetGrid } from '@/components/assets/AssetGrid'
import { AssetViewer } from '@/components/assets/AssetViewer'
import { SelectionToolbar } from '@/components/assets/SelectionToolbar'
import { GridSkeleton } from '@/components/ui/grid-skeleton'
import { Button } from '@/components/ui/button'
import { useInfiniteAssets } from '@/hooks/useInfiniteAssets'
import { useFavoriteIds } from '@/hooks/useFavorites'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUIStore } from '@/stores/uiStore'
import { t } from '@/lib/i18n'
import { Images, MapPin, Globe, X } from 'lucide-react'

export function HomePage() {
  const { searchQuery, filters, hasActiveFilters, setFilters, selectAssets, isViewerOpen } = useUIStore()
  const { data: favoriteIds } = useFavoriteIds()
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 250)

  const { assets, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteAssets({
    isArchived: false,
    isTrashed: false,
    isFavorite: filters.isFavorite,
    favoriteIds,
    fileType: filters.fileType,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    country: filters.country,
    tags: filters.tags,
    location: filters.location,
    search: debouncedSearch,
    orderBy: 'taken_at',
    orderDir: 'desc',
  })

  const hasAssets = assets.length > 0
  const assetIds = assets.map((a) => a.id)
  const isFiltered = debouncedSearch.length > 0 || hasActiveFilters()

  // Ctrl+A selects every currently-loaded asset (per the within-page selection UX).
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'a' && !isViewerOpen) {
        const target = e.target as HTMLElement
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return
        e.preventDefault()
        selectAssets(assetIds)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [assetIds, selectAssets, isViewerOpen])

  return (
    <div className="flex flex-col h-full">
      <Header title={t.photos.title} />
      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-4">
        {isLoading && !hasAssets ? (
          <GridSkeleton count={12} />
        ) : hasAssets ? (
          <div className="animate-fade-in">
            {isFiltered && (
              <div className="mb-4 flex items-center gap-2">
                <p className="text-sm text-muted-foreground">
                  {assets.length}
                  {hasNextPage ? '+' : ''} {assets.length === 1 ? 'resultado' : 'resultados'}
                  {debouncedSearch && ` para "${debouncedSearch}"`}
                  {hasActiveFilters() && !debouncedSearch && !filters.location && ' com filtros aplicados'}
                </p>
                {filters.country && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setFilters({ country: null })}
                    className="h-7 gap-1 px-2"
                  >
                    <Globe className="h-3 w-3" />
                    {filters.country}
                    <X className="h-3 w-3" />
                  </Button>
                )}
                {filters.location && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setFilters({ location: null })}
                    className="h-7 gap-1 px-2"
                  >
                    <MapPin className="h-3 w-3" />
                    Área do mapa
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </div>
            )}
            <AssetGrid
              assets={assets}
              useWindowScroll
              hasNextPage={hasNextPage}
              fetchNextPage={fetchNextPage}
              isFetchingNextPage={isFetchingNextPage}
            />
          </div>
        ) : isFiltered ? (
          <div className="flex h-[60vh] flex-col items-center justify-center text-center animate-fade-in-up">
            <div className="rounded-full bg-muted p-6">
              <Images className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">{t.search.noResults}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t.search.noResultsDescription}
            </p>
          </div>
        ) : (
          <div className="flex h-[60vh] flex-col items-center justify-center text-center animate-fade-in-up">
            <div className="rounded-full bg-muted p-6">
              <Images className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">{t.photos.empty}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t.photos.emptyDescription}
            </p>
          </div>
        )}
      </div>
      <AssetViewer assetIds={assetIds} />
      <SelectionToolbar />
    </div>
  )
}
