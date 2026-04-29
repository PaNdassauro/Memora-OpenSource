import { useState, useMemo } from 'react'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/button'
import { AlbumGrid } from '@/components/albums/AlbumGrid'
import { AlbumFilterContent, EMPTY_FILTERS, countActiveAlbumFilters, type AlbumFilters } from '@/components/albums/AlbumFilterBar'
import { CreateAlbumDialog } from '@/components/albums/CreateAlbumDialog'
import { MergeAlbumsDialog } from '@/components/albums/MergeAlbumsDialog'
import { AlbumSelectionToolbar } from '@/components/albums/AlbumSelectionToolbar'
import { CardSkeleton } from '@/components/ui/grid-skeleton'
import { useInfiniteAlbums, useAlbumExtras, type AlbumWithCover } from '@/hooks/useAlbums'
import { useFavoriteAlbumIds } from '@/hooks/useFavoriteAlbums'
import { useAllTechnicalSheets } from '@/hooks/useTechnicalSheet'
import { useUIStore } from '@/stores/uiStore'
import { Plus, FolderOpen, GitMerge } from 'lucide-react'
import { toast } from 'sonner'
import { t } from '@/lib/i18n'
import { findDuplicateGroups, type DuplicateGroup } from '@/lib/albumUtils'
import { supabase } from '@/lib/supabase'

