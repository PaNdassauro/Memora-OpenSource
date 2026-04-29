import { Globe, MapPin, Camera } from 'lucide-react'
import type { MapStats } from './useMapAssets'

interface MapStatsBarProps {
  stats: MapStats
}

export function MapStatsBar({ stats }: MapStatsBarProps) {
  return (
    <div className="flex items-center gap-4 px-4 py-2.5 text-sm">
      <div className="flex items-center gap-1.5">
        <Globe className="h-4 w-4 text-sky-400" />
        <span className="font-semibold">{stats.totalCountries}</span>
        <span className="text-muted-foreground">países</span>
      </div>
      <div className="h-4 w-px bg-white/10" />
      <div className="flex items-center gap-1.5">
        <MapPin className="h-4 w-4 text-sky-400" />
        <span className="font-semibold">{stats.totalCities}</span>
        <span className="text-muted-foreground">cidades</span>
      </div>
      <div className="h-4 w-px bg-white/10" />
      <div className="flex items-center gap-1.5">
        <Camera className="h-4 w-4 text-sky-400" />
        <span className="font-semibold">{stats.totalWithLocation}</span>
        <span className="text-muted-foreground">fotos</span>
      </div>
    </div>
  )
}
