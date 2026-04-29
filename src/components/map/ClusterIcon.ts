import L from 'leaflet'

interface MarkerCluster {
  getChildCount(): number
  getAllChildMarkers(): L.Marker[]
}

export function createClusterIcon(cluster: MarkerCluster): L.DivIcon {
  const count = cluster.getChildCount()
  const markers = cluster.getAllChildMarkers() as Array<L.Marker & { options: L.MarkerOptions & { thumbnailUrl?: string } }>

  // Get up to 4 thumbnail URLs from child markers
  const thumbs = markers
    .slice(0, 4)
    .map(m => m.options.thumbnailUrl)
    .filter(Boolean) as string[]

  const size = count < 10 ? 50 : count < 100 ? 60 : 70
  const thumbSize = Math.floor((size - 10) / 2)

  const thumbsHtml = thumbs
    .map(url => `<div class="cluster-marker-thumb" style="width:${thumbSize}px;height:${thumbSize}px;background-image:url('${url}')"></div>`)
    .join('')

  // Fill empty slots if less than 4 thumbs
  const emptySlots = 4 - thumbs.length
  const emptyHtml = Array(emptySlots)
    .fill(`<div class="cluster-marker-thumb" style="width:${thumbSize}px;height:${thumbSize}px;background:rgba(255,255,255,0.05)"></div>`)
    .join('')

  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="cluster-marker" style="width:${size}px;height:${size}px">
      ${thumbsHtml}${emptyHtml}
      <div class="cluster-marker-badge">${count}</div>
    </div>`,
  })
}