export function AlbumsPage() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [mergeDialogOpen, setMergeDialogOpen] = useState(false)
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([])
  const [albumFilters, setAlbumFilters] = useState<AlbumFilters>(EMPTY_FILTERS)
  const [findingDuplicates, setFindingDuplicates] = useState(false)
  const { searchQuery, selectedAlbumIds, toggleAlbumSelection, selectAlbumRange } = useUIStore()
  const { albums: loadedAlbumsRaw, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteAlbums()
  const { data: sheetsMap } = useAllTechnicalSheets()
  const { data: favoriteAlbumIds } = useFavoriteAlbumIds()

  // Background enrichment: counts + fallback countries for loaded albums.
  // Doesn't block first paint; cards re-render as values arrive.
  const allLoadedIds = useMemo(() => loadedAlbumsRaw.map((a) => a.id), [loadedAlbumsRaw])
  const idsNeedingFallback = useMemo(
    () => loadedAlbumsRaw.filter((a) => !a.cover_asset?.country).map((a) => a.id),
    [loadedAlbumsRaw],
  )
  const { data: extrasMap } = useAlbumExtras(idsNeedingFallback, allLoadedIds)

  const loadedAlbums = useMemo(
    () =>
      loadedAlbumsRaw.map((album) => {
        const extras = extrasMap?.get(album.id)
        return {
          ...album,
          asset_count: extras?.count ?? album.asset_count ?? 0,
          fallback_country: album.cover_asset?.country ?? extras?.fallbackCountry ?? album.fallback_country ?? null,
        }
      }),
    [loadedAlbumsRaw, extrasMap],
  )

  const handleMergeDuplicates = async () => {
    setFindingDuplicates(true)
    try {
      // Fetch every parent album (id + name only) so duplicate detection isn't
      // limited to currently-loaded pages.
      const rows: { id: string; name: string }[] = []
      let from = 0
      const PAGE = 1000
      while (true) {
        const { data, error } = await supabase
          .from('albums')
          .select('id, name')
          .is('parent_album_id', null)
          .range(from, from + PAGE - 1)
        if (error) throw error
        if (!data || data.length === 0) break
        rows.push(...data)
        if (data.length < PAGE) break
        from += PAGE
      }
      // findDuplicateGroups expects AlbumWithCover; fill the missing fields with safe defaults.
      const stub = rows.map((r) => ({ ...r, asset_count: 0 } as unknown as AlbumWithCover))
      const groups = findDuplicateGroups(stub)
      if (groups.length === 0) {
        toast.info(t.albums.noDuplicates)
        return
      }
      setDuplicateGroups(groups)
      setMergeDialogOpen(true)
    } catch {
      toast.error('Erro ao buscar duplicados')
    } finally {
      setFindingDuplicates(false)
    }
  }

  const activeFilterCount = countActiveAlbumFilters(albumFilters)

  // Filters operate on the currently-loaded pages — same trade-off as Photos.
  const albums = useMemo(() => {
    let result = loadedAlbums

    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase()
      result = result.filter(album => {
        if (album.name?.toLowerCase().includes(query)) return true
        if (album.description?.toLowerCase().includes(query)) return true
        if (album.tags?.some(tag => tag.toLowerCase().includes(query))) return true

        const country = album.cover_asset?.country || album.fallback_country
        if (country?.toLowerCase().includes(query)) return true
        if (album.cover_asset?.city?.toLowerCase().includes(query)) return true

        const sheet = sheetsMap?.get(album.id)
        if (sheet) {
          if (sheet.bride_name?.toLowerCase().includes(query)) return true
          if (sheet.groom_name?.toLowerCase().includes(query)) return true
          if (sheet.venue?.toLowerCase().includes(query)) return true
          if (sheet.producer_name?.toLowerCase().includes(query)) return true
          if (sheet.photographer_name?.toLowerCase().includes(query)) return true
          if (sheet.videographer_name?.toLowerCase().includes(query)) return true
          if (sheet.coordinators?.toLowerCase().includes(query)) return true
          if (sheet.event_date?.toLowerCase().includes(query)) return true
          if (sheet.notes?.toLowerCase().includes(query)) return true
          if (sheet.vendors.some(v =>
            v.category.toLowerCase().includes(query) ||
            v.name.toLowerCase().includes(query)
          )) return true

          if (sheet.custom_data && typeof sheet.custom_data === 'object') {
            const customValues = Object.values(sheet.custom_data as Record<string, unknown>)
            if (customValues.some(v =>
              typeof v === 'string' && v.toLowerCase().includes(query)
            )) return true
          }
        }

        return false
      })
    }

    if (activeFilterCount > 0) {
      result = result.filter(album => {
        const sheet = sheetsMap?.get(album.id)

        if (albumFilters.hasSheet === true && !sheet) return false
        if (albumFilters.hasSheet === false && sheet) return false

        if (albumFilters.producer && sheet?.producer_name?.trim() !== albumFilters.producer) return false
        if (albumFilters.venue && sheet?.venue?.trim() !== albumFilters.venue) return false
        if (albumFilters.photographer && sheet?.photographer_name?.trim() !== albumFilters.photographer) return false

        const albumCountry = album.cover_asset?.country || album.fallback_country
        if (albumFilters.country && albumCountry !== albumFilters.country) return false

        if (albumFilters.tag && !(album.tags ?? []).includes(albumFilters.tag)) return false

        if (albumFilters.dateFrom || albumFilters.dateTo) {
          const eventDate = sheet?.event_date
          if (!eventDate) return false
          const parsed = new Date(eventDate.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1').replace(/(\d{2})\.(\d{2})\.(\d{4})/, '$3-$2-$1'))
          if (!isNaN(parsed.getTime())) {
            const iso = parsed.toISOString().slice(0, 10)
            if (albumFilters.dateFrom && iso < albumFilters.dateFrom) return false
            if (albumFilters.dateTo && iso > albumFilters.dateTo) return false
          }
        }

        return true
      })
    }

    return result
  }, [loadedAlbums, searchQuery, sheetsMap, albumFilters, activeFilterCount])

  const hasAlbums = albums.length > 0
  const isFiltered = searchQuery.trim() || activeFilterCount > 0

  return (
    <div className="flex flex-col h-full">
      <Header
        title={t.albums.title}
        searchPlaceholder={t.albums.searchPlaceholder}
        showFilters
        activeFilterCount={activeFilterCount}
        filterContent={
          <AlbumFilterContent
            filters={albumFilters}
            onChange={setAlbumFilters}
            sheetsMap={sheetsMap}
            albums={loadedAlbums}
          />
        }
        rightAction={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleMergeDuplicates} disabled={findingDuplicates}>
              <GitMerge className="mr-2 h-4 w-4" />
              {t.albums.mergeDuplicates}
            </Button>
            <Button size="sm" onClick={() => setCreateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t.albums.newAlbum}
            </Button>
          </div>
        }
      />
      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-4">
        {isFiltered && (
          <p className="mb-4 text-sm text-muted-foreground">
            {albums.length}
            {hasNextPage ? '+' : ''} {albums.length === 1 ? 'resultado' : 'resultados'}
            {searchQuery.trim() ? ` para "${searchQuery}"` : ''}
          </p>
        )}

        {isLoading && !hasAlbums ? (
          <CardSkeleton count={6} />
        ) : hasAlbums ? (
          <div className="animate-fade-in">
            <AlbumGrid
              albums={albums}
              selectedAlbumIds={selectedAlbumIds}
              onToggleSelect={toggleAlbumSelection}
              onSelectRange={selectAlbumRange}
              favoriteIds={favoriteAlbumIds}
              hasNextPage={hasNextPage}
              fetchNextPage={fetchNextPage}
              isFetchingNextPage={isFetchingNextPage}
            />
          </div>
        ) : isFiltered ? (
          <div className="flex h-[50vh] flex-col items-center justify-center text-center animate-fade-in-up">
            <div className="rounded-full bg-muted p-6">
              <FolderOpen className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">{t.search.noResults}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t.search.noResultsDescription}
            </p>
          </div>
        ) : (
          <div className="flex h-[50vh] flex-col items-center justify-center text-center animate-fade-in-up">
            <div className="rounded-full bg-muted p-6">
              <FolderOpen className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">{t.albums.empty}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t.albums.emptyDescription}
            </p>
            <Button className="mt-4" onClick={() => setCreateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t.albums.newAlbum}
            </Button>
          </div>
        )}
      </div>

      <CreateAlbumDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />

      <MergeAlbumsDialog
        open={mergeDialogOpen}
        onOpenChange={setMergeDialogOpen}
        groups={duplicateGroups}
        onSuccess={() => setDuplicateGroups([])}
      />

      <AlbumSelectionToolbar />
    </div>
  )
}
