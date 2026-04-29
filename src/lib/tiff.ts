import UTIF from 'utif'

/**
 * Converts a TIFF file/blob to a JPEG Blob using UTIF decoder.
 * Chrome/Firefox don't support TIFF natively in <img> or canvas.
 * Returns the JPEG blob and the decoded dimensions.
 */
export async function tiffToJpeg(
  source: File | Blob,
  quality = 0.92
): Promise<{ blob: Blob; width: number; height: number }> {
  const arrayBuffer = await source.arrayBuffer()
  const ifds = UTIF.decode(arrayBuffer)

  if (!ifds || ifds.length === 0) {
    throw new Error('No IFDs found in TIFF')
  }

  UTIF.decodeImage(arrayBuffer, ifds[0])
  const rgba = UTIF.toRGBA8(ifds[0])
  const { width, height } = ifds[0]

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas context unavailable')

  const imageData = new ImageData(new Uint8ClampedArray(rgba), width, height)
  ctx.putImageData(imageData, 0, 0)

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve({ blob, width, height })
        else reject(new Error('Canvas toBlob failed'))
      },
      'image/jpeg',
      quality
    )
  })
}

export function isTiff(mimeType: string, filename?: string): boolean {
  if (mimeType === 'image/tiff') return true
  const ext = filename?.split('.').pop()?.toLowerCase()
  return ext === 'tif' || ext === 'tiff'
}
