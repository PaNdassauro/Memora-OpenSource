import { useCallback, useState, useRef } from 'react'
import { Upload, X, CheckCircle2, AlertCircle, Loader2, FolderPlus, Plus, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useUpload, UploadFile } from '@/hooks/useUpload'
import { useAlbums, useCreateAlbum, useAddAssetsToAlbum } from '@/hooks/useAlbums'
import { useUIStore } from '@/stores/uiStore'
import { cn } from '@/lib/utils'
import { t } from '@/lib/i18n'

type AlbumOption = 'none' | 'existing' | 'new'

export function UploadZone() {
  const { isUploadModalOpen, setUploadModalOpen } = useUIStore()
  const { files, isUploading, addFiles, startUpload, removeFile, clearAll } = useUpload()
  const { data: albums } = useAlbums()
  const createAlbum = useCreateAlbum()
  const addAssetsToAlbum = useAddAssetsToAlbum()

  const [isDragging, setIsDragging] = useState(false)
  const [albumOption, setAlbumOption] = useState<AlbumOption>('none')
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('')
  const [newAlbumName, setNewAlbumName] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)

      const droppedFiles = Array.from(e.dataTransfer.files)
      addFiles(droppedFiles)
    },
    [addFiles]
  )

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = Array.from(e.target.files || [])
      addFiles(selectedFiles)
      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    },
    [addFiles]
  )

  const handleClose = () => {
    if (!isUploading) {
      clearAll()
      setAlbumOption('none')
      setSelectedAlbumId('')
      setNewAlbumName('')
      setUploadModalOpen(false)
    }
  }

  const handleUpload = async () => {
    // Start upload and get asset IDs
    const assetIds = await startUpload()

    if (assetIds.length === 0) return

    // Handle album assignment
    if (albumOption === 'new' && newAlbumName.trim()) {
      try {
        // Create new album
        const album = await createAlbum.mutateAsync({
          name: newAlbumName.trim(),
        })
        // Add assets to new album
        await addAssetsToAlbum.mutateAsync({
          albumId: album.id,
          assetIds,
        })
      } catch (error) {
        console.error('Failed to create album:', error)
      }
    } else if (albumOption === 'existing' && selectedAlbumId) {
      try {
        // Add assets to existing album
        await addAssetsToAlbum.mutateAsync({
          albumId: selectedAlbumId,
          assetIds,
        })
      } catch (error) {
        console.error('Failed to add to album:', error)
      }
    }
  }

  const pendingCount = files.filter((f) => f.status === 'pending').length
  const completedCount = files.filter((f) => f.status === 'complete').length
  const errorCount = files.filter((f) => f.status === 'error').length

  const canUpload =
    pendingCount > 0 &&
    !isUploading &&
    (albumOption === 'none' ||
      (albumOption === 'existing' && selectedAlbumId) ||
      (albumOption === 'new' && newAlbumName.trim()))

  return (
    <Dialog open={isUploadModalOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle>{t.upload.title}</DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1 overflow-y-auto">
          <div className="space-y-4 pr-4">
            {/* Drop Zone */}
            <div
              className={cn(
                'relative flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-4 transition-colors',
                isDragging
                  ? 'border-primary bg-primary/5'
                  : 'border-muted-foreground/25 hover:border-muted-foreground/50'
              )}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,video/*,.heic,.heif,image/heic,image/heif"
                className="hidden"
                onChange={handleFileSelect}
              />

              <Upload
                className={cn(
                  'mb-3 h-10 w-10 transition-colors',
                  isDragging ? 'text-primary' : 'text-muted-foreground'
                )}
              />

              <p className="text-center text-sm text-muted-foreground">
                {t.upload.dragAndDrop}
              </p>
              <p className="mt-1 text-center text-xs text-muted-foreground">
                {t.upload.or}
              </p>
              <Button variant="outline" size="sm" className="mt-2" type="button">
                {t.upload.browseFiles}
              </Button>
            </div>

            {/* Album Options */}
            {files.length > 0 && (
              <div className="space-y-3 border-t pt-4">
                <Label className="text-sm font-medium">Adicionar a um álbum</Label>
                <RadioGroup
                  value={albumOption}
                  onValueChange={(value: string) => setAlbumOption(value as AlbumOption)}
                  className="space-y-2"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="none" id="none" />
                    <Label htmlFor="none" className="font-normal cursor-pointer">
                      Apenas enviar (sem álbum)
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="existing" id="existing" />
                    <Label htmlFor="existing" className="font-normal cursor-pointer">
                      Adicionar a álbum existente
                    </Label>
                  </div>

                  {albumOption === 'existing' && (
                    <div className="ml-6">
                      <Select value={selectedAlbumId} onValueChange={setSelectedAlbumId}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Selecione um álbum..." />
                        </SelectTrigger>
                        <SelectContent>
                          {albums?.map((album) => (
                            <SelectItem key={album.id} value={album.id}>
                              <div className="flex items-center gap-2">
                                <FolderPlus className="h-4 w-4" />
                                {album.name}
                              </div>
                            </SelectItem>
                          ))}
                          {(!albums || albums.length === 0) && (
                            <div className="px-2 py-1.5 text-sm text-muted-foreground">
                              Nenhum álbum disponível
                            </div>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="new" id="new" />
                    <Label htmlFor="new" className="font-normal cursor-pointer">
                      Criar novo álbum
                    </Label>
                  </div>

                  {albumOption === 'new' && (
                    <div className="ml-6">
                      <div className="flex items-center gap-2">
                        <Plus className="h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Nome do novo álbum..."
                          value={newAlbumName}
                          onChange={(e) => setNewAlbumName(e.target.value)}
                          className="flex-1"
                        />
                      </div>
                    </div>
                  )}
                </RadioGroup>
              </div>
            )}

            {/* File List */}
            {files.length > 0 && (
              <div className="border-t pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    {files.length} {t.upload.photosSelected}
                    {completedCount > 0 && ` • ${completedCount} ${t.upload.uploaded}`}
                    {errorCount > 0 && ` • ${errorCount} ${t.upload.failed}`}
                  </span>
                  {!isUploading && files.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={clearAll}>
                      Limpar
                    </Button>
                  )}
                </div>

                <div className="space-y-2 max-h-[150px] overflow-y-auto">
                  {files.map((file) => (
                    <UploadFileItem
                      key={file.id}
                      file={file}
                      onRemove={() => removeFile(file.id)}
                      disabled={isUploading}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Actions */}
        <div className="flex-shrink-0 flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={handleClose} disabled={isUploading}>
            {t.actions.cancel}
          </Button>
          <Button
            onClick={handleUpload}
            disabled={!canUpload}
          >
            {isUploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t.upload.uploading}
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                {t.actions.upload} ({pendingCount})
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface UploadFileItemProps {
  file: UploadFile
  onRemove: () => void
  disabled: boolean
}

function UploadFileItem({ file, onRemove, disabled }: UploadFileItemProps) {
  const statusIcon = {
    pending: null,
    uploading: <Loader2 className="h-4 w-4 animate-spin text-primary" />,
    processing: <Loader2 className="h-4 w-4 animate-spin text-primary" />,
    complete: <CheckCircle2 className="h-4 w-4 text-green-500" />,
    error: <AlertCircle className="h-4 w-4 text-destructive" />,
    duplicate: <Copy className="h-4 w-4 text-orange-500" />,
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card p-2">
      {/* Thumbnail preview */}
      <div className="h-10 w-10 flex-shrink-0 overflow-hidden bg-muted">
        {file.file.type.startsWith('image/') && (
          <img
            src={URL.createObjectURL(file.file)}
            alt={file.file.name}
            className="h-full w-full object-cover"
          />
        )}
      </div>

      {/* File info */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{file.file.name}</p>
        <div className="flex items-center gap-2">
          {file.status === 'uploading' || file.status === 'processing' ? (
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-[width] duration-200 ease-out"
                style={{ width: `${file.progress}%` }}
              />
            </div>
          ) : file.error ? (
            <p className="text-xs text-destructive">{file.error}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {(file.file.size / 1024 / 1024).toFixed(1)} MB
            </p>
          )}
        </div>
      </div>

      {/* Status / Remove */}
      <div className="flex items-center gap-2">
        {statusIcon[file.status]}
        {file.status === 'pending' && !disabled && (
          <button
            onClick={onRemove}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  )
}
