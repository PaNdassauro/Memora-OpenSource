export interface VideoMetadata {
  width: number
  height: number
  duration: number
}

const VIDEO_METADATA_TIMEOUT_MS = 10_000

/**
 * Extract metadata from a video file using HTML5 Video API
 */
export async function extractVideoMetadata(file: File): Promise<VideoMetadata> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true
    const objectUrl = URL.createObjectURL(file)
    let settled = false

    const cleanup = () => {
      video.onloadedmetadata = null
      video.onloadeddata = null
      video.onerror = null
      clearTimeout(timeoutId)
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(objectUrl)
      video.remove()
    }

    const settleSuccess = () => {
      if (settled) return
      settled = true
      const metadata = {
        width: video.videoWidth,
        height: video.videoHeight,
        duration: video.duration,
      }
      cleanup()
      resolve(metadata)
    }

    const settleError = (message: string) => {
      if (settled) return
      settled = true
      cleanup()
      reject(new Error(message))
    }

    const timeoutId = window.setTimeout(() => {
      settleError('Timed out while loading video metadata')
    }, VIDEO_METADATA_TIMEOUT_MS)

    video.onloadedmetadata = settleSuccess
    // Fallback for browsers/codecs that skip loadedmetadata but emit loadeddata.
    video.onloadeddata = settleSuccess
    video.onerror = () => {
      settleError('Failed to load video metadata')
    }

    video.src = objectUrl
  })
}

/**
 * Generate a thumbnail from a video file
 * Captures a frame at 1 second or 10% of duration (whichever is smaller)
 */
export async function generateVideoThumbnail(
  file: File,
  maxSize: number = 400
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true

    const cleanup = () => {
      URL.revokeObjectURL(video.src)
      video.remove()
    }

    video.onloadedmetadata = () => {
      // Seek to 1 second or 10% of duration
      video.currentTime = Math.min(1, video.duration * 0.1)
    }

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas')

        // Calculate dimensions maintaining aspect ratio
        const aspectRatio = video.videoWidth / video.videoHeight
        let width = video.videoWidth
        let height = video.videoHeight

        if (width > height) {
          if (width > maxSize) {
            width = maxSize
            height = Math.round(width / aspectRatio)
          }
        } else {
          if (height > maxSize) {
            height = maxSize
            width = Math.round(height * aspectRatio)
          }
        }

        canvas.width = width
        canvas.height = height

        const ctx = canvas.getContext('2d')
        if (!ctx) {
          cleanup()
          reject(new Error('Failed to get canvas context'))
          return
        }

        ctx.drawImage(video, 0, 0, width, height)
        cleanup()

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
      } catch (error) {
        cleanup()
        reject(error)
      }
    }

    video.onerror = () => {
      cleanup()
      reject(new Error('Failed to load video for thumbnail'))
    }

    video.src = URL.createObjectURL(file)
  })
}

/**
 * Format duration in seconds to MM:SS or HH:MM:SS format
 */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || isNaN(seconds)) return '0:00'

  const hours = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)

  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

/**
 * Check if a MIME type is a video
 */
export function isVideoMimeType(mimeType: string): boolean {
  return mimeType.startsWith('video/')
}
