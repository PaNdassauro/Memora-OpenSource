import { useNavigate } from 'react-router-dom'
import { MapPin, Camera, Images } from 'lucide-react'
import type { Asset } from '@/types/database.types'
import { getAssetUrl, getThumbnailUrl } from '@/lib/storage'
import { useUIStore } from '@/stores/uiStore'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'

interface LocationPhotoPanelProps {
  assets: Asset[]
  locationName: string | null
  isOpen: boolean
  onClose: () => void
}


export function LocationPhotoPanel({ assets, locationName, isOpen, onClose }: LocationPhotoPanelProps) {
  const { openViewer, setFilters } = useUIStore()
  const navigate = useNavigate()
  const isMobile = useIsMobile()

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side={isMobile ? 'bottom' : 'right'} className={isMobile ? 'max-h-[70vh]' : ''}>
        <SheetHeader className="pb-4">
          <SheetTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-sky-400" />
            {locationName ?? 'Local'}
          </SheetTitle>
          <SheetDescription className="flex items-center gap-1.5">
            <Camera className="h-3.5 w-3.5" />
            {assets.length} {assets.length === 1 ? 'foto' : 'fotos'}
          </SheetDescription>
        </SheetHeader>

        {assets.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="mb-3 w-full gap-2"
            onClick={() => {
              // Compute bounding box of the cluster's assets
              const lats = assets.map(a => Number(a.latitude)).filter(n => !isNaN(n))
              const lngs = assets.map(a => Number(a.longitude)).filter(n => !isNaN(n))
              if (lats.length > 0) {
                const lat = (Math.min(...lats) + Math.max(...lats)) / 2
                const lng = (Math.min(...lngs) + Math.max(...lngs)) / 2
                const radius = Math.max(
                  Math.max(...lats) - Math.min(...lats),
                  Math.max(...lngs) - Math.min(...lngs),
                  0.005 // minimum radius to catch all co-located photos
                ) / 2 + 0.002
                setFilters({ location: { lat, lng, radius } })
              }
              onClose()
              navigate('/')
            }}
          >
            <Images className="h-4 w-4" />
            Ver todas as fotos
          </Button>
        )}

        <div className="grid grid-cols-3 gap-1.5 overflow-y-auto max-h-[calc(100vh-190px)] pr-1">
          {assets.map(asset => (
            <button
              key={asset.id}
              onClick={() => openViewer(asset.id)}
              className="relative aspect-square rounded-lg overflow-hidden group cursor-pointer"
            >
              <img
                src={asset.thumbnail_path ? getThumbnailUrl(asset.thumbnail_path) : getAssetUrl(asset.file_path)}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
            </button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
