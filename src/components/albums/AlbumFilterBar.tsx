import { useMemo } from 'react'
import { MapPin, Camera, User, ClipboardList, Calendar, Globe, Tag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { TechnicalSheetWithVendors } from '@/hooks/useTechnicalSheet'
import type { AlbumWithCover } from '@/hooks/useAlbums'
import { t } from '@/lib/i18n'

export interface AlbumFilters {
  producer: string | null
  venue: string | null
  photographer: string | null
  hasSheet: boolean | null
  country: string | null
  tag: string | null
  dateFrom: string | undefined
  dateTo: string | undefined
}

export const EMPTY_FILTERS: AlbumFilters = {
  producer: null,
  venue: null,
  photographer: null,
  hasSheet: null,
  country: null,
  tag: null,
  dateFrom: undefined,
  dateTo: undefined,
}

export function countActiveAlbumFilters(filters: AlbumFilters): number {
  return (filters.producer ? 1 : 0) +
    (filters.venue ? 1 : 0) +
    (filters.photographer ? 1 : 0) +
    (filters.hasSheet !== null ? 1 : 0) +
    (filters.country ? 1 : 0) +
    (filters.tag ? 1 : 0) +
    (filters.dateFrom || filters.dateTo ? 1 : 0)
}

interface AlbumFilterContentProps {
  filters: AlbumFilters
  onChange: (filters: AlbumFilters) => void
  sheetsMap: Map<string, TechnicalSheetWithVendors> | undefined
  albums: AlbumWithCover[] | undefined
}

const ALL_VALUE = '__all__'
const HAS_SHEET_VALUE = '__has__'
const NO_SHEET_VALUE = '__no__'

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  const set = new Set<string>()
  for (const v of values) {
    const trimmed = v?.trim()
    if (trimmed && trimmed.toLowerCase() !== 'n/a') set.add(trimmed)
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export function AlbumFilterContent({ filters, onChange, sheetsMap, albums }: AlbumFilterContentProps) {
  const sheets = useMemo(() => {
    if (!sheetsMap) return []
    return [...sheetsMap.values()]
  }, [sheetsMap])

  const producers = useMemo(() => uniqueSorted(sheets.map(s => s.producer_name)), [sheets])
  const venues = useMemo(() => uniqueSorted(sheets.map(s => s.venue)), [sheets])
  const photographers = useMemo(() => uniqueSorted(sheets.map(s => s.photographer_name)), [sheets])

  const countries = useMemo(() => {
    if (!albums) return []
    return uniqueSorted(albums.map(a => a.cover_asset?.country || a.fallback_country))
  }, [albums])

  const albumTags = useMemo(() => {
    if (!albums) return []
    const set = new Set<string>()
    for (const a of albums) {
      a.tags?.forEach(tag => set.add(tag))
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [albums])

  const hasActive = countActiveAlbumFilters(filters) > 0

  return (
    <div className="space-y-6">
      {/* Date Range (event_date) */}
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
              onChange={e => onChange({ ...filters, dateFrom: e.target.value || undefined })}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Ate</Label>
            <Input
              type="date"
              value={filters.dateTo || ''}
              onChange={e => onChange({ ...filters, dateTo: e.target.value || undefined })}
            />
          </div>
        </div>
      </div>

      {/* Country */}
      {countries.length > 0 && (
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            Pais
          </Label>
          <Select
            value={filters.country ?? ALL_VALUE}
            onValueChange={v => onChange({ ...filters, country: v === ALL_VALUE ? null : v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>Todos</SelectItem>
              {countries.map(c => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Tag */}
      {albumTags.length > 0 && (
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Tag className="h-4 w-4" />
            {t.albumTags.filterLabel}
          </Label>
          <Select
            value={filters.tag ?? ALL_VALUE}
            onValueChange={v => onChange({ ...filters, tag: v === ALL_VALUE ? null : v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>{t.albumTags.filterAll}</SelectItem>
              {albumTags.map(tag => (
                <SelectItem key={tag} value={tag}>{tag}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Producer */}
      {producers.length > 0 && (
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <User className="h-4 w-4" />
            Produtora
          </Label>
          <Select
            value={filters.producer ?? ALL_VALUE}
            onValueChange={v => onChange({ ...filters, producer: v === ALL_VALUE ? null : v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>Todas</SelectItem>
              {producers.map(p => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Venue */}
      {venues.length > 0 && (
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            Local
          </Label>
          <Select
            value={filters.venue ?? ALL_VALUE}
            onValueChange={v => onChange({ ...filters, venue: v === ALL_VALUE ? null : v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>Todos</SelectItem>
              {venues.map(v => (
                <SelectItem key={v} value={v}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Photographer */}
      {photographers.length > 0 && (
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Camera className="h-4 w-4" />
            Fotografo
          </Label>
          <Select
            value={filters.photographer ?? ALL_VALUE}
            onValueChange={v => onChange({ ...filters, photographer: v === ALL_VALUE ? null : v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>Todos</SelectItem>
              {photographers.map(p => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Has Sheet */}
      <div className="space-y-2">
        <Label className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4" />
          Ficha Tecnica
        </Label>
        <Select
          value={filters.hasSheet === true ? HAS_SHEET_VALUE : filters.hasSheet === false ? NO_SHEET_VALUE : ALL_VALUE}
          onValueChange={v => onChange({ ...filters, hasSheet: v === HAS_SHEET_VALUE ? true : v === NO_SHEET_VALUE ? false : null })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Todos</SelectItem>
            <SelectItem value={HAS_SHEET_VALUE}>Com ficha</SelectItem>
            <SelectItem value={NO_SHEET_VALUE}>Sem ficha</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Clear */}
      {hasActive && (
        <Button variant="outline" className="w-full" onClick={() => onChange(EMPTY_FILTERS)}>
          Limpar filtros
        </Button>
      )}
    </div>
  )
}
