import { useEffect, useCallback, useState, useRef } from 'react'
import {
  X,
  ChevronLeft,
  ChevronRight,
  Star,
  Trash2,
  Download,
  Info,
  Archive,
  FolderPlus,
  FolderOpen,
  MapPin,
  Calendar,
  Camera,
  Aperture,
  Image,
  FileType,
  RotateCcw,
  Loader2,
  Tag,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Clock,
  Sparkles,
} from 'lucide-react'
import { formatDuration, isVideoMimeType } from '@/lib/video'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { useUIStore } from '@/stores/uiStore'
import { useAsset, useTrashAsset, useToggleArchive, useRestoreAsset } from '@/hooks/useAssets'
import { useToggleFavorite, useFavoriteIds } from '@/hooks/useFavorites'
import { useAnalyzeAsset } from '@/hooks/useAIAnalysis'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { getAssetUrl } from '@/lib/storage'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { t } from '@/lib/i18n'
import { useNavigate } from 'react-router-dom'
import { useAssetAlbums } from '@/hooks/useAlbums'
import { AddSelectedToAlbumDialog } from './AddSelectedToAlbumDialog'
import { TagsDialog } from '@/components/tags/TagsDialog'
import { LocationEditDialog } from './LocationEditDialog'
import type { Asset } from '@/types/database.types'

