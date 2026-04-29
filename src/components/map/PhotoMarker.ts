import L from 'leaflet'

export function createPhotoIcon(thumbnailUrl: string, size = 40): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="photo-marker" style="width:${size}px;height:${size}px;background-image:url('${thumbnailUrl}')"></div>`,
  })
}
