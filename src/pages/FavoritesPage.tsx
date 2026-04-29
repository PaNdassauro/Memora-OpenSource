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
import { useFavoriteIds } from '@/hooks/useFavorites'
import { useFavoriteAlbumIds } from '@/hooks/useFavoriteAlbums'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUIStore } from '@/stores/uiStore'
import { t } from '@/lib/i18n'
import { Star, Images } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tab = 'photos' | 'albums'

export function FavoritesPage() {
  const [tab, setTab] = useState<Tab>('photos')
  const { searchQuery, filters, selectedAlbumIds, toggleAlbumSelection, selectAlbumRange } = useUIStore()
  const { data: favoriteIds, isLoading: favoritesLoading } = useFavoriteIds()
  const { data: favoriteAlbumIds, isLoading: favoriteAlbumsLoading } = useFavoriteAlbumIds()
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 250)

  const photoQuery = useInfiniteAssets({
    isTrashed: false,
    isFavorite: true,
    favoriteIds,
    fileType: filters.fileType,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    country: filters.country,
    tags: filters.tags,
    search: debouncedSearch,
    orderBy: 'taken_at',
    orderDir: 'desc',
    enabled: tab === 'photos' && !!favoriteIds,
  })

  const albumQuery = useInfiniteAlbums({
    favoriteIds: favoriteAlbumIds,
  })

  return (
    <div className="flex flex-col h-full">
      <Header title={t.favorites.title} />
      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-4">
        <div className="mb-4 inline-flex rounded-md border border-white/10 p-1">
          <TabButton active={tab === 'photos'} onClick={() => setTab('photos')} icon={<Images className="h-4 w-4" />}>
            Fotos
          </TabButton>
          <TabButton active={tab === 'albums'} onClick={() => setTab('albums')} icon={<Star className="h-4 w-4" />}>
            Álbuns
          </TabButton>
        </div>

        {tab === 'photos' ? (
          <PhotosTab
            assets={photoQuery.assets}
            isLoading={favoritesLoading || photoQuery.isLoading}
            hasNextPage={photoQuery.hasNextPage}
            fetchNextPage={photoQuery.fetchNextPage}
            isFetchingNextPage={photoQuery.isFetchingNextPage}
          />
        ) : (
          <AlbumsTab
            albums={albumQuery.albums}
            isLoading={favoriteAlbumsLoading || albumQuery.isLoading}
            hasNextPage={albumQuery.hasNextPage}
            fetchNextPage={albumQuery.fetchNextPage}
            isFetchingNextPage={albumQuery.isFetchingNextPage}
            selectedAlbumIds={selectedAlbumIds}
            onToggleSelect={toggleAlbumSelection}
            onSelectRange={selectAlbumRange}
            favoriteAlbumIds={favoriteAlbumIds}
          />
        )}
      </div>
      <AssetViewer assetIds={photoQuery.assets.map((a) => a.id)} />
      {tab === 'photos' ? <SelectionToolbar isFavoritesView /> : <AlbumSelectionToolbar />}
    </div>
  )
}

function TabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick}
      className={cn('gap-2', active && 'bg-secondary text-secondary-foreground')}
    >
      {icon}
      {children}
    </Button>
  )
}

function PhotosTab({
  assets,
  isLoading,
  hasNextPage,
  fetchNextPage,
  isFetchingNextPage,
}: {
  assets: ReturnType<typeof useInfiniteAssets>['assets']
  isLoading: boolean
  hasNextPage: boolean
  fetchNextPage: () => void
  isFetchingNextPage: boolean
}) {
  if (isLoading && assets.length === 0) return <GridSkeleton count={8} />
  if (assets.length === 0) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center text-center animate-fade-in-up">
        <div className="rounded-full bg-muted p-6">
          <Star className="h-12 w-12 text-muted-foreground" />
        </div>
        <h2 className="mt-4 text-xl font-semibold">{t.favorites.empty}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t.favorites.emptyDescription}</p>
      </div>
    )
  }
  return (
    <AssetGrid
      assets={assets}
      useWindowScroll
      hasNextPage={hasNextPage}
      fetchNextPage={fetchNextPage}
      isFetchingNextPage={isFetchingNextPage}
    />
  )
}

function AlbumsTab({
  albums,
  isLoading,
  hasNextPage,
  fetchNextPage,
  isFetchingNextPage,
  selectedAlbumIds,
  onToggleSelect,
  onSelectRange,
  favoriteAlbumIds,
}: {
  albums: ReturnType<typeof useInfiniteAlbums>['albums']
  isLoading: boolean
  hasNextPage: boolean
  fetchNextPage: () => void
  isFetchingNextPage: boolean
  selectedAlbumIds: Set<string>
  onToggleSelect: (id: string) => void
  onSelectRange: (id: string, ids: string[]) => void
  favoriteAlbumIds: Set<string> | undefined
}) {
  if (isLoading && albums.length === 0) return <CardSkeleton count={6} />
  if (albums.length === 0) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center text-center animate-fade-in-up">
        <div className="rounded-full bg-muted p-6">
          <Star className="h-12 w-12 text-muted-foreground" />
        </div>
        <h2 className="mt-4 text-xl font-semibold">Nenhum álbum favoritado ainda</h2>
        <p className="mt-2 text-sm text-muted-foreground">Marque álbuns como favoritos para vê-los aqui</p>
      </div>
    )
  }
  return (
    <AlbumGrid
      albums={albums}
      selectedAlbumIds={selectedAlbumIds}
      onToggleSelect={onToggleSelect}
      onSelectRange={onSelectRange}
      favoriteIds={favoriteAlbumIds}
      hasNextPage={hasNextPage}
      fetchNextPage={fetchNextPage}
      isFetchingNextPage={isFetchingNextPage}
    />
  )
}
