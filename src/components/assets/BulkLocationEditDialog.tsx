import { useState, useEffect, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'
import { useQueryClient } from '@tanstack/react-query'
import { t } from '@/lib/i18n'
import { Checkbox } from '@/components/ui/checkbox'
import { MapPin, Search, Loader2, X } from 'lucide-react'

import 'leaflet/dist/leaflet.css'

// Fix default marker icon
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

// @ts-expect-error - Leaflet icon fix
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

interface BulkLocationEditDialogProps {
  assetIds: string[]
  albumName?: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface SearchResult {
  lat: string
  lon: string
  display_name: string
  address?: {
    city?: string
    town?: string
    village?: string
    country?: string
  }
}

// Component to handle map clicks
function MapClickHandler({
  onLocationSelect,
}: {
  onLocationSelect: (lat: number, lng: number) => void
}) {
  useMapEvents({
    click: (e) => {
      onLocationSelect(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

// Component to recenter map
function MapController({ center }: { center: [number, number] | null }) {
  const map = useMap()

  useEffect(() => {
    if (center) {
      map.setView(center, 13)
    }
  }, [center, map])

  return null
}

export function BulkLocationEditDialog({
  assetIds,
  albumName,
  open,
  onOpenChange,
}: BulkLocationEditDialogProps) {
  const [position, setPosition] = useState<[number, number] | null>(null)
  const [city, setCity] = useState('')
  const [country, setCountry] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [onlyMissing, setOnlyMissing] = useState(false)

  const queryClient = useQueryClient()

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setPosition(null)
      setCity('')
      setCountry('')
      setSearchQuery('')
      setSearchResults([])
      setOnlyMissing(false)
    }
  }, [open])

  // Search for location using Nominatim
  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) return

    setIsSearching(true)
    setShowResults(true)

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchQuery
        )}&limit=5&addressdetails=1`,
        {
          headers: {
            'Accept-Language': 'pt-BR',
          },
        }
      )
      const data: SearchResult[] = await response.json()
      setSearchResults(data)
    } catch (error) {
      console.error('Search failed:', error)
      toast.error('Erro ao buscar localização')
    } finally {
      setIsSearching(false)
    }
  }, [searchQuery])

  // Reverse geocode to get city/country
  const reverseGeocode = useCallback(async (lat: number, lng: number) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`,
        {
          headers: {
            'Accept-Language': 'pt-BR',
          },
        }
      )
      const data = await response.json()

      if (data.address) {
        const cityName =
          data.address.city ||
          data.address.town ||
          data.address.village ||
          data.address.municipality ||
          ''
        const countryName = data.address.country || ''
        setCity(cityName)
        setCountry(countryName)
      }
    } catch (error) {
      console.error('Reverse geocode failed:', error)
    }
  }, [])

  // Handle location selection from map click
  const handleLocationSelect = useCallback(
    (lat: number, lng: number) => {
      setPosition([lat, lng])
      reverseGeocode(lat, lng)
    },
    [reverseGeocode]
  )

  // Handle search result selection
  const handleResultSelect = useCallback((result: SearchResult) => {
    const lat = parseFloat(result.lat)
    const lng = parseFloat(result.lon)
    setPosition([lat, lng])
    setShowResults(false)
    setSearchQuery(result.display_name.split(',')[0])

    if (result.address) {
      const cityName =
        result.address.city ||
        result.address.town ||
        result.address.village ||
        ''
      setCity(cityName)
      setCountry(result.address.country || '')
    }
  }, [])

  // Save location for all assets
  const handleSave = async () => {
    if (!position) {
      toast.error('Selecione uma localização no mapa')
      return
    }

    setIsSaving(true)

    try {
      const BATCH_SIZE = 200
      for (let i = 0; i < assetIds.length; i += BATCH_SIZE) {
        const chunk = assetIds.slice(i, i + BATCH_SIZE)
        let query = supabase
          .from('assets')
          .update({
            latitude: position[0],
            longitude: position[1],
            city: city.trim() || null,
            country: country.trim() || null,
          })
          .in('id', chunk)

        if (onlyMissing) {
          query = query.is('latitude', null)
        }

        const { error } = await query
        if (error) throw error
      }

      toast.success(
        onlyMissing
          ? 'Localização definida para fotos sem GPS'
          : `Localização definida para ${assetIds.length} fotos`
      )
      queryClient.invalidateQueries({ queryKey: ['assets'] })
      onOpenChange(false)
    } catch (error) {
      console.error('Failed to update locations:', error)
      toast.error('Erro ao salvar localização')
    } finally {
      setIsSaving(false)
    }
  }

  // Default center (Brazil)
  const defaultCenter: [number, number] = position || [-14.235, -51.9253]
  const defaultZoom = position ? 13 : 4

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            {t.location.setForAlbum}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Definir a mesma localização para {assetIds.length} fotos
            {albumName && ` do álbum "${albumName}"`}
          </p>

          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox
              id="only-missing"
              checked={onlyMissing}
              onCheckedChange={(checked) => setOnlyMissing(!!checked)}
            />
            <span className="text-sm text-muted-foreground">
              Apenas fotos sem localização (preservar GPS existente)
            </span>
          </label>

          {/* Search input */}
          <div className="relative">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  placeholder={t.location.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  className="pr-8"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setSearchQuery('')
                      setShowResults(false)
                    }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={handleSearch}
                disabled={isSearching}
              >
                {isSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            </div>

            {/* Search results dropdown */}
            {showResults && searchResults.length > 0 && (
              <div className="absolute z-[1000] mt-1 w-full rounded-md border bg-popover shadow-lg">
                {searchResults.map((result, index) => (
                  <button
                    key={index}
                    type="button"
                    className="w-full px-3 py-2 text-left text-sm hover:bg-accent"
                    onClick={() => handleResultSelect(result)}
                  >
                    <p className="truncate">{result.display_name}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Map */}
          <div className="h-[300px] overflow-hidden rounded-lg border">
            <MapContainer
              center={defaultCenter}
              zoom={defaultZoom}
              className="h-full w-full"
              style={{ background: 'hsl(var(--muted))' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapClickHandler onLocationSelect={handleLocationSelect} />
              <MapController center={position} />
              {position && <Marker position={position} />}
            </MapContainer>
          </div>

          <p className="text-xs text-muted-foreground">
            {t.location.clickToSelect}
          </p>

          {/* Location info */}
          {position && (
            <div className="rounded-lg border bg-muted/50 p-3">
              <div className="grid gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Coordenadas:</span>
                  <span className="font-mono">
                    {position[0].toFixed(6)}, {position[1].toFixed(6)}
                  </span>
                </div>
                {(city || country) && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Local:</span>
                    <span>{[city, country].filter(Boolean).join(', ')}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t.actions.cancel}
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !position}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              onlyMissing
                ? 'Aplicar a fotos sem localização'
                : `Aplicar a ${assetIds.length} fotos`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
