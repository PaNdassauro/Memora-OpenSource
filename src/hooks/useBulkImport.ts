import { useCallback, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { uploadToB2 } from '@/lib/storage'
import { parseZip, parseFolder } from '@/lib/zip'
import { computeFileHash } from '@/lib/hash'
import { extractExifData, getImageDimensions, generateThumbnail } from '@/lib/exif'
import { extractVideoMetadata, generateVideoThumbnail } from '@/lib/video'
import { tiffToJpeg, isTiff } from '@/lib/tiff'
import { heicToJpeg, isHeic } from '@/lib/heic'
import { triggerAIAnalysis } from '@/hooks/useAIAnalysis'
import { triggerFaceDetection } from '@/hooks/useFaces'
import { geocodeCity, reverseGeocodeCoords } from '@/lib/geocode'
import { useBulkImportStore } from '@/stores/bulkImportStore'
import { requireUserId } from '@/stores/authStore'
import type { InsertTables } from '@/types/database.types'
import type { ZipEntry } from '@/lib/zip'
import type { FileStep } from '@/stores/bulkImportStore'

type ProgressFn = (percent: number, step: FileStep) => void

// Per-file timeout. HEIC/TIFF decoders (heic2any libheif worker) can hang
// indefinitely when state corrupts under parallel load. Without this cap a
// single bad file holds a worker slot forever and the import freezes.
const FILE_TIMEOUT_MS = 90_000
const METADATA_TIMEOUT_MS = 12_000

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Tempo limite excedido (${Math.round(ms / 1000)}s) ao processar ${label}`))
    }, ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      }
    )
  })
}

async function getOrCreateAlbum(
  userId: string,
  albumName: string,
  parentAlbumId: string | null,
  albumCache: Map<string, string>
): Promise<string> {
  const cacheKey = parentAlbumId ? `${parentAlbumId}::${albumName}` : albumName
  if (albumCache.has(cacheKey)) {
    return albumCache.get(cacheKey)!
  }

  let query = supabase
    .from('albums')
    .select('id')
    .eq('name', albumName)
    .eq('user_id', userId)

  if (parentAlbumId) {
    query = query.eq('parent_album_id', parentAlbumId)
  } else {
    query = query.is('parent_album_id', null)
  }

  const { data: existing } = await query.maybeSingle()

  if (existing) {
    albumCache.set(cacheKey, existing.id)
    return existing.id
  }

  const { data: created, error } = await supabase
    .from('albums')
    .insert({
      name: albumName,
      user_id: userId,
      parent_album_id: parentAlbumId,
    } as InsertTables<'albums'>)
    .select('id')
    .single()

  if (error) throw error
  albumCache.set(cacheKey, created.id)
  return created.id
}

async function processEntry(
  userId: string,
  entry: ZipEntry,
  existingHashes: Set<string>,
  albumCache: Map<string, string>,
  editableAlbums: Map<string, import('@/lib/zip').AlbumPreview>,
  onProgress: ProgressFn
): Promise<'success' | 'duplicate'> {
  const { aiEnabled } = useBulkImportStore.getState()
  // Resolve editable metadata (user may have renamed album/city/country)
  const albumMeta = editableAlbums.get(entry.originalAlbumKey)
  const resolvedParentName = albumMeta?.parentAlbumName ?? 'Sem álbum'
  const resolvedSubName = albumMeta?.subAlbumName ?? ''
  const resolvedCity = albumMeta?.city ?? ''
  const resolvedCountry = albumMeta?.country ?? ''

  onProgress(0, 'reading')
  const rawBlob = await entry.getBlob()
  onProgress(10, 'hashing')
  const originalFile = new File([rawBlob], entry.filename, { type: entry.mimeType })
  const isVideo = entry.mimeType.startsWith('video/')
  const isTiffFile = isTiff(entry.mimeType, entry.filename)
  const isHeicFile = isHeic(entry.mimeType, entry.filename)

  // Hash-based dedup on the original bytes
  const fileHash = await computeFileHash(originalFile)
  if (existingHashes.has(fileHash)) {
    return 'duplicate'
  }

  // For TIF: decode to JPEG once, reuse for storage + thumbnail
  let uploadFile: File = originalFile
  let uploadMime: string = entry.mimeType
  let uploadExt: string = entry.filename.split('.').pop()?.toLowerCase() ?? 'jpg'
  let dimensions = { width: 0, height: 0 }

  onProgress(15, 'decoding')
  if (isTiffFile) {
    try {
      const { blob: jpegBlob, width, height } = await tiffToJpeg(rawBlob)
      const jpegName = entry.filename.replace(/\.tiff?$/i, '.jpg')
      uploadFile = new File([jpegBlob], jpegName, { type: 'image/jpeg' })
      uploadMime = 'image/jpeg'
      uploadExt = 'jpg'
      dimensions = { width, height }
    } catch { /* keep original if decode fails */ }
  } else if (isHeicFile) {
    try {
      const jpegBlob = await heicToJpeg(rawBlob)
      const jpegName = entry.filename.replace(/\.(heic|heif)$/i, '.jpg')
      uploadFile = new File([jpegBlob], jpegName, { type: 'image/jpeg' })
      uploadMime = 'image/jpeg'
      uploadExt = 'jpg'
    } catch (err) {
      console.error('HEIC conversion failed:', err)
    }
  }

  // Extract metadata
  onProgress(30, 'metadata')
  let exifData: Record<string, unknown> = {}
  let duration: number | undefined

  if (isVideo) {
    try {
      const meta = await withTimeout(
        extractVideoMetadata(originalFile),
        METADATA_TIMEOUT_MS,
        `metadados de vídeo: ${entry.filename}`
      )
      dimensions = { width: meta.width, height: meta.height }
      duration = meta.duration
    } catch { /* ignore */ }
  } else {
    try {
      exifData = await withTimeout(
        extractExifData(originalFile), // EXIF from original TIFF bytes
        METADATA_TIMEOUT_MS,
        `EXIF: ${entry.filename}`
      )
    } catch {
      exifData = {}
    }
    if (!isTiffFile) {
      try { dimensions = await getImageDimensions(uploadFile) } catch { /* ignore */ }
    }
  }

  // Geocoding: fill in missing location data
  const exifRecord = exifData as Record<string, unknown>
  if (exifRecord.latitude != null && exifRecord.longitude != null) {
    // Has GPS but missing city/country → reverse geocode
    if (exifRecord.city == null && exifRecord.country == null) {
      try {
        const geo = await withTimeout(
          reverseGeocodeCoords(exifRecord.latitude as number, exifRecord.longitude as number),
          METADATA_TIMEOUT_MS,
          `reverse geocoding: ${entry.filename}`
        )
        if (geo) {
          if (geo.city) exifRecord.city = geo.city
          if (geo.country) exifRecord.country = geo.country
        }
      } catch { /* ignore */ }
    }
  } else {
    // No GPS but has city/country from folder → forward geocode
    const locationQuery = resolvedCity || resolvedCountry
    if (locationQuery) {
      try {
        const geo = await withTimeout(
          geocodeCity(resolvedCity, resolvedCountry),
          METADATA_TIMEOUT_MS,
          `geocoding: ${resolvedCity || resolvedCountry}`
        )
        if (geo) {
          exifRecord.latitude = geo.latitude
          exifRecord.longitude = geo.longitude
        }
      } catch { /* ignore */ }
    }
  }

  // Generate thumbnail
  onProgress(40, 'thumbnail')
  let thumbnailPath: string | undefined
  try {
    const thumbBlob = isVideo
      ? await generateVideoThumbnail(originalFile)
      : await generateThumbnail(uploadFile) // use JPEG version for canvas
    const thumbName = `thumb_${crypto.randomUUID()}.jpg`
    await uploadToB2(thumbName, thumbBlob, 'thumbnails', 'image/jpeg')
    thumbnailPath = thumbName
  } catch { /* ignore */ }

  onProgress(60, 'uploading')
  const filePath = `${crypto.randomUUID()}.${uploadExt}`
  await uploadToB2(filePath, uploadFile, 'assets', uploadMime)

  // DB insert — folder structure provides country/city fallback
  onProgress(90, 'saving')
  const assetData: InsertTables<'assets'> = {
    user_id: userId,
    file_path: filePath,
    thumbnail_path: thumbnailPath ?? null,
    original_filename: entry.filename,
    mime_type: entry.mimeType,
    file_size_bytes: uploadFile.size,
    width: dimensions.width || null,
    height: dimensions.height || null,
    duration_seconds: duration ?? null,
    file_hash: fileHash,
    country: resolvedCountry || null,
    city: resolvedCity || null,
    ...(exifData as Partial<InsertTables<'assets'>>),
  }

  const { data: asset, error: dbError } = await supabase
    .from('assets')
    .insert(assetData)
    .select('id')
    .single()
  if (dbError) throw dbError

  // Mark hash as seen so same-session duplicates are caught immediately
  existingHashes.add(fileHash)

  // Add to album (parent + optional sub-album)
  let albumId: string
  if (resolvedSubName) {
    const parentId = await getOrCreateAlbum(userId, resolvedParentName, null, albumCache)
    albumId = await getOrCreateAlbum(userId, resolvedSubName, parentId, albumCache)
  } else {
    albumId = await getOrCreateAlbum(userId, resolvedParentName, null, albumCache)
  }
  await supabase
    .from('album_assets')
    .upsert({ album_id: albumId, asset_id: asset.id }, { onConflict: 'album_id,asset_id' })

  // Set album cover if not set yet
  await supabase
    .from('albums')
    .update({ cover_asset_id: asset.id })
    .eq('id', albumId)
    .is('cover_asset_id', null)

  // AI analysis (fire-and-forget, cheapest model)
  if (aiEnabled && thumbnailPath) {
    triggerAIAnalysis(asset.id, thumbnailPath, 'gpt-4o-mini')
  }
  triggerFaceDetection(asset.id)

  return 'success'
}

export function useBulkImport() {
  const queryClient = useQueryClient()
  const store = useBulkImportStore()
  const pauseRef = useRef(false)

  const loadZip = useCallback(
    async (file: File) => {
      store.setStatus('parsing')
      try {
        const structure = await parseZip(file)
        store.setZipStructure(structure)
        store.setStatus('previewing')
      } catch (err) {
        store.setStatus('idle')
        throw err
      }
    },
    [store]
  )

  const loadFolder = useCallback(
    (files: FileList) => {
      store.setStatus('parsing')
      try {
        const structure = parseFolder(files)
        store.setZipStructure(structure)
        store.setStatus('previewing')
      } catch (err) {
        store.setStatus('idle')
        throw err
      }
    },
    [store]
  )

  const startImport = useCallback(async () => {
    const userId = requireUserId()
    const { zipStructure, concurrency, editableAlbums, excludedAlbumKeys } = useBulkImportStore.getState()
    if (!zipStructure || zipStructure.entries.length === 0) return

    pauseRef.current = false
    store.setStatus('importing')

    // Pre-fetch all known hashes for resume support (skip already imported files)
    const PAGE_SIZE = 1000
    const existingHashes = new Set<string>()
    let hashFrom = 0
    while (true) {
      const { data: hashRows } = await supabase
        .from('assets')
        .select('file_hash')
        .not('file_hash', 'is', null)
        .range(hashFrom, hashFrom + PAGE_SIZE - 1)

      if (!hashRows || hashRows.length === 0) break
      for (const r of hashRows) {
        if (r.file_hash) existingHashes.add(r.file_hash as string)
      }
      if (hashRows.length < PAGE_SIZE) break
      hashFrom += PAGE_SIZE
    }

    const albumCache = new Map<string, string>()
    const entries = excludedAlbumKeys.size > 0
      ? zipStructure.entries.filter(e => !excludedAlbumKeys.has(e.originalAlbumKey))
      : zipStructure.entries

    // Update total to reflect excluded folders
    useBulkImportStore.setState({ totalCount: entries.length })
    useBulkImportStore.getState().resetActiveFiles(concurrency)
    let index = 0

    const worker = async (slot: number) => {
      while (index < entries.length) {
        // Pause support: busy-wait with 100ms intervals
        while (pauseRef.current) {
          await new Promise((r) => setTimeout(r, 100))
        }

        const entry = entries[index++]
        if (!entry) break

        const state = useBulkImportStore.getState()
        state.setActiveFile(slot, { filename: entry.filename, step: 'reading', percent: 0 })

        const onProgress: ProgressFn = (percent, step) => {
          useBulkImportStore.getState().updateFileProgress(slot, percent, step)
        }

        try {
          // Race against a per-file timeout: if a decoder hangs we abandon
          // the file so the worker slot is freed and the import keeps going.
          const result = await withTimeout(
            processEntry(userId, entry, existingHashes, albumCache, editableAlbums, onProgress),
            FILE_TIMEOUT_MS,
            entry.filename
          )
          useBulkImportStore.getState().incrementProcessed(result)
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Erro desconhecido'
          console.warn(`[bulkImport] Pulando ${entry.filename}: ${msg}`)
          const errState = useBulkImportStore.getState()
          errState.addError({ filename: entry.filename, message: msg })
          errState.incrementProcessed('error')
        } finally {
          useBulkImportStore.getState().setActiveFile(slot, null)
        }
      }
    }

    await Promise.all(Array.from({ length: concurrency }, (_, i) => worker(i)))

    queryClient.invalidateQueries({ queryKey: ['assets'] })
    queryClient.invalidateQueries({ queryKey: ['albums'] })
    store.setStatus('complete')
  }, [store, queryClient])

  const pause = useCallback(() => {
    pauseRef.current = true
    store.setStatus('paused')
  }, [store])

  const resume = useCallback(() => {
    pauseRef.current = false
    store.setStatus('importing')
  }, [store])

  return { loadZip, loadFolder, startImport, pause, resume }
}
