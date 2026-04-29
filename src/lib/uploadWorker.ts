// Web Worker — processes CPU-heavy work off the main thread
// Handles: SHA-256 hash + thumbnail (OffscreenCanvas) + EXIF parsing

import exifr from 'exifr'
import type { AssetMetadata } from '@/types/schemas'

export interface WorkerInput {
  id: string
  file: File
  isVideo: boolean
}

export interface WorkerOutput {
  id: string
  hash?: string
  thumbnailBlob?: Blob
  width: number
  height: number
  exifData: AssetMetadata
}

async function computeHash(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

async function extractExif(file: File): Promise<AssetMetadata> {
  try {
    const exif = await exifr.parse(file, {
      tiff: true, exif: true, gps: true,
      icc: false, iptc: true, xmp: true,
      translateKeys: true, translateValues: true, reviveValues: true,
    })
    if (!exif) return {}

    let taken_at: string | undefined
    if (exif.DateTimeOriginal) taken_at = new Date(exif.DateTimeOriginal).toISOString()
    else if (exif.CreateDate) taken_at = new Date(exif.CreateDate).toISOString()
    else if (exif.ModifyDate) taken_at = new Date(exif.ModifyDate).toISOString()

    const metadata: AssetMetadata = {
      taken_at,
      latitude: exif.latitude,
      longitude: exif.longitude,
      camera_make: exif.Make,
      camera_model: exif.Model,
      lens_model: exif.LensModel ?? exif.LensMake,
      focal_length: exif.FocalLength,
      aperture: exif.FNumber ?? exif.ApertureValue,
      iso: exif.ISO,
      exposure_time: exif.ExposureTime
        ? (exif.ExposureTime >= 1 ? `${exif.ExposureTime}s` : `1/${Math.round(1 / exif.ExposureTime)}`)
        : undefined,
    }

    return Object.fromEntries(
      Object.entries(metadata).filter(([, v]) => v !== undefined)
    ) as AssetMetadata
  } catch {
    return {}
  }
}

async function generateThumbnail(
  file: File,
  maxSize = 400
): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file)
  const origWidth = bitmap.width
  const origHeight = bitmap.height

  let w = origWidth
  let h = origHeight
  if (w > h) {
    if (w > maxSize) { h = Math.round(h * maxSize / w); w = maxSize }
  } else {
    if (h > maxSize) { w = Math.round(w * maxSize / h); h = maxSize }
  }

  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()

  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 })
  return { blob, width: origWidth, height: origHeight }
}

self.onmessage = async (e: MessageEvent<WorkerInput>) => {
  const { id, file, isVideo } = e.data
  const output: WorkerOutput = { id, width: 0, height: 0, exifData: {} }

  if (isVideo) {
    // For videos, only compute hash (thumbnail/metadata uses DOM APIs on main thread)
    const hash = await computeHash(file).catch(() => undefined)
    output.hash = hash
  } else {
    // Run hash, EXIF, and thumbnail all in parallel
    const [hash, exif, thumbResult] = await Promise.allSettled([
      computeHash(file),
      extractExif(file),
      generateThumbnail(file),
    ])

    if (hash.status === 'fulfilled') output.hash = hash.value
    if (exif.status === 'fulfilled') output.exifData = exif.value
    if (thumbResult.status === 'fulfilled') {
      output.thumbnailBlob = thumbResult.value.blob
      output.width = thumbResult.value.width
      output.height = thumbResult.value.height
    }
  }

  const transfer: Transferable[] = []
  if (output.thumbnailBlob) transfer.push(output.thumbnailBlob)

  self.postMessage(output, { transfer })
}
