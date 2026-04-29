import exifr from 'exifr'
import type { AssetMetadata } from '@/types/schemas'

/**
 * Extract EXIF metadata from an image file
 */
export async function extractExifData(file: File): Promise<AssetMetadata> {
  try {
    const exif = await exifr.parse(file, {
      // Parse all available tags
      tiff: true,
      exif: true,
      gps: true,
      icc: false,
      iptc: true,
      xmp: true,
      // Output options
      translateKeys: true,
      translateValues: true,
      reviveValues: true,
    })

    if (!exif) {
      return {}
    }

    // Extract date taken
    let taken_at: string | undefined
    if (exif.DateTimeOriginal) {
      taken_at = new Date(exif.DateTimeOriginal).toISOString()
    } else if (exif.CreateDate) {
      taken_at = new Date(exif.CreateDate).toISOString()
    } else if (exif.ModifyDate) {
      taken_at = new Date(exif.ModifyDate).toISOString()
    }

    // Extract GPS coordinates
    let latitude: number | undefined
    let longitude: number | undefined
    if (exif.latitude !== undefined && exif.longitude !== undefined) {
      latitude = exif.latitude
      longitude = exif.longitude
    }

    // Build metadata object
    const metadata: AssetMetadata = {
      taken_at,
      latitude,
      longitude,
      camera_make: exif.Make || undefined,
      camera_model: exif.Model || undefined,
      lens_model: exif.LensModel || exif.LensMake || undefined,
      focal_length: exif.FocalLength || undefined,
      aperture: exif.FNumber || exif.ApertureValue || undefined,
      iso: exif.ISO || undefined,
      exposure_time: exif.ExposureTime ? formatExposureTime(exif.ExposureTime) : undefined,
    }

    // Remove undefined values
    return Object.fromEntries(
      Object.entries(metadata).filter(([_, v]) => v !== undefined)
    ) as AssetMetadata
  } catch (error) {
    console.warn('Failed to extract EXIF data:', error)
    return {}
  }
}

/**
 * Format exposure time as a readable fraction (e.g., "1/250")
 */
function formatExposureTime(value: number): string {
  if (value >= 1) {
    return `${value}s`
  }
  const denominator = Math.round(1 / value)
  return `1/${denominator}`
}

/**
 * Get image dimensions from a file
 */
export function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load image'))
    }

    img.src = url
  })
}

/**
 * Generate a thumbnail from an image file
 */
export async function generateThumbnail(
  file: File,
  maxSize: number = 400
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)

      // Calculate new dimensions
      let width = img.naturalWidth
      let height = img.naturalHeight

      if (width > height) {
        if (width > maxSize) {
          height = Math.round((height * maxSize) / width)
          width = maxSize
        }
      } else {
        if (height > maxSize) {
          width = Math.round((width * maxSize) / height)
          height = maxSize
        }
      }

      // Create canvas and draw
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Failed to get canvas context'))
        return
      }

      ctx.drawImage(img, 0, 0, width, height)

      // Convert to blob
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob)
          } else {
            reject(new Error('Failed to create thumbnail blob'))
          }
        },
        'image/jpeg',
        0.85
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load image for thumbnail'))
    }

    img.src = url
  })
}
