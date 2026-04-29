import { useState, useCallback, useMemo } from 'react'
import { Search, LogOut, X, SlidersHorizontal, Calendar, Tag, Image, Video, Star, Menu, Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { useAllTags } from '@/hooks/useTags'
import { useProfile } from '@/hooks/useProfile'
import { useCountryList } from '@/hooks/useCountryList'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { t } from '@/lib/i18n'

interface HeaderProps {
  title?: string
  showSearch?: boolean
  showFilters?: boolean
  searchPlaceholder?: string
  leftAction?: React.ReactNode
  rightAction?: React.ReactNode
  filterContent?: React.ReactNode
  activeFilterCount?: number
}

export function Header({ title = t.photos.title, showSearch = true, showFilters: showFiltersButton = true, searchPlaceholder = t.photos.searchPlaceholder, leftAction, rightAction, filterContent, activeFilterCount: externalFilterCount }: HeaderProps) {
  const logout = useAuthStore((s) => s.logout)
  const user = useAuthStore((s) => s.user)
  const { data: profile } = useProfile()
  const userLabel =
    profile?.display_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email ||
    ''
  const initial = (userLabel || 'M').trim().charAt(0).toUpperCase()
  const {
    selectedAssetIds,
    clearSelection,
    searchQuery,
    setSearchQuery,
    filters,
    setFilters,
    clearFilters,
    hasActiveFilters,
    setMobileSidebarOpen,
  } = useUIStore()
  const { data: allTags } = useAllTags()
  const countryList = useCountryList()
  const [showFilters, setShowFilters] = useState(false)
  const isMobile = useIsMobile()

  const handleClearSearch = useCallback(() => {
    setSearchQuery('')
  }, [setSearchQuery])

  const [tagSearch, setTagSearch] = useState('')

  const toggleTag = (tag: string) => {
    const newTags = filters.tags.includes(tag)
      ? filters.tags.filter(t => t !== tag)
      : [...filters.tags, tag]
    setFilters({ tags: newTags })
    setTagSearch('')
  }

  const filteredTags = useMemo(() => {
    if (!allTags) return []
    const q = tagSearch.trim().toLowerCase()
    const available = allTags.filter(tag => !filters.tags.includes(tag))
    if (!q) return available.slice(0, 20)
    return available.filter(tag => tag.toLowerCase().includes(q)).slice(0, 20)
  }, [allTags, tagSearch, filters.tags])

  const hasSelection = selectedAssetIds.size > 0
  const defaultFiltersCount =
    (filters.fileType !== 'all' ? 1 : 0) +
    (filters.isFavorite ? 1 : 0) +
    (filters.dateFrom || filters.dateTo ? 1 : 0) +
    filters.tags.length +
    (filters.country ? 1 : 0)
  const activeFiltersCount = externalFilterCount ?? defaultFiltersCount

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 sm:gap-4 px-2 sm:px-4">
      {/* Mobile menu button */}
      {isMobile && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileSidebarOpen(true)}
          className="flex-shrink-0"
        >
          <Menu className="h-5 w-5" />
        </Button>
      )}

      {/* Left: back action + Title or Selection */}
      <div className="flex flex-shrink-0 items-center gap-2">
        {leftAction && !hasSelection && leftAction}
        {hasSelection ? (
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              {t.actions.cancel}
            </Button>
            <span className="text-sm text-muted-foreground">
              {selectedAssetIds.size} {t.photos.selected}
            </span>
          </div>
        ) : (
          <h1 className={cn(
            'font-semibold',
            isMobile ? 'text-base' : 'text-lg'
          )}>{title}</h1>
        )}
      </div>

      {/* Center: Search with filters */}
      {showSearch && !hasSelection && (
        <div className={cn(
          'flex-1 mx-auto',
          isMobile ? 'max-w-full' : 'max-w-md'
        )}>
          <div className="relative flex items-center bg-white/10 backdrop-blur-xl rounded-xl border border-white/20 shadow-lg shadow-black/10">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-16 bg-transparent border-0 rounded-xl focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground/70 transition-colors duration-200"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {showFiltersButton && (
              <Sheet open={showFilters} onOpenChange={setShowFilters}>
                <SheetTrigger asChild>
                  <button
                    type="button"
                    className={`p-1 rounded ${hasActiveFilters() ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    {activeFiltersCount > 0 && (
                      <span className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-primary text-[9px] font-medium text-primary-foreground flex items-center justify-center">
                        {activeFiltersCount}
                      </span>
                    )}
                  </button>
                </SheetTrigger>
                <SheetContent>
                  <SheetHeader>
                    <SheetTitle>Filtros</SheetTitle>
                  </SheetHeader>

                  {filterContent ? (
                    <div className="mt-6">{filterContent}</div>
                  ) : (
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
                          setFilters({ fileType: value })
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
                              Videos
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Date Range */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        Periodo
                      </Label>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs text-muted-foreground">De</Label>
                          <Input
                            type="date"
                            value={filters.dateFrom || ''}
                            onChange={(e) =>
                              setFilters({ dateFrom: e.target.value || undefined })
                            }
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Ate</Label>
                          <Input
                            type="date"
                            value={filters.dateTo || ''}
                            onChange={(e) =>
                              setFilters({ dateTo: e.target.value || undefined })
                            }
                          />
                        </div>
                      </div>
                    </div>

                    {/* Favorites */}
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="favorites"
                        checked={filters.isFavorite}
                        onCheckedChange={(checked) =>
                          setFilters({ isFavorite: checked === true })
                        }
                      />
                      <Label htmlFor="favorites" className="flex items-center gap-2 cursor-pointer">
                        <Star className="h-4 w-4" />
                        Apenas favoritos
                      </Label>
                    </div>

                    {/* Country */}
                    {countryList.length > 0 && (
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2">
                          <Globe className="h-4 w-4" />
                          País
                        </Label>
                        <Select
                          value={filters.country ?? '__all__'}
                          onValueChange={(value: string) =>
                            setFilters({ country: value === '__all__' ? null : value })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__all__">Todos</SelectItem>
                            {countryList.map((country) => (
                              <SelectItem key={country} value={country}>
                                {country}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {/* Tags */}
                    {allTags && allTags.length > 0 && (
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2">
                          <Tag className="h-4 w-4" />
                          Tags
                        </Label>

                        {/* Selected tags */}
                        {filters.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {filters.tags.map((tag) => (
                              <Badge
                                key={tag}
                                variant="default"
                                className="cursor-pointer gap-1 pr-1.5"
                                onClick={() => toggleTag(tag)}
                              >
                                {tag}
                                <X className="h-3 w-3" />
                              </Badge>
                            ))}
                          </div>
                        )}

                        {/* Search input */}
                        <Input
                          placeholder="Buscar tags..."
                          value={tagSearch}
                          onChange={(e) => setTagSearch(e.target.value)}
                          className="h-8 text-sm"
                        />

                        {/* Suggestions */}
                        {filteredTags.length > 0 && (
                          <div className="max-h-40 overflow-y-auto rounded-md border border-white/10 bg-background/50 p-1.5">
                            <div className="flex flex-wrap gap-1.5">
                              {filteredTags.map((tag) => (
                                <Badge
                                  key={tag}
                                  variant="outline"
                                  className="cursor-pointer text-xs hover:bg-primary/20"
                                  onClick={() => toggleTag(tag)}
                                >
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Clear Filters */}
                    {hasActiveFilters() && (
                      <Button variant="outline" className="w-full" onClick={clearFilters}>
                        Limpar filtros
                      </Button>
                    )}
                  </div>
                  )}
                </SheetContent>
              </Sheet>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Spacer when no search */}
      {(!showSearch || hasSelection) && <div className="flex-1" />}

      {/* Right action */}
      {rightAction && <div className="flex-shrink-0">{rightAction}</div>}

      {/* Right: User menu */}
      <div className="flex items-center gap-1 flex-shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                  {initial}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              {t.auth.logout}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
