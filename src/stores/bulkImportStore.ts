import { create } from 'zustand'
import type { ZipStructure, ZipEntry, AlbumPreview } from '@/lib/zip'

export type ImportStatus = 'idle' | 'parsing' | 'previewing' | 'importing' | 'paused' | 'complete'

export interface PathMapping {
  countryLevel: number | null
  cityLevel: number | null
  albumLevel: number | null
}

export interface BulkImportError {
  filename: string
  message: string
}

export type FileStep =
  | 'reading'
  | 'hashing'
  | 'decoding'
  | 'metadata'
  | 'thumbnail'
  | 'uploading'
  | 'saving'

export interface ActiveFile {
  filename: string
  step: FileStep
  percent: number
}

function defaultMapping(maxDepth: number): PathMapping {
  if (maxDepth === 0) return { countryLevel: null, cityLevel: null, albumLevel: null }
  if (maxDepth === 1) return { countryLevel: null, cityLevel: null, albumLevel: 0 }
  if (maxDepth === 2) return { countryLevel: null, cityLevel: 0, albumLevel: 1 }
  return { countryLevel: 0, cityLevel: 1, albumLevel: 2 }
}

function deriveMetadata(
  folderParts: string[],
  mapping: PathMapping
): { country: string; city: string; parentAlbumName: string; subAlbumName: string } {
  const get = (level: number | null) =>
    level !== null && level < folderParts.length ? folderParts[level] : ''
  const country = get(mapping.countryLevel)
  const city = get(mapping.cityLevel)

  let parentAlbumName = 'Sem álbum'
  let subAlbumName = ''

  if (mapping.albumLevel !== null && mapping.albumLevel < folderParts.length) {
    parentAlbumName = folderParts[mapping.albumLevel]
    const rest = folderParts.slice(mapping.albumLevel + 1)
    if (rest.length > 0) {
      subAlbumName = rest.join(' - ')
    }
  }

  return { country, city, parentAlbumName, subAlbumName }
}

function computeAlbumPreviews(
  entries: ZipEntry[],
  mapping: PathMapping
): Map<string, AlbumPreview> {
  const map = new Map<string, AlbumPreview>()
  for (const entry of entries) {
    const key = entry.originalAlbumKey
    if (!map.has(key)) {
      const { country, city, parentAlbumName, subAlbumName } = deriveMetadata(entry.folderParts, mapping)
      const albumName = subAlbumName ? `${parentAlbumName} > ${subAlbumName}` : parentAlbumName
      map.set(key, { key, albumName, parentAlbumName, subAlbumName, city, country, fileCount: 0 })
    }
    map.get(key)!.fileCount++
  }
  return map
}

interface BulkImportState {
  status: ImportStatus
  zipStructure: ZipStructure | null
  editableAlbums: Map<string, AlbumPreview>
  pathMapping: PathMapping
  excludedAlbumKeys: Set<string>
  maxDepth: number
  folderLevels: string[][]
  totalCount: number
  processedCount: number
  successCount: number
  duplicateCount: number
  errorCount: number
  aiEnabled: boolean
  concurrency: number
  startedAt: number | null
  errors: BulkImportError[]
  activeFiles: (ActiveFile | null)[]

  setStatus: (status: ImportStatus) => void
  setZipStructure: (structure: ZipStructure) => void
  setPathMapping: (mapping: PathMapping) => void
  updateAlbum: (key: string, patch: Partial<Pick<AlbumPreview, 'albumName' | 'parentAlbumName' | 'subAlbumName' | 'city' | 'country'>>) => void
  toggleAlbumExclusion: (key: string) => void
  incrementProcessed: (result: 'success' | 'duplicate' | 'error') => void
  addError: (error: BulkImportError) => void
  setAiEnabled: (enabled: boolean) => void
  setConcurrency: (concurrency: number) => void
  setActiveFile: (slot: number, file: ActiveFile | null) => void
  updateFileProgress: (slot: number, percent: number, step: FileStep) => void
  resetActiveFiles: (slots: number) => void
  reset: () => void
}

const MAX_ERRORS = 50

const initialState = {
  status: 'idle' as ImportStatus,
  zipStructure: null as ZipStructure | null,
  editableAlbums: new Map<string, AlbumPreview>(),
  excludedAlbumKeys: new Set<string>(),
  pathMapping: { countryLevel: null, cityLevel: null, albumLevel: null } as PathMapping,
  maxDepth: 0,
  folderLevels: [] as string[][],
  totalCount: 0,
  processedCount: 0,
  successCount: 0,
  duplicateCount: 0,
  errorCount: 0,
  aiEnabled: false,
  concurrency: 3,
  startedAt: null as number | null,
  errors: [] as BulkImportError[],
  activeFiles: [] as (ActiveFile | null)[],
}

export const useBulkImportStore = create<BulkImportState>((set) => ({
  ...initialState,

  setStatus: (status) =>
    set((s) => ({
      status,
      startedAt: status === 'importing' && s.startedAt === null ? Date.now() : s.startedAt,
    })),

  setZipStructure: (zipStructure) => {
    const mapping = defaultMapping(zipStructure.maxDepth)
    const editableAlbums = computeAlbumPreviews(zipStructure.entries, mapping)
    set({
      zipStructure,
      pathMapping: mapping,
      maxDepth: zipStructure.maxDepth,
      folderLevels: zipStructure.folderLevels,
      editableAlbums,
      totalCount: zipStructure.totalFiles,
    })
  },

  setPathMapping: (pathMapping) =>
    set((s) => {
      if (!s.zipStructure) return { pathMapping }
      const editableAlbums = computeAlbumPreviews(s.zipStructure.entries, pathMapping)
      return { pathMapping, editableAlbums }
    }),

  updateAlbum: (key, patch) =>
    set((s) => {
      const next = new Map(s.editableAlbums)
      const existing = next.get(key)
      if (existing) next.set(key, { ...existing, ...patch })
      return { editableAlbums: next }
    }),

  toggleAlbumExclusion: (key) =>
    set((s) => {
      const next = new Set(s.excludedAlbumKeys)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return { excludedAlbumKeys: next }
    }),

  incrementProcessed: (result) =>
    set((s) => ({
      processedCount: s.processedCount + 1,
      successCount: result === 'success' ? s.successCount + 1 : s.successCount,
      duplicateCount: result === 'duplicate' ? s.duplicateCount + 1 : s.duplicateCount,
      errorCount: result === 'error' ? s.errorCount + 1 : s.errorCount,
    })),

  addError: (error) =>
    set((s) => ({
      errors: s.errors.length < MAX_ERRORS ? [...s.errors, error] : s.errors,
    })),

  setAiEnabled: (aiEnabled) => set({ aiEnabled }),
  setConcurrency: (concurrency) => set({ concurrency }),

  setActiveFile: (slot, file) =>
    set((s) => {
      const next = s.activeFiles.slice()
      next[slot] = file
      return { activeFiles: next }
    }),

  updateFileProgress: (slot, percent, step) =>
    set((s) => {
      const current = s.activeFiles[slot]
      if (!current) return {}
      const next = s.activeFiles.slice()
      next[slot] = { ...current, percent, step }
      return { activeFiles: next }
    }),

  resetActiveFiles: (slots) =>
    set({ activeFiles: new Array(slots).fill(null) }),

  reset: () => set(initialState),
}))
