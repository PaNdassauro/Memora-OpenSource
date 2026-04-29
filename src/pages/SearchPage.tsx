import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X, Calendar, Tag, Image, Video, Star } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { AssetGrid } from '@/components/assets/AssetGrid'
import { AssetViewer } from '@/components/assets/AssetViewer'
import { SelectionToolbar } from '@/components/assets/SelectionToolbar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Checkbox } from '@/components/ui/checkbox'
import { useSearch, SearchFilters } from '@/hooks/useSearch'
import { useAllTags } from '@/hooks/useTags'
import { useFavoriteIds } from '@/hooks/useFavorites'
import { t } from '@/lib/i18n'

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') || ''

  const [query, setQuery] = useState(initialQuery)
  const [filters, setFilters] = useState<SearchFilters>({
    query: initialQuery,
    fileType: 'all',
    orderBy: 'taken_at',
    orderDirection: 'desc',
  })
  const [showFilters, setShowFilters] = useState(false)
  const [selectedTags, setSelectedTags] = useState<string[]>([])

  const { data: allTags } = useAllTags()
  const { data: rawAssets, isLoading } = useSearch(
    { ...filters, tags: selectedTags.length > 0 ? selectedTags : undefined },
    true
  )
  const { data: favoriteIds } = useFavoriteIds()

  const assets = useMemo(() => {
    if (!rawAssets) return rawAssets
    if (!filters.isFavorite) return rawAssets
    const favs = favoriteIds ?? new Set<string>()
    return rawAssets.filter((a) => favs.has(a.id))
  }, [rawAssets, filters.isFavorite, favoriteIds])

  const assetIds = useMemo(() => assets?.map(a => a.id) || [], [assets])

  // Update filters when query param changes
  useEffect(() => {
    const q = searchParams.get('q') || ''
    setQuery(q)
    setFilters(prev => ({ ...prev, query: q }))
  }, [searchParams])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setSearchParams({ q: query })
    setFilters(prev => ({ ...prev, query }))
  }

  const handleClearFilters = () => {
    setFilters({
      query: filters.query,
      fileType: 'all',
      orderBy: 'taken_at',
      orderDirection: 'desc',
    })
    setSelectedTags([])
  }

  const toggleTag = (tagId: string) => {
    setSelectedTags(prev =>
      prev.includes(tagId) ? prev.filter(id => id !== tagId) : [...prev, tagId]
    )
  }

  const hasActiveFilters =
    filters.fileType !== 'all' ||
    filters.isFavorite ||
    filters.dateFrom ||
    filters.dateTo ||
    selectedTags.length > 0

  return (
    <div className="flex flex-col h-full">
      <Header title={t.search.title} showSearch={false} />

      {/* Search bar and filters */}
      <div className="sticky top-16 z-20 border-b bg-background px-6 py-4">
        <div className="flex items-center gap-4">
          <form onSubmit={handleSearch} className="relative flex-1 max-w-xl">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder={t.search.placeholder}
              className="pl-9 pr-10"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            {query && (
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setQuery('')
                  setSearchParams({})
                  setFilters(prev => ({ ...prev, query: '' }))
                }}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </form>

          <Sheet open={showFilters} onOpenChange={setShowFilters}>
            <SheetTrigger asChild>
              <Button variant={hasActiveFilters ? 'default' : 'outline'} size="sm">
                <SlidersHorizontal className="mr-2 h-4 w-4" />
                Filtros
                {hasActiveFilters && (
                  <Badge variant="secondary" className="ml-2">
                    {(filters.fileType !== 'all' ? 1 : 0) +
                      (filters.isFavorite ? 1 : 0) +
                      (filters.dateFrom || filters.dateTo ? 1 : 0) +
                      selectedTags.length}
                  </Badge>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Filtros de Busca</SheetTitle>
              </SheetHeader>

              <div className="mt-6 space-y-6">
                {/* File Type */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Image className="h-4 w-4" />
                    Tipo de arquivo
                  </Label>
                  <Select
                    value={filters.fileType}
                    onValueChange={(value: 'all' | 'image' | 'video') =>
                      setFilters(prev => ({ ...prev, fileType: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      <SelectItem value="image">
                        <div className="flex items-center gap-2">
                          <Image className="h-4 w-4" />
                          Imagens
                        </div>
                      </SelectItem>
                      <SelectItem value="video">
                        <div className="flex items-center gap-2">
                          <Video className="h-4 w-4" />
                          Vídeos
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Date Range */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Período
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">De</Label>
                      <Input
                        type="date"
                        value={filters.dateFrom || ''}
                        onChange={(e) =>
                          setFilters(prev => ({ ...prev, dateFrom: e.target.value || undefined }))
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Até</Label>
                      <Input
                        type="date"
                        value={filters.dateTo || ''}
                        onChange={(e) =>
                          setFilters(prev => ({ ...prev, dateTo: e.target.value || undefined }))
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* Favorites */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="favorites"
                    checked={filters.isFavorite || false}
                    onCheckedChange={(checked) =>
                      setFilters(prev => ({ ...prev, isFavorite: checked === true }))
                    }
                  />
                  <Label htmlFor="favorites" className="flex items-center gap-2 cursor-pointer">
                    <Star className="h-4 w-4" />
                    Apenas favoritos
                  </Label>
                </div>

                {/* Tags */}
                {allTags && allTags.length > 0 && (
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      <Tag className="h-4 w-4" />
                      Tags
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {allTags.map((tag) => (
                        <Badge
                          key={tag}
                          variant={selectedTags.includes(tag) ? 'default' : 'outline'}
                          className="cursor-pointer"
                          onClick={() => toggleTag(tag)}
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Order By */}
                <div className="space-y-2">
                  <Label>Ordenar por</Label>
                  <Select
                    value={filters.orderBy}
                    onValueChange={(value) =>
                      setFilters(prev => ({ ...prev, orderBy: value as SearchFilters['orderBy'] }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="taken_at">Data da foto</SelectItem>
                      <SelectItem value="created_at">Data de upload</SelectItem>
                      <SelectItem value="original_filename">Nome do arquivo</SelectItem>
                      <SelectItem value="file_size_bytes">Tamanho</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Order Direction */}
                <div className="space-y-2">
                  <Label>Direção</Label>
                  <Select
                    value={filters.orderDirection}
                    onValueChange={(value: 'asc' | 'desc') =>
                      setFilters(prev => ({ ...prev, orderDirection: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="desc">Mais recentes primeiro</SelectItem>
                      <SelectItem value="asc">Mais antigos primeiro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Clear Filters */}
                {hasActiveFilters && (
                  <Button variant="outline" className="w-full" onClick={handleClearFilters}>
                    Limpar filtros
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Active filters display */}
        {hasActiveFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Filtros ativos:</span>
            {filters.fileType !== 'all' && (
              <Badge variant="secondary">
                {filters.fileType === 'image' ? 'Imagens' : 'Vídeos'}
                <button
                  className="ml-1 hover:text-foreground"
                  onClick={() => setFilters(prev => ({ ...prev, fileType: 'all' }))}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {filters.isFavorite && (
              <Badge variant="secondary">
                Favoritos
                <button
                  className="ml-1 hover:text-foreground"
                  onClick={() => setFilters(prev => ({ ...prev, isFavorite: false }))}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {(filters.dateFrom || filters.dateTo) && (
              <Badge variant="secondary">
                {filters.dateFrom || '...'} - {filters.dateTo || '...'}
                <button
                  className="ml-1 hover:text-foreground"
                  onClick={() => setFilters(prev => ({ ...prev, dateFrom: undefined, dateTo: undefined }))}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {selectedTags.map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
                <button className="ml-1 hover:text-foreground" onClick={() => toggleTag(tag)}>
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-4">
        {isLoading ? (
          <div className="grid grid-cols-4 gap-1">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse bg-muted" />
            ))}
          </div>
        ) : assets && assets.length > 0 ? (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              {assets.length} {assets.length === 1 ? 'resultado' : 'resultados'}
              {filters.query && ` para "${filters.query}"`}
            </p>
            <AssetGrid assets={assets} useWindowScroll />
          </>
        ) : (
          <div className="flex h-[50vh] flex-col items-center justify-center text-center">
            <div className="rounded-full bg-muted p-6">
              <Search className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">
              {filters.query ? t.search.noResults : t.search.empty}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {filters.query
                ? t.search.noResultsDescription
                : t.search.emptyDescription}
            </p>
          </div>
        )}
      </div>

      <AssetViewer assetIds={assetIds} />
      <SelectionToolbar />
    </div>
  )
}
