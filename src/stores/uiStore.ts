import { create } from 'zustand'

interface UIState {
  // Asset selection state
  selectedAssetIds: Set<string>
  lastSelectedAssetId: string | null

  // Album selection state
  selectedAlbumIds: Set<string>
  lastSelectedAlbumId: string | null

  // Viewer state
  viewerAssetId: string | null
  isViewerOpen: boolean

  // Sidebar state
  isSidebarOpen: boolean
  isMobileSidebarOpen: boolean

  // Upload state
  isUploadModalOpen: boolean

  // Search/filter state
  searchQuery: string
  filters: {
    fileType: 'all' | 'image' | 'video'
    dateFrom: string | undefined
    dateTo: string | undefined
    isFavorite: boolean
    tags: string[]
    location: { lat: number; lng: number; radius: number } | null
    country: string | null
  }

  // Actions
  setSearchQuery: (query: string) => void
  setFilters: (filters: Partial<UIState['filters']>) => void
  clearFilters: () => void
  hasActiveFilters: () => boolean
  selectAsset: (assetId: string, multiSelect?: boolean) => void
  selectAssets: (assetIds: string[]) => void
  deselectAsset: (assetId: string) => void
  clearSelection: () => void
  toggleAssetSelection: (assetId: string) => void
  addAssetToSelection: (assetId: string) => void
  selectRange: (assetId: string, allAssetIds: string[]) => void

  toggleAlbumSelection: (albumId: string) => void
  addAlbumToSelection: (albumId: string) => void
  selectAlbumRange: (albumId: string, allAlbumIds: string[]) => void
  clearAlbumSelection: () => void

  openViewer: (assetId: string) => void
  closeViewer: () => void

  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  setMobileSidebarOpen: (open: boolean) => void

  setUploadModalOpen: (open: boolean) => void
}

