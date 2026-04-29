import heic2any from 'heic2any'

/**
 * Detect HEIC/HEIF files by MIME type or extension.
 * Browsers often report empty or application/octet-stream for HEIC.
 */
export function isHeic(mimeType: string, filename?: string): boolean {
  if (mimeType === 'image/heic' || mimeType === 'image/heif') return true
  const ext = filename?.split('.').pop()?.toLowerCase()
  return ext === 'heic' || ext === 'heif'
}

/**
 * Convert a HEIC/HEIF file to JPEG.
 * Returns a JPEG Blob.
 */
export async function heicToJpeg(source: File | Blob): Promise<Blob> {
  const result = await heic2any({
    blob: source,
    toType: 'image/jpeg',
    quality: 0.92,
  })

  // heic2any can return a single Blob or an array
  return Array.isArray(result) ? result[0] : result
}
