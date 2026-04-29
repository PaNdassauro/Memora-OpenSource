import { useState, useCallback, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Loader2, Camera } from 'lucide-react'
import { useGeoClusters, precisionForZoom, type ClusterMarker } from '@/hooks/useGeoClusters'
import { useAssetsByBbox, type Bbox } from '@/hooks/useAssetsByBbox'
import { useAssetsByCluster, type ClusterRef } from '@/hooks/useAssetsByCluster'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useUIStore } from '@/stores/uiStore'
import { deriveStats } from '@/components/map/useMapAssets'
import { MapStatsBar } from '@/components/map/MapStatsBar'
import { LocationFilterChips } from '@/components/map/LocationFilterChips'
import { LeafletMap } from '@/components/map/LeafletMap'
import { LocationPhotoPanel } from '@/components/map/LocationPhotoPanel'
import { AssetViewer } from '@/components/assets/AssetViewer'
import { AssetGrid } from '@/components/assets/AssetGrid'
import { t } from '@/lib/i18n'

export function MapPage() {
  const navigate = useNavigate()
  const { setFilters } = useUIStore()

  const [zoom, setZoom] = useState(2)
  const precision = precisionForZoom(zoom)
  const { data: clusters = [], isLoading } = useGeoClusters(precision)

  const [bbox, setBbox] = useState<Bbox | null>(null)
  const debouncedBbox = useDebouncedValue(bbox, 300)
  const { data: visibleAssets = [] } = useAssetsByBbox(debouncedBbox)

  const [clusterRef, setClusterRef] = useState<ClusterRef | null>(null)
  const [activeCluster, setActiveCluster] = useState<ClusterMarker | null>(null)
  const { data: clusterAssets = [] } = useAssetsByCluster(clusterRef)
  const [isPanelOpen, setIsPanelOpen] = useState(false)

  const [flyTarget, setFlyTarget] = useState<{ lat: number; lng: number; zoom: number } | null>(null)
  const [activeFilter, setActiveFilter] = useState<string | null>(null)

  const stats = useMemo(() => deriveStats(clusters), [clusters])

  // Once the cluster's photos arrive, open the panel.
  useEffect(() => {
    if (clusterRef && clusterAssets.length > 0) {
      setIsPanelOpen(true)
    }
  }, [clusterRef, clusterAssets])

  const handleBoundsChange = useCallback((nextBbox: Bbox, nextZoom: number) => {
    setBbox(nextBbox)
    setZoom(nextZoom)
  }, [])

  const handleClusterClick = useCallback((cluster: ClusterMarker) => {
    setActiveCluster(cluster)
    setClusterRef({ lat: cluster.lat, lng: cluster.lng, precision })
  }, [precision])

  const handleChipSelect = useCallback((name: string, center: [number, number]) => {
    setActiveFilter(name)
    setFlyTarget({ lat: center[0], lng: center[1], zoom: 6 })
  }, [])

  const handleChipClear = useCallback(() => {
    setActiveFilter(null)
    setFlyTarget({ lat: 20, lng: 0, zoom: 2 })
  }, [])

  const handleFlyComplete = useCallback(() => {
    setFlyTarget(null)
  }, [])

  const handlePanelClose = useCallback(() => {
    setIsPanelOpen(false)
    setClusterRef(null)
    setActiveCluster(null)
  }, [])

  const handleGoToPhotos = useCallback((country: string) => {
    setFilters({ country })
    navigate('/')
  }, [setFilters, navigate])

  const panelLocation = activeCluster
    ? [activeCluster.city, activeCluster.country].filter(Boolean).join(', ') || 'Local desconhecido'
    : null

  if (isLoading && clusters.length === 0) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (stats.totalWithLocation === 0) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center text-center animate-fade-in-up">
        <div className="rounded-full bg-muted p-6">
          <MapPin className="h-12 w-12 text-muted-foreground" />
        </div>
        <h2 className="mt-4 text-xl font-semibold">{t.map.empty}</h2>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          {t.map.emptyDescription}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-screen">
      <MapStatsBar stats={stats} />
      <LocationFilterChips
        stats={stats}
        activeFilter={activeFilter}
        onSelect={handleChipSelect}
        onClear={handleChipClear}
        onGoToPhotos={handleGoToPhotos}
      />

      <div className="h-[75vh] min-h-[450px] relative">
        <LeafletMap
          clusters={clusters}
          flyTarget={flyTarget}
          onFlyComplete={handleFlyComplete}
          onClusterClick={handleClusterClick}
          onBoundsChange={handleBoundsChange}
        />
      </div>

      {/* Photos in viewport */}
      {visibleAssets.length > 0 && (
        <div className="px-2 pt-1.5 pb-4">
          <div className="flex items-center justify-between mb-1.5 px-1">
            <div className="flex items-center gap-2 text-sm">
              <Camera className="h-4 w-4 text-sky-400" />
              <span className="font-semibold">Fotos nesta área</span>
            </div>
            <span className="text-xs text-muted-foreground">
              {visibleAssets.length} {visibleAssets.length === 1 ? 'foto' : 'fotos'}
            </span>
          </div>
          <AssetGrid assets={visibleAssets} targetRowHeight={180} gap={2} useWindowScroll />
        </div>
      )}

      <LocationPhotoPanel
        assets={clusterAssets}
        locationName={panelLocation}
        isOpen={isPanelOpen}
        onClose={handlePanelClose}
      />

      <AssetViewer assetIds={isPanelOpen ? clusterAssets.map(a => a.id) : visibleAssets.map(a => a.id)} />
    </div>
  )
}