export const useUIStore = create<UIState>((set, get) => ({
  // Initial state
  selectedAssetIds: new Set(),
  lastSelectedAssetId: null,
  selectedAlbumIds: new Set(),
  lastSelectedAlbumId: null,
  viewerAssetId: null,
  isViewerOpen: false,
  isSidebarOpen: true,
  isMobileSidebarOpen: false,
  isUploadModalOpen: false,
  searchQuery: '',
  filters: {
    fileType: 'all',
    dateFrom: undefined,
    dateTo: undefined,
    isFavorite: false,
    tags: [],
    location: null,
    country: null,
  },

  // Search actions
  setSearchQuery: (query) => {
    set({ searchQuery: query })
  },

  setFilters: (newFilters) => {
    set((state) => ({
      filters: { ...state.filters, ...newFilters }
    }))
  },

  clearFilters: () => {
    set({
      filters: {
        fileType: 'all',
        dateFrom: undefined,
        dateTo: undefined,
        isFavorite: false,
        tags: [],
        location: null,
        country: null,
      }
    })
  },

  hasActiveFilters: () => {
    const { filters } = get()
    return (
      filters.fileType !== 'all' ||
      filters.isFavorite ||
      !!filters.dateFrom ||
      !!filters.dateTo ||
      filters.tags.length > 0 ||
      filters.location !== null ||
      filters.country !== null
    )
  },

  // Selection actions
  selectAsset: (assetId, multiSelect = false) => {
    set((state) => {
      if (multiSelect) {
        const newSet = new Set(state.selectedAssetIds)
        newSet.add(assetId)
        return { selectedAssetIds: newSet, lastSelectedAssetId: assetId }
      }
      return { selectedAssetIds: new Set([assetId]), lastSelectedAssetId: assetId }
    })
  },

  selectAssets: (assetIds) => {
    set({
      selectedAssetIds: new Set(assetIds),
      lastSelectedAssetId: assetIds[assetIds.length - 1] || null
    })
  },

  deselectAsset: (assetId) => {
    set((state) => {
      const newSet = new Set(state.selectedAssetIds)
      newSet.delete(assetId)
      return { selectedAssetIds: newSet }
    })
  },

  clearSelection: () => {
    set({ selectedAssetIds: new Set(), lastSelectedAssetId: null })
  },

  toggleAssetSelection: (assetId) => {
    set((state) => {
      const newSet = new Set(state.selectedAssetIds)
      if (newSet.has(assetId)) {
        newSet.delete(assetId)
      } else {
        newSet.add(assetId)
      }
      return { selectedAssetIds: newSet, lastSelectedAssetId: assetId }
    })
  },

  addAssetToSelection: (assetId) => {
    set((state) => {
      if (state.selectedAssetIds.has(assetId)) {
        return state.lastSelectedAssetId === assetId
          ? state
          : { ...state, lastSelectedAssetId: assetId }
      }
      const newSet = new Set(state.selectedAssetIds)
      newSet.add(assetId)
      return { selectedAssetIds: newSet, lastSelectedAssetId: assetId }
    })
  },

  selectRange: (assetId, allAssetIds) => {
    const { lastSelectedAssetId } = get()
    if (!lastSelectedAssetId) {
      set({ selectedAssetIds: new Set([assetId]), lastSelectedAssetId: assetId })
      return
    }

    const startIndex = allAssetIds.indexOf(lastSelectedAssetId)
    const endIndex = allAssetIds.indexOf(assetId)

    if (startIndex === -1 || endIndex === -1) {
      set({ selectedAssetIds: new Set([assetId]), lastSelectedAssetId: assetId })
      return
    }

    const [start, end] = startIndex < endIndex
      ? [startIndex, endIndex]
      : [endIndex, startIndex]

    const rangeIds = allAssetIds.slice(start, end + 1)
    set((state) => ({
      selectedAssetIds: new Set([...state.selectedAssetIds, ...rangeIds]),
      lastSelectedAssetId: assetId,
    }))
  },

  // Album selection actions
  toggleAlbumSelection: (albumId) => {
    set((state) => {
      const newSet = new Set(state.selectedAlbumIds)
      if (newSet.has(albumId)) {
        newSet.delete(albumId)
      } else {
        newSet.add(albumId)
      }
      return { selectedAlbumIds: newSet, lastSelectedAlbumId: albumId }
    })
  },

  addAlbumToSelection: (albumId) => {
    set((state) => {
      if (state.selectedAlbumIds.has(albumId)) {
        return state.lastSelectedAlbumId === albumId
          ? state
          : { ...state, lastSelectedAlbumId: albumId }
      }
      const newSet = new Set(state.selectedAlbumIds)
      newSet.add(albumId)
      return { selectedAlbumIds: newSet, lastSelectedAlbumId: albumId }
    })
  },

  selectAlbumRange: (albumId, allAlbumIds) => {
    const { lastSelectedAlbumId } = get()
    if (!lastSelectedAlbumId) {
      set({ selectedAlbumIds: new Set([albumId]), lastSelectedAlbumId: albumId })
      return
    }
    const startIndex = allAlbumIds.indexOf(lastSelectedAlbumId)
    const endIndex = allAlbumIds.indexOf(albumId)
    if (startIndex === -1 || endIndex === -1) {
      set({ selectedAlbumIds: new Set([albumId]), lastSelectedAlbumId: albumId })
      return
    }
    const [start, end] = startIndex < endIndex ? [startIndex, endIndex] : [endIndex, startIndex]
    const rangeIds = allAlbumIds.slice(start, end + 1)
    set((state) => ({
      selectedAlbumIds: new Set([...state.selectedAlbumIds, ...rangeIds]),
      lastSelectedAlbumId: albumId,
    }))
  },

  clearAlbumSelection: () => {
    set({ selectedAlbumIds: new Set(), lastSelectedAlbumId: null })
  },

  // Viewer actions
  openViewer: (assetId) => {
    set({ viewerAssetId: assetId, isViewerOpen: true })
  },

  closeViewer: () => {
    set({ viewerAssetId: null, isViewerOpen: false })
  },

  // Sidebar actions
  toggleSidebar: () => {
    set((state) => ({ isSidebarOpen: !state.isSidebarOpen }))
  },

  setSidebarOpen: (open) => {
    set({ isSidebarOpen: open })
  },

  setMobileSidebarOpen: (open) => {
    set({ isMobileSidebarOpen: open })
  },

  // Upload modal actions
  setUploadModalOpen: (open) => {
    set({ isUploadModalOpen: open })
  },
}))
