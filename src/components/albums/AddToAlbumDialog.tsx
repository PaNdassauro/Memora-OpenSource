import { useState, useMemo } from 'react'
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
import { useAssets } from '@/hooks/useAssets'
import { useAlbumAssets, useAddAssetsToAlbum } from '@/hooks/useAlbums'
import { getAssetUrl, getThumbnailUrl } from '@/lib/storage'
import { t } from '@/lib/i18n'
import { Loader2, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface AddToAlbumDialogProps {
  albumId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AddToAlbumDialog({
  albumId,
  open,
  onOpenChange,
}: AddToAlbumDialogProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const { data: allAssets, isLoading: assetsLoading } = useAssets({
    filter: { isTrashed: false },
  })
  const { data: albumAssets } = useAlbumAssets(albumId)
  const addAssets = useAddAssetsToAlbum()

  // Assets already in album
  const albumAssetIds = useMemo(
    () => new Set(albumAssets?.map(a => a.id) || []),
    [albumAssets]
  )

  // Available assets (not in album)
  const availableAssets = useMemo(
    () => allAssets?.filter(a => !albumAssetIds.has(a.id)) || [],
    [allAssets, albumAssetIds]
  )

  const toggleAsset = (assetId: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(assetId)) {
        next.delete(assetId)
      } else {
        next.add(assetId)
      }
      return next
    })
  }

  const handleAdd = async () => {
    if (selectedIds.size === 0) return

    try {
      await addAssets.mutateAsync({
        albumId,
        assetIds: Array.from(selectedIds),
      })

      setSelectedIds(new Set())
      onOpenChange(false)
    } catch (error) {
      console.error('Failed to add assets to album:', error)
      toast.error('Erro ao adicionar fotos ao álbum. Tente novamente.')
    }
  }

  const handleClose = () => {
    setSelectedIds(new Set())
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Adicionar Fotos ao Álbum</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          {assetsLoading ? (
            <div className="flex h-[300px] items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : availableAssets.length === 0 ? (
            <div className="flex h-[300px] flex-col items-center justify-center text-center">
              <p className="text-muted-foreground">
                Todas as fotos já estão neste álbum
              </p>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted-foreground">
                Selecione as fotos para adicionar ({selectedIds.size} selecionada(s))
              </p>
              <ScrollArea className="h-[400px]">
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-6">
                  {availableAssets.map((asset) => {
                    const isSelected = selectedIds.has(asset.id)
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
                        onClick={() => toggleAsset(asset.id)}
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
            onClick={handleAdd}
            disabled={selectedIds.size === 0 || addAssets.isPending}
          >
            {addAssets.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Adicionando...
              </>
            ) : (
              `Adicionar ${selectedIds.size} foto(s)`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
