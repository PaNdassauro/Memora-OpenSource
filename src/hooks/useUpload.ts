import { useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { uploadToB2 } from '@/lib/storage'
import { extractExifData, getImageDimensions, generateThumbnail } from '@/lib/exif'
import { extractVideoMetadata, generateVideoThumbnail } from '@/lib/video'
import { computeFileHash } from '@/lib/hash'
import { tiffToJpeg, isTiff } from '@/lib/tiff'
import { heicToJpeg, isHeic } from '@/lib/heic'
import { triggerAIAnalysis } from '@/hooks/useAIAnalysis'
import { triggerFaceDetection } from '@/hooks/useFaces'
import { reverseGeocodeCoords } from '@/lib/geocode'
import { requireUserId } from '@/stores/authStore'
import type { InsertTables } from '@/types/database.types'

export interface UploadFile {
  id: string
  file: File
  progress: number
  status: 'pending' | 'uploading' | 'processing' | 'complete' | 'error' | 'duplicate'
  error?: string
  assetId?: string
  duplicateOf?: string // Original filename if duplicate
}

interface UploadOptions {
  aiModel?: 'gpt-4o' | 'gpt-4o-mini'
}

export function useUpload(options?: UploadOptions) {
  const [files, setFiles] = useState<UploadFile[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const queryClient = useQueryClient()
  const aiModel = options?.aiModel

  const updateFile = useCallback((id: string, updates: Partial<UploadFile>) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...updates } : f))
    )
  }, [])

  const addFiles = useCallback((newFiles: File[]) => {
    const imageExtensions = /\.(jpe?g|png|gif|webp|tiff?|heic|heif|bmp|avif)$/i
    const videoExtensions = /\.(mp4|mov|avi|mkv|m4v|3gp|wmv|webm)$/i

    const uploadFiles: UploadFile[] = newFiles
      .filter((file) =>
        file.type.startsWith('image/') ||
        file.type.startsWith('video/') ||
        imageExtensions.test(file.name) ||
        videoExtensions.test(file.name)
      )
      .map((file) => ({
        id: crypto.randomUUID(),
        file,
        progress: 0,
        status: 'pending' as const,
      }))

    setFiles((prev) => [...prev, ...uploadFiles])
    return uploadFiles
  }, [])

  const uploadFile = useCallback(
    async (uploadFile: UploadFile): Promise<string | null> => {
      const { id, file: originalFile } = uploadFile
      const isVideo = originalFile.type.startsWith('video/')
      const isTiffFile = isTiff(originalFile.type, originalFile.name)
      const isHeicFile = isHeic(originalFile.type, originalFile.name)

      // For TIFF/HEIC: decode to JPEG before processing (browsers can't render natively)
      let file = originalFile
      if (isTiffFile) {
        try {
          const { blob } = await tiffToJpeg(originalFile)
          file = new File([blob], originalFile.name.replace(/\.tiff?$/i, '.jpg'), { type: 'image/jpeg' })
        } catch { /* keep original if decode fails */ }
      } else if (isHeicFile) {
        try {
          const jpegBlob = await heicToJpeg(originalFile)
          file = new File([jpegBlob], originalFile.name.replace(/\.(heic|heif)$/i, '.jpg'), { type: 'image/jpeg' })
        } catch { /* keep original if decode fails */ }
      }

      try {
        updateFile(id, { status: 'uploading', progress: 10 })

        // Generate unique file path
        const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg'
        const fileName = `${crypto.randomUUID()}.${fileExt}`
        const filePath = fileName

        // Compute file hash for duplicate detection
        updateFile(id, { progress: 20 })
        let fileHash: string | undefined
        try {
          fileHash = await computeFileHash(file)

          // Check for duplicates
          const { data: duplicates } = await supabase
            .from('assets')
            .select('id, original_filename')
            .eq('file_hash', fileHash)
            .eq('is_trashed', false)
            .limit(1)

          if (duplicates && duplicates.length > 0) {
            updateFile(id, {
              status: 'duplicate',
              error: `Arquivo duplicado de "${duplicates[0].original_filename}"`,
              duplicateOf: duplicates[0].original_filename,
            })
            toast.warning(`"${file.name}" já existe na biblioteca`)
            return null
          }
        } catch {
          // Continue without hash if computation fails
        }

        // Extract metadata (EXIF for images, video metadata for videos)
        updateFile(id, { progress: 30 })
        let exifData = {}
        let dimensions = { width: 0, height: 0 }
        let duration: number | undefined

        if (isVideo) {
          try {
            const videoMeta = await extractVideoMetadata(file)
            dimensions = { width: videoMeta.width, height: videoMeta.height }
            duration = videoMeta.duration
          } catch {
            // Ignore video metadata errors
          }
        } else {
          exifData = await extractExifData(originalFile) // EXIF from original bytes
          try {
            dimensions = await getImageDimensions(file)
          } catch {
            // Ignore dimension extraction errors
          }

          // Reverse geocode if GPS exists but city/country missing
          const exifRecord = exifData as Record<string, unknown>
          if (exifRecord.latitude != null && exifRecord.longitude != null
            && exifRecord.city == null && exifRecord.country == null) {
            try {
              const geo = await reverseGeocodeCoords(
                exifRecord.latitude as number,
                exifRecord.longitude as number
              )
              if (geo) {
                if (geo.city) exifRecord.city = geo.city
                if (geo.country) exifRecord.country = geo.country
              }
            } catch { /* ignore */ }
            exifData = exifRecord
          }
        }

        // Generate thumbnail
        updateFile(id, { progress: 40, status: 'processing' })
        let thumbnailPath: string | undefined

        try {
          const thumbnailBlob = isVideo
            ? await generateVideoThumbnail(file)
            : await generateThumbnail(file)

          const thumbFileName = `thumb_${fileName.replace(/\.[^.]+$/, '.jpg')}`

          await uploadToB2(thumbFileName, thumbnailBlob, 'thumbnails', 'image/jpeg')
          thumbnailPath = thumbFileName
        } catch {
          // Ignore thumbnail errors, will use placeholder
        }

        // Upload original file
        updateFile(id, { progress: 60 })
        await uploadToB2(filePath, file, 'assets', file.type)

        updateFile(id, { progress: 80 })

        // Create asset record in database
        const assetData: InsertTables<'assets'> = {
          user_id: requireUserId(),
          file_path: filePath,
          thumbnail_path: thumbnailPath,
          original_filename: originalFile.name, // preserve original .tif name
          mime_type: file.type,
          file_size_bytes: file.size,
          width: dimensions.width || null,
          height: dimensions.height || null,
          duration_seconds: duration || null,
          file_hash: fileHash || null,
          ...exifData,
        }

        const { data: asset, error: dbError } = await supabase
          .from('assets')
          .insert(assetData)
          .select('id')
          .single()

        if (dbError) {
          throw new Error(`Falha ao salvar: ${dbError.message}`)
        }

        // Trigger AI analysis in background (fire-and-forget)
        if (thumbnailPath) {
          triggerAIAnalysis(asset.id, thumbnailPath, aiModel)
        }
        triggerFaceDetection(asset.id)

        updateFile(id, { status: 'complete', progress: 100, assetId: asset.id })
        return asset.id
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Erro desconhecido'
        updateFile(id, { status: 'error', error: message })
        return null
      }
    },
    [updateFile]
  )

  const startUpload = useCallback(async (): Promise<string[]> => {
    const pendingFiles = files.filter((f) => f.status === 'pending')
    if (pendingFiles.length === 0) return []

    setIsUploading(true)
    const uploadedAssetIds: string[] = []

    // Upload files in parallel (max 3 at a time)
    const chunks: UploadFile[][] = []
    for (let i = 0; i < pendingFiles.length; i += 3) {
      chunks.push(pendingFiles.slice(i, i + 3))
    }

    for (const chunk of chunks) {
      const results = await Promise.all(chunk.map(uploadFile))
      uploadedAssetIds.push(...results.filter((id): id is string => id !== null))
    }

    setIsUploading(false)

    // Refresh assets list
    queryClient.invalidateQueries({ queryKey: ['assets'] })

    return uploadedAssetIds
  }, [files, uploadFile, queryClient])

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }, [])

  const clearCompleted = useCallback(() => {
    setFiles((prev) => prev.filter((f) => f.status !== 'complete' && f.status !== 'duplicate'))
  }, [])

  const clearAll = useCallback(() => {
    setFiles([])
  }, [])

  const getUploadedAssetIds = useCallback(() => {
    return files
      .filter((f) => f.status === 'complete' && f.assetId)
      .map((f) => f.assetId as string)
  }, [files])

  return {
    files,
    isUploading,
    addFiles,
    startUpload,
    removeFile,
    clearCompleted,
    clearAll,
    getUploadedAssetIds,
  }
}
