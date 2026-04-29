import { BlobReader, BlobWriter, ZipReader, configure } from '@zip.js/zip.js'

// Disable zip.js's Web Worker pool. The worker pool races under high
// concurrency (the dynamic import() of the codec worker module sporadically
// fails, leaving an undefined worker that throws "Cannot set properties of
// undefined (setting 'outputSize')" and never resolves the getData promise —
// freezing the entire bulk import). JPEGs inside a ZIP are nearly always
// stored uncompressed, so main-thread decoding is essentially free.
configure({ useWebWorkers: false })

const IMAGE_EXTENSIONS = new Set([
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'tif', 'tiff', 'heic', 'heif', 'bmp',
])
const VIDEO_EXTENSIONS = new Set([
  'mp4', 'mov', 'avi', 'mkv', 'm4v', '3gp', 'wmv', 'webm',
])

const MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff', heic: 'image/heic',
  heif: 'image/heif', bmp: 'image/bmp', mp4: 'video/mp4', mov: 'video/quicktime',
  avi: 'video/x-msvideo', mkv: 'video/x-matroska', m4v: 'video/mp4',
  '3gp': 'video/3gpp', wmv: 'video/x-ms-wmv', webm: 'video/webm',
}

export interface ZipEntry {
  filename: string
  originalAlbumKey: string // stable key: folderParts joined by '/'
  folderParts: string[]    // all folder segments (excludes filename)
  mimeType: string
  getBlob: () => Promise<Blob>
}

export interface SkippedFile {
  path: string
  reason: 'system' | 'extension'
}

export interface AlbumPreview {
  key: string              // original album key (immutable)
  albumName: string        // editable — display name (parent or sub)
  parentAlbumName: string  // parent album name (empty if root)
  subAlbumName: string     // sub-album name (empty if no sub)
  city: string             // editable
  country: string          // editable
  fileCount: number
}

export interface ZipStructure {
  entries: ZipEntry[]
  skippedFiles: SkippedFile[]
  skippedCount: number
  albumPreviews: AlbumPreview[]
  totalFiles: number
  maxDepth: number          // deepest folder nesting found
  folderLevels: string[][]  // unique values at each level index
}

function isSystemFile(parts: string[]): boolean {
  return parts.some(
    (p) => p.startsWith('__MACOSX') || p.startsWith('.') || p === 'Thumbs.db' || p === 'desktop.ini'
  )
}

export function parseFolder(files: FileList): ZipStructure {
  const entries: ZipEntry[] = []
  const skippedFiles: SkippedFile[] = []
  const levelSets: Set<string>[] = []
  let maxDepth = 0

  for (const file of Array.from(files)) {
    const relativePath = file.webkitRelativePath || file.name
    const parts = relativePath.replace(/\\/g, '/').split('/')

    if (isSystemFile(parts)) {
      skippedFiles.push({ path: relativePath, reason: 'system' })
      continue
    }

    const filename = parts[parts.length - 1]
    const ext = filename.split('.').pop()?.toLowerCase() ?? ''

    if (!IMAGE_EXTENSIONS.has(ext) && !VIDEO_EXTENSIONS.has(ext)) {
      skippedFiles.push({ path: relativePath, reason: 'extension' })
      continue
    }

    // webkitRelativePath includes the root folder name — skip it
    const folderParts = parts.slice(1, -1)
    const key = folderParts.join('/') || '__root__'

    if (folderParts.length > maxDepth) maxDepth = folderParts.length
    for (let i = 0; i < folderParts.length; i++) {
      if (!levelSets[i]) levelSets[i] = new Set()
      levelSets[i].add(folderParts[i])
    }

    const mimeType = file.type || MIME_MAP[ext] || 'application/octet-stream'
    const capturedFile = file

    entries.push({
      filename,
      originalAlbumKey: key,
      folderParts,
      mimeType,
      getBlob: () => Promise.resolve(capturedFile),
    })
  }

  const folderLevels = levelSets.map((s) => Array.from(s).sort())
  console.log(`[folder] ${entries.length} files, ${skippedFiles.length} skipped, maxDepth=${maxDepth}`)

  return {
    entries,
    skippedFiles,
    skippedCount: skippedFiles.length,
    albumPreviews: [],
    totalFiles: entries.length,
    maxDepth,
    folderLevels,
  }
}

export async function parseZip(file: File): Promise<ZipStructure> {
  const zipReader = new ZipReader(new BlobReader(file))
  const rawEntries = await zipReader.getEntries()

  const entries: ZipEntry[] = []
  const skippedFiles: SkippedFile[] = []
  const levelSets: Set<string>[] = []
  let maxDepth = 0

  for (const entry of rawEntries) {
    if (entry.directory) continue

    const relativePath = entry.filename
    const parts = relativePath.replace(/\\/g, '/').split('/')

    if (isSystemFile(parts)) {
      skippedFiles.push({ path: relativePath, reason: 'system' })
      continue
    }

    const filename = parts[parts.length - 1]
    const ext = filename.split('.').pop()?.toLowerCase() ?? ''

    if (!IMAGE_EXTENSIONS.has(ext) && !VIDEO_EXTENSIONS.has(ext)) {
      skippedFiles.push({ path: relativePath, reason: 'extension' })
      continue
    }

    const folderParts = parts.slice(0, -1)
    const key = folderParts.join('/') || '__root__'

    // Track unique values per level
    if (folderParts.length > maxDepth) maxDepth = folderParts.length
    for (let i = 0; i < folderParts.length; i++) {
      if (!levelSets[i]) levelSets[i] = new Set()
      levelSets[i].add(folderParts[i])
    }

    const capturedEntry = entry
    const mimeType = MIME_MAP[ext] ?? 'application/octet-stream'

    entries.push({
      filename,
      originalAlbumKey: key,
      folderParts,
      mimeType,
      getBlob: () => capturedEntry.getData(new BlobWriter(mimeType)),
    })
  }

  await zipReader.close()

  const folderLevels = levelSets.map((s) => Array.from(s).sort())

  // Album previews are computed by the store after the user configures mapping.
  // Provide an empty default here — the store will populate them.
  console.log(`[zip] ${entries.length} files, ${skippedFiles.length} skipped, maxDepth=${maxDepth}`)

  return {
    entries,
    skippedFiles,
    skippedCount: skippedFiles.length,
    albumPreviews: [],
    totalFiles: entries.length,
    maxDepth,
    folderLevels,
  }
}
