import { useState } from 'react'
import { Header } from '@/components/layout/Header'
import { AssetGrid } from '@/components/assets/AssetGrid'
import { AssetViewer } from '@/components/assets/AssetViewer'
import { SelectionToolbar } from '@/components/assets/SelectionToolbar'
import { AlbumGrid } from '@/components/albums/AlbumGrid'
import { AlbumSelectionToolbar } from '@/components/albums/AlbumSelectionToolbar'
import { GridSkeleton, CardSkeleton } from '@/components/ui/grid-skeleton'
import { Button } from '@/components/ui/button'
import { useInfiniteAssets } from '@/hooks/useInfiniteAssets'
import { useInfiniteAlbums } from '@/hooks/useAlbums'
import { useFavoriteAlbumIds } from '@/hooks/useFavoriteAlbums'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUIStore } from '@/stores/uiStore'
import { t } from '@/lib/i18n'
import { Archive, Images } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tab = 'photos' | 'albums'

export function ArchivePage() {
  const [tab, setTab] = useState<Tab>('photos')
  const { searchQuery, filters, selectedAlbumIds, toggleAlbumSelection, selectAlbumRange } = useUIStore()
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 250)
  const { data: favoriteAlbumIds } = useFavoriteAlbumIds()

  const photoQuery = useInfiniteAssets({
    isArchived: true,
    isTrashed: false,
    fileType: filters.fileType,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    country: filters.country,
    tags: filters.tags,
    search: debouncedSearch,
    orderBy: 'taken_at',
    orderDir: 'desc',
    enabled: tab === 'photos',
  })

  const albumQuery = useInfiniteAlbums({ archivedOnly: true })

  return (
    <div className="flex flex-col h-full">
      <Header title={t.archive.title} />
      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-4">
        <div className="mb-4 inline-flex rounded-md border border-white/10 p-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setTab('photos')}
            className={cn('gap-2', tab === 'photos' && 'bg-secondary text-secondary-foreground')}
          >
            <Images className="h-4 w-4" />
            Fotos
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setTab('albums')}
            className={cn('gap-2', tab === 'albums' && 'bg-secondary text-secondary-foreground')}
          >
            <Archive className="h-4 w-4" />
            Álbuns
          </Button>
        </div>

        {tab === 'photos' ? (
          photoQuery.isLoading && photoQuery.assets.length === 0 ? (
            <GridSkeleton count={8} />
          ) : photoQuery.assets.length === 0 ? (
            <EmptyState>
              <h2 className="mt-4 text-xl font-semibold">{t.archive.empty}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t.archive.emptyDescription}</p>
            </EmptyState>
          ) : (
            <AssetGrid
              assets={photoQuery.assets}
              useWindowScroll
              hasNextPage={photoQuery.hasNextPage}
              fetchNextPage={photoQuery.fetchNextPage}
              isFetchingNextPage={photoQuery.isFetchingNextPage}
            />
          )
        ) : albumQuery.isLoading && albumQuery.albums.length === 0 ? (
          <CardSkeleton count={6} />
        ) : albumQuery.albums.length === 0 ? (
          <EmptyState>
            <h2 className="mt-4 text-xl font-semibold">Nenhum álbum arquivado</h2>
            <p className="mt-2 text-sm text-muted-foreground">Álbuns arquivados aparecem aqui (e suas fotos vão para o arquivo de fotos)</p>
          </EmptyState>
        ) : (
          <AlbumGrid
            albums={albumQuery.albums}
            selectedAlbumIds={selectedAlbumIds}
            onToggleSelect={toggleAlbumSelection}
            onSelectRange={selectAlbumRange}
            favoriteIds={favoriteAlbumIds}
            hasNextPage={albumQuery.hasNextPage}
            fetchNextPage={albumQuery.fetchNextPage}
            isFetchingNextPage={albumQuery.isFetchingNextPage}
          />
        )}
      </div>
      <AssetViewer assetIds={photoQuery.assets.map((a) => a.id)} />
      {tab === 'photos' ? <SelectionToolbar isArchiveView /> : <AlbumSelectionToolbar isArchiveView />}
    </div>
  )
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[60vh] flex-col items-center justify-center text-center animate-fade-in-up">
      <div className="rounded-full bg-muted p-6">
        <Archive className="h-12 w-12 text-muted-foreground" />
      </div>
      {children}
    </div>
  )
}