interface AssetViewerProps {
  assetIds: string[]
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function AssetViewer({ assetIds }: AssetViewerProps) {
  const { viewerAssetId, isViewerOpen, closeViewer, openViewer } = useUIStore()
  const { data: asset } = useAsset(viewerAssetId)
  const toggleFavorite = useToggleFavorite()
  const { data: favoriteIds } = useFavoriteIds()
  const toggleArchive = useToggleArchive()
  const trashAsset = useTrashAsset()
  const restoreAsset = useRestoreAsset()
  const analyzeAsset = useAnalyzeAsset()
  const navigate = useNavigate()
  const isMobile = useIsMobile()

  // Auto-hide info on mobile
  const [showInfo, setShowInfo] = useState(!isMobile)
  const [albumDialogOpen, setAlbumDialogOpen] = useState(false)
  const [tagsDialogOpen, setTagsDialogOpen] = useState(false)
  const [locationDialogOpen, setLocationDialogOpen] = useState(false)
  const [imageLoading, setImageLoading] = useState(true)

  // Zoom and pan state
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef({ x: 0, y: 0 })
  const panStartRef = useRef({ x: 0, y: 0 })
  const imageContainerRef = useRef<HTMLDivElement>(null)

  // Albums containing this asset
  const { data: assetAlbums } = useAssetAlbums(viewerAssetId)

  // Keep track of displayed asset to prevent flickering
  const [displayedAsset, setDisplayedAsset] = useState<Asset | null>(null)
  const lastAssetIdRef = useRef<string | null>(null)

  // Reset zoom/pan when changing images
  const resetZoom = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])

  // Update displayed asset when new asset is loaded or data changes
  useEffect(() => {
    if (asset) {
      const isNewAsset = asset.id !== lastAssetIdRef.current
      if (isNewAsset) {
        lastAssetIdRef.current = asset.id
        setImageLoading(true)
        resetZoom()
      }
      // Always update displayedAsset to reflect changes (favorite, archive, etc.)
      setDisplayedAsset(asset)
    }
  }, [asset, resetZoom])

  // Reset when viewer closes
  useEffect(() => {
    if (!isViewerOpen) {
      setDisplayedAsset(null)
      lastAssetIdRef.current = null
      setImageLoading(true)
    }
  }, [isViewerOpen])

  const currentIndex = viewerAssetId ? assetIds.indexOf(viewerAssetId) : -1
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < assetIds.length - 1

  const goToPrev = useCallback(() => {
    if (hasPrev) {
      setImageLoading(true)
      openViewer(assetIds[currentIndex - 1])
    }
  }, [hasPrev, currentIndex, assetIds, openViewer])

  const goToNext = useCallback(() => {
    if (hasNext) {
      setImageLoading(true)
      openViewer(assetIds[currentIndex + 1])
    }
  }, [hasNext, currentIndex, assetIds, openViewer])

  const handleImageLoad = useCallback(() => {
    setImageLoading(false)
  }, [])

  // Zoom handlers
  const handleZoomIn = useCallback(() => {
    setZoom(z => Math.min(z * 1.5, 5))
  }, [])

  const handleZoomOut = useCallback(() => {
    setZoom(z => {
      const newZoom = Math.max(z / 1.5, 1)
      if (newZoom === 1) setPan({ x: 0, y: 0 })
      return newZoom
    })
  }, [])

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const delta = e.deltaY > 0 ? 0.9 : 1.1
    setZoom(z => {
      const newZoom = Math.max(1, Math.min(z * delta, 5))
      if (newZoom === 1) setPan({ x: 0, y: 0 })
      return newZoom
    })
  }, [])

  // Pan handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (zoom > 1) {
      e.preventDefault()
      setIsDragging(true)
      dragStartRef.current = { x: e.clientX, y: e.clientY }
      panStartRef.current = { ...pan }
    }
  }, [zoom, pan])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isDragging && zoom > 1) {
      const dx = e.clientX - dragStartRef.current.x
      const dy = e.clientY - dragStartRef.current.y
      setPan({
        x: panStartRef.current.x + dx,
        y: panStartRef.current.y + dy,
      })
    }
  }, [isDragging, zoom])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  // Keyboard navigation
  useEffect(() => {
    if (!isViewerOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'Escape':
          closeViewer()
          break
        case 'ArrowLeft':
          goToPrev()
          break
        case 'ArrowRight':
          goToNext()
          break
        case 'i':
          setShowInfo(prev => !prev)
          break
        case '+':
        case '=':
          handleZoomIn()
          break
        case '-':
          handleZoomOut()
          break
        case '0':
          resetZoom()
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isViewerOpen, closeViewer, goToPrev, goToNext, handleZoomIn, handleZoomOut, resetZoom])

  // Prevent body scroll when viewer is open
  useEffect(() => {
    if (isViewerOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isViewerOpen])

  // Auto-hide info panel when switching to mobile
  useEffect(() => {
    if (isMobile) {
      setShowInfo(false)
    }
  }, [isMobile])

  if (!isViewerOpen) return null

  const activeAsset = displayedAsset || asset
  const isFavorite = activeAsset ? (favoriteIds?.has(activeAsset.id) ?? false) : false

  // Initial loading state
  if (!activeAsset) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
        <Loader2 className="h-8 w-8 animate-spin text-white" />
        <div className="absolute inset-0 -z-10" onClick={closeViewer} />
      </div>
    )
  }

  const imageUrl = getAssetUrl(activeAsset.file_path)
  const isTrashed = activeAsset.is_trashed
  const isVideo = isVideoMimeType(activeAsset.mime_type)

  const handleFavorite = () => {
    toggleFavorite.mutate({ id: activeAsset.id, isFavorite: !isFavorite })
  }

  const handleArchive = () => {
    toggleArchive.mutate({ id: activeAsset.id, isArchived: !activeAsset.is_archived })
  }

  const handleTrash = () => {
    trashAsset.mutate(activeAsset.id)
    if (hasNext) {
      goToNext()
    } else if (hasPrev) {
      goToPrev()
    } else {
      closeViewer()
    }
  }

  const handleRestore = () => {
    restoreAsset.mutate(activeAsset.id)
  }

  const handleAnalyze = () => {
    if (activeAsset.thumbnail_path) {
      analyzeAsset.mutate({
        assetId: activeAsset.id,
        thumbnailPath: activeAsset.thumbnail_path,
      })
    }
  }

  const handleDownload = async () => {
    const response = await fetch(imageUrl)
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = activeAsset.original_filename
    a.click()
    URL.revokeObjectURL(url)
  }

  const takenDate = activeAsset.taken_at ? new Date(activeAsset.taken_at) : new Date(activeAsset.created_at)

  return (
    <div className="fixed inset-0 z-50 flex bg-black">
      {/* Top bar */}
      <div className="absolute left-0 right-0 top-0 z-10 flex items-center justify-between bg-black/40 backdrop-blur-xl border-b border-white/10 p-4">
        <div className="flex items-center gap-4 text-white">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={closeViewer}
          >
            <X className="h-5 w-5" />
          </Button>
          <span className="text-sm opacity-80">
            {currentIndex + 1} / {assetIds.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {isTrashed ? (
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
              onClick={handleRestore}
              title={t.actions.restore}
            >
              <RotateCcw className="h-5 w-5" />
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={handleFavorite}
                title={isFavorite ? t.actions.unfavorite : t.actions.favorite}
              >
                <Star
                  className={cn(
                    'h-5 w-5',
                    isFavorite && 'fill-yellow-400 text-yellow-400'
                  )}
                />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={() => setAlbumDialogOpen(true)}
                title={t.actions.addToAlbum}
              >
                <FolderPlus className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={() => setTagsDialogOpen(true)}
                title={t.tags.addTag}
              >
                <Tag className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={handleAnalyze}
                disabled={analyzeAsset.isPending || !activeAsset.thumbnail_path}
                title="Analisar com IA"
              >
                {analyzeAsset.isPending ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Sparkles className="h-5 w-5" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={handleArchive}
                title={activeAsset.is_archived ? t.actions.unarchive : t.actions.archive}
              >
                <Archive
                  className={cn(
                    'h-5 w-5',
                    activeAsset.is_archived && 'fill-white'
                  )}
                />
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={handleDownload}
            title={t.actions.download}
          >
            <Download className="h-5 w-5" />
          </Button>
          {!isTrashed && (
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
              onClick={handleTrash}
              title={t.actions.delete}
            >
              <Trash2 className="h-5 w-5" />
            </Button>
          )}
          <div className="mx-2 h-6 w-px bg-white/20" />
          {/* Zoom controls - disabled for videos */}
          {!isVideo && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                title="Diminuir zoom (-)"
              >
                <ZoomOut className="h-5 w-5" />
              </Button>
              <span className="min-w-[3rem] text-center text-sm text-white/80">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                onClick={handleZoomIn}
                disabled={zoom >= 5}
                title="Aumentar zoom (+)"
              >
                <ZoomIn className="h-5 w-5" />
              </Button>
              {zoom > 1 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  onClick={resetZoom}
                  title="Resetar zoom (0)"
                >
                  <Maximize2 className="h-5 w-5" />
                </Button>
              )}
            </>
          )}
          <div className="mx-2 h-6 w-px bg-white/20" />
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              'text-white hover:bg-white/20',
              showInfo && 'bg-white/20'
            )}
            onClick={() => setShowInfo(!showInfo)}
            title="Informações (I)"
          >
            <Info className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Main content area */}
      <div className="flex flex-1 pt-16">
        {/* Image area */}
        <div
          ref={imageContainerRef}
          className={cn(
            'relative flex flex-1 items-center justify-center overflow-hidden p-4',
            zoom > 1 && 'cursor-grab',
            isDragging && 'cursor-grabbing'
          )}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* Navigation arrows */}
          {hasPrev && (
            <button
              className="absolute left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-white transition-all hover:bg-black/60 hover:scale-110"
              onClick={goToPrev}
            >
              <ChevronLeft className="h-8 w-8" />
            </button>
          )}
          {hasNext && (
            <button
              className="absolute right-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-white transition-all hover:bg-black/60 hover:scale-110"
              onClick={goToNext}
            >
              <ChevronRight className="h-8 w-8" />
            </button>
          )}

          {/* Loading spinner */}
          {imageLoading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-white/70" />
            </div>
          )}

          {isVideo ? (
            <video
              key={activeAsset.id}
              src={imageUrl}
              controls
              autoPlay
              onLoadedData={handleImageLoad}
              className={cn(
                'max-h-full max-w-full object-contain transition-opacity duration-200',
                imageLoading ? 'opacity-0' : 'opacity-100'
              )}
            />
          ) : (
            <img
              key={activeAsset.id}
              src={imageUrl}
              alt={activeAsset.original_filename}
              onLoad={handleImageLoad}
              draggable={false}
              className={cn(
                'max-h-full max-w-full object-contain transition-opacity duration-200',
                imageLoading ? 'opacity-0' : 'opacity-100',
                !isDragging && 'transition-transform duration-100'
              )}
              style={{
                transform: `scale(${zoom}) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`,
              }}
            />
          )}
        </div>

        {/* Info panel */}
        {showInfo && (
          <div className={cn(
            'flex-shrink-0 border-white/10 backdrop-blur-xl',
            // Mobile: bottom sheet overlay
            isMobile
              ? 'fixed inset-x-0 bottom-0 z-20 h-[60vh] rounded-t-xl border-t bg-black/80'
              : 'w-64 lg:w-80 border-l bg-black/60'
          )}>
            <ScrollArea className="h-full">
              <div className="p-4 text-white">
                <h3 className="mb-4 text-lg font-semibold">{t.metadata.title}</h3>

                {/* Filename */}
                <div className="mb-6">
                  <p className="text-sm font-medium opacity-60">{t.metadata.filename}</p>
                  <p className="mt-1 break-all">{activeAsset.original_filename}</p>
                </div>

                {/* Date & Time */}
                <div className="mb-6 flex items-start gap-3">
                  <Calendar className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                  <div>
                    <p className="text-sm font-medium opacity-60">{t.metadata.date}</p>
                    <p className="mt-1">
                      {format(takenDate, "d 'de' MMMM 'de' yyyy", { locale: ptBR })}
                    </p>
                    <p className="text-sm opacity-70">
                      {format(takenDate, 'HH:mm:ss', { locale: ptBR })}
                    </p>
                  </div>
                </div>

                {/* Dimensions & Size */}
                <div className="mb-6 flex items-start gap-3">
                  <Image className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                  <div>
                    <p className="text-sm font-medium opacity-60">{t.metadata.dimensions}</p>
                    <p className="mt-1">
                      {activeAsset.width && activeAsset.height
                        ? `${activeAsset.width} × ${activeAsset.height} px`
                        : 'Desconhecido'}
                    </p>
                    <p className="text-sm opacity-70">{formatFileSize(activeAsset.file_size_bytes)}</p>
                  </div>
                </div>

                {/* File Type */}
                <div className="mb-6 flex items-start gap-3">
                  <FileType className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                  <div>
                    <p className="text-sm font-medium opacity-60">Tipo</p>
                    <p className="mt-1">{activeAsset.mime_type}</p>
                  </div>
                </div>

                {/* Video Duration */}
                {isVideo && activeAsset.duration_seconds && (
                  <div className="mb-6 flex items-start gap-3">
                    <Clock className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                    <div>
                      <p className="text-sm font-medium opacity-60">Duração</p>
                      <p className="mt-1">{formatDuration(activeAsset.duration_seconds)}</p>
                    </div>
                  </div>
                )}

                {/* Camera */}
                {(activeAsset.camera_make || activeAsset.camera_model) && (
                  <div className="mb-6 flex items-start gap-3">
                    <Camera className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                    <div>
                      <p className="text-sm font-medium opacity-60">{t.metadata.camera}</p>
                      <p className="mt-1">
                        {[activeAsset.camera_make, activeAsset.camera_model].filter(Boolean).join(' ')}
                      </p>
                      {activeAsset.lens_model && (
                        <p className="text-sm opacity-70">{activeAsset.lens_model}</p>
                      )}
                    </div>
                  </div>
                )}

                {/* Camera Settings */}
                {(activeAsset.focal_length || activeAsset.aperture || activeAsset.iso || activeAsset.exposure_time) && (
                  <div className="mb-6 flex items-start gap-3">
                    <Aperture className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                    <div>
                      <p className="text-sm font-medium opacity-60">Configurações</p>
                      <div className="mt-1 grid grid-cols-2 gap-2 text-sm">
                        {activeAsset.focal_length && (
                          <p>{activeAsset.focal_length}mm</p>
                        )}
                        {activeAsset.aperture && (
                          <p>ƒ/{activeAsset.aperture}</p>
                        )}
                        {activeAsset.iso && (
                          <p>ISO {activeAsset.iso}</p>
                        )}
                        {activeAsset.exposure_time && (
                          <p>{activeAsset.exposure_time}s</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Location */}
                <div className="mb-6 flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                  <div className="flex-1">
                    <p className="text-sm font-medium opacity-60">{t.metadata.location}</p>
                    {activeAsset.city || activeAsset.country || activeAsset.latitude ? (
                      <>
                        {(activeAsset.city || activeAsset.country) && (
                          <p className="mt-1">
                            {[activeAsset.city, activeAsset.country].filter(Boolean).join(', ')}
                          </p>
                        )}
                        {activeAsset.latitude && activeAsset.longitude && (
                          <p className="text-sm opacity-70">
                            {Number(activeAsset.latitude).toFixed(6)}, {Number(activeAsset.longitude).toFixed(6)}
                          </p>
                        )}
                        <button
                          className="mt-1 text-sm opacity-70 hover:opacity-100"
                          onClick={() => setLocationDialogOpen(true)}
                        >
                          {t.location.editLocation}
                        </button>
                      </>
                    ) : (
                      <button
                        className="mt-1 text-sm opacity-70 hover:opacity-100"
                        onClick={() => setLocationDialogOpen(true)}
                      >
                        + {t.location.addLocation}
                      </button>
                    )}
                  </div>
                </div>

                {/* Tags */}
                <div className="mb-6 flex items-start gap-3">
                  <Tag className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                  <div className="flex-1">
                    <p className="text-sm font-medium opacity-60">{t.tags.title}</p>
                    {activeAsset.tags && activeAsset.tags.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {activeAsset.tags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="secondary"
                            className="text-xs"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <button
                        className="mt-1 text-sm opacity-70 hover:opacity-100"
                        onClick={() => setTagsDialogOpen(true)}
                      >
                        + {t.tags.addTag}
                      </button>
                    )}
                  </div>
                </div>

                {/* Albums */}
                {assetAlbums && assetAlbums.length > 0 && (
                  <div className="mb-6 flex items-start gap-3">
                    <FolderOpen className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                    <div className="flex-1">
                      <p className="text-sm font-medium opacity-60">Álbuns</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {assetAlbums.map((album) => (
                          <Badge
                            key={album.id}
                            variant="secondary"
                            className="cursor-pointer text-xs hover:bg-white/20"
                            onClick={() => {
                              closeViewer()
                              navigate(`/albums/${album.id}`)
                            }}
                          >
                            {album.parent_name ? `${album.parent_name} > ${album.name}` : album.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* AI Description */}
                <div className="mb-6 flex items-start gap-3">
                  <Sparkles className="mt-0.5 h-5 w-5 flex-shrink-0 opacity-60" />
                  <div className="flex-1">
                    <p className="text-sm font-medium opacity-60">Descrição IA</p>
                    {activeAsset.ai_description ? (
                      <>
                        <p className="mt-1 text-sm leading-relaxed">
                          {activeAsset.ai_description}
                        </p>
                        {activeAsset.ai_processed_at && (
                          <p className="mt-1 text-xs opacity-50">
                            Analisado em {format(new Date(activeAsset.ai_processed_at), "d MMM yyyy 'às' HH:mm", { locale: ptBR })}
                          </p>
                        )}
                      </>
                    ) : activeAsset.thumbnail_path ? (
                      <button
                        className="mt-1 flex items-center gap-1 text-sm opacity-70 hover:opacity-100 disabled:opacity-40"
                        onClick={handleAnalyze}
                        disabled={analyzeAsset.isPending}
                      >
                        {analyzeAsset.isPending ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Analisando...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3 w-3" />
                            Analisar com IA
                          </>
                        )}
                      </button>
                    ) : (
                      <p className="mt-1 text-sm opacity-50">
                        Sem thumbnail disponível
                      </p>
                    )}
                  </div>
                </div>

                {/* Status indicators */}
                <div className="mt-8 flex flex-wrap gap-2">
                  {isFavorite && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-yellow-500/20 px-2 py-1 text-xs text-yellow-400">
                      <Star className="h-3 w-3 fill-current" />
                      Favorito
                    </span>
                  )}
                  {activeAsset.is_archived && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/20 px-2 py-1 text-xs text-blue-400">
                      <Archive className="h-3 w-3" />
                      Arquivado
                    </span>
                  )}
                  {activeAsset.is_trashed && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-1 text-xs text-red-400">
                      <Trash2 className="h-3 w-3" />
                      Na Lixeira
                    </span>
                  )}
                </div>
              </div>
            </ScrollArea>
          </div>
        )}
      </div>

      {/* Click outside to close */}
      <div
        className="absolute inset-0 -z-10"
        onClick={closeViewer}
      />

      {/* Add to Album Dialog */}
      <AddSelectedToAlbumDialog
        open={albumDialogOpen}
        onOpenChange={setAlbumDialogOpen}
        assetIds={[activeAsset.id]}
      />

      {/* Tags Dialog */}
      <TagsDialog
        assetId={activeAsset.id}
        open={tagsDialogOpen}
        onOpenChange={setTagsDialogOpen}
      />

      {/* Location Edit Dialog */}
      <LocationEditDialog
        assetId={activeAsset.id}
        currentLatitude={activeAsset.latitude}
        currentLongitude={activeAsset.longitude}
        currentCity={activeAsset.city}
        currentCountry={activeAsset.country}
        open={locationDialogOpen}
        onOpenChange={setLocationDialogOpen}
      />
    </div>
  )
}
