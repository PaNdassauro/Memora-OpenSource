import { useState } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useAlbumAssets, useSetAlbumCover } from '@/hooks/useAlbums'
import { getAssetUrl, getThumbnailUrl } from '@/lib/storage'
import { t } from '@/lib/i18n'
import { Loader2, Check, ImageIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SetCoverDialogProps {
  albumId: string
  currentCoverId?: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SetCoverDialog({
  albumId,
  currentCoverId,
  open,
  onOpenChange,
}: SetCoverDialogProps) {
  const [selectedId, setSelectedId] = useState<string | null>(currentCoverId || null)

  const { data: assets, isLoading } = useAlbumAssets(albumId)
  const setCover = useSetAlbumCover()

  const handleSave = async () => {
    try {
      await setCover.mutateAsync({
        albumId,
        assetId: selectedId,
      })
      onOpenChange(false)
    } catch (error) {
      console.error('Failed to set album cover:', error)
      toast.error('Erro ao definir capa. Tente novamente.')
    }
  }

  const handleClose = () => {
    setSelectedId(currentCoverId || null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Escolher Capa do Álbum</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          {isLoading ? (
            <div className="flex h-[300px] items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : !assets || assets.length === 0 ? (
            <div className="flex h-[300px] flex-col items-center justify-center text-center">
              <ImageIcon className="h-12 w-12 text-muted-foreground" />
              <p className="mt-4 text-muted-foreground">
                O álbum está vazio. Adicione fotos primeiro.
              </p>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">
                Selecione uma foto para ser a capa do álbum
              </p>
              <ScrollArea className="h-[400px]">
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-6">
                  {assets.map((asset) => {
                    const isSelected = selectedId === asset.id
                    const isCurrent = currentCoverId === asset.id
                    const imageUrl = asset.thumbnail_path
                      ? getThumbnailUrl(asset.thumbnail_path)
                      : getAssetUrl(asset.file_path)

                    return (
                      <button
                        key={asset.id}
                        type="button"
                        className={cn(
                          'group relative aspect-square overflow-hidden bg-muted',
                          isSelected && 'ring-2 ring-primary ring-offset-2'
                        )}
                        onClick={() => setSelectedId(asset.id)}
                      >
                        <img
                          src={imageUrl}
                          alt={asset.original_filename}
                          className="h-full w-full object-cover"
                        />
                        <div
                          className={cn(
                            'absolute inset-0 bg-black/40 opacity-0 transition-opacity',
                            isSelected && 'opacity-100'
                          )}
                        />
                        {/* Current cover badge */}
                        {isCurrent && !isSelected && (
                          <div className="absolute left-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            Atual
                          </div>
                        )}
                        {/* Selected indicator */}
                        <div
                          className={cn(
                            'absolute left-2 top-2 flex h-5 w-5 items-center justify-center border-2',
                            isSelected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-white bg-black/30'
                          )}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </ScrollArea>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            {t.actions.cancel}
          </Button>
          <Button
            onClick={handleSave}
            disabled={setCover.isPending || !assets?.length}
          >
            {setCover.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              'Definir como Capa'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
