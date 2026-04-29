import { useEffect, useCallback, useRef, useState } from 'react'
import MapGL, { Marker, NavigationControl, type MapRef } from 'react-map-gl/maplibre'
import type { StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { getThumbnailUrl, getAssetUrl } from '@/lib/storage'
import type { ClusterMarker } from '@/hooks/useGeoClusters'
import type { Bbox } from '@/hooks/useAssetsByBbox'

interface LeafletMapProps {
  clusters: ClusterMarker[]
  flyTarget: { lat: number; lng: number; zoom: number } | null
  onFlyComplete: () => void
  onClusterClick: (cluster: ClusterMarker) => void
  onBoundsChange?: (bbox: Bbox, zoom: number) => void
}

const STYLE_URL = 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json'

/** Fetch CARTO Voyager style and patch text labels to prefer Portuguese */
async function fetchPortugueseStyle(): Promise<StyleSpecification> {
  const res = await fetch(STYLE_URL)
  const style: StyleSpecification = await res.json()

  for (const layer of style.layers) {
    const layout = (layer as { layout?: Record<string, unknown> }).layout
    if (!layout?.['text-field']) continue

    const field = layout['text-field']

    if (typeof field === 'string' && (field.includes('{name}') || field.includes('{name_en}'))) {
      layout['text-field'] = ['coalesce', ['get', 'name:pt'], ['get', 'name']]
    }

    if (Array.isArray(field) && field[0] === 'get' && (field[1] === 'name' || field[1] === 'name_en')) {
      layout['text-field'] = ['coalesce', ['get', 'name:pt'], ['get', 'name']]
    }
  }

  return style
}

export function LeafletMap({ clusters, flyTarget, onFlyComplete, onClusterClick, onBoundsChange }: LeafletMapProps) {
  const mapRef = useRef<MapRef>(null)
  const [mapStyle, setMapStyle] = useState<StyleSpecification | null>(null)

  useEffect(() => {
    fetchPortugueseStyle().then(setMapStyle)
  }, [])

  const emitBounds = useCallback(() => {
    if (!mapRef.current || !onBoundsChange) return
    const bounds = mapRef.current.getBounds()
    const zoom = mapRef.current.getZoom()
    onBoundsChange(
      {
        south: bounds.getSouth(),
        north: bounds.getNorth(),
        west: bounds.getWest(),
        east: bounds.getEast(),
      },
      zoom,
    )
  }, [onBoundsChange])

  useEffect(() => {
    if (flyTarget && mapRef.current) {
      mapRef.current.flyTo({
        center: [flyTarget.lng, flyTarget.lat],
        zoom: flyTarget.zoom,
        duration: 1500,
      })
      const timer = setTimeout(onFlyComplete, 1600)
      return () => clearTimeout(timer)
    }
  }, [flyTarget, onFlyComplete])

  if (!mapStyle) {
    return <div className="h-full w-full bg-[#f2efe9]" />
  }

  return (
    <MapGL
      ref={mapRef}
      mapStyle={mapStyle}
      initialViewState={{
        latitude: 20,
        longitude: 0,
        zoom: 2,
      }}
      minZoom={2}
      maxZoom={18}
      style={{ width: '100%', height: '100%' }}
      attributionControl={{ compact: true }}
      onMoveEnd={emitBounds}
      onLoad={emitBounds}
    >
      <NavigationControl position="bottom-right" showCompass={false} />

      {clusters.map(cluster => {
        const thumbUrl = cluster.sample_thumbnail
          ? getThumbnailUrl(cluster.sample_thumbnail)
          : getAssetUrl(cluster.sample_thumbnail ?? '')
        return (
          <Marker
            key={`${cluster.lat},${cluster.lng}`}
            latitude={cluster.lat}
            longitude={cluster.lng}
            anchor="center"
            onClick={(e) => {
              e.originalEvent.stopPropagation()
              onClusterClick(cluster)
            }}
          >
            <div className="relative cursor-pointer">
              <div
                className="photo-marker"
                style={{
                  width: 36,
                  height: 36,
                  backgroundImage: `url('${thumbUrl}')`,
                }}
              />
              {cluster.photo_count > 1 && (
                <div className="photo-marker-badge">
                  {cluster.photo_count}
                </div>
              )}
            </div>
          </Marker>
        )
      })}
    </MapGL>
  )
}
