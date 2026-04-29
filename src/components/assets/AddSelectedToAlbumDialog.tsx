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
import { useAlbums, useAddAssetsToAlbum } from '@/hooks/useAlbums'
import { t } from '@/lib/i18n'
import { Loader2, FolderPlus, Check, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CreateAlbumDialog } from '@/components/albums/CreateAlbumDialog'

interface AddSelectedToAlbumDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  assetIds: string[]
  onSuccess?: () => void
}

export function AddSelectedToAlbumDialog({
  open,
  onOpenChange,
  assetIds,
  onSuccess,
}: AddSelectedToAlbumDialogProps) {
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  const { data: albums, isLoading } = useAlbums()
  const addAssets = useAddAssetsToAlbum()

  const handleAdd = async () => {
    if (!selectedAlbumId || assetIds.length === 0) return
    const album = albums?.find(a => a.id === selectedAlbumId)

    try {
      await addAssets.mutateAsync({
        albumId: selectedAlbumId,
        assetIds,
      })
      toast.success(`${assetIds.length} foto(s) adicionada(s) ao álbum "${album?.name}"`)
      setSelectedAlbumId(null)
      onOpenChange(false)
      onSuccess?.()
    } catch {
      toast.error('Erro ao adicionar fotos ao álbum')
    }
  }

  const handleClose = () => {
    setSelectedAlbumId(null)
    onOpenChange(false)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t.actions.addToAlbum}</DialogTitle>
          </DialogHeader>

          <div className="py-4">
            {isLoading ? (
              <div className="flex h-[200px] items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : !albums || albums.length === 0 ? (
              <div className="flex h-[200px] flex-col items-center justify-center text-center">
                <FolderPlus className="h-12 w-12 text-muted-foreground" />
                <p className="mt-4 text-sm text-muted-foreground">
                  Nenhum álbum ainda. Crie um primeiro!
                </p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => setCreateDialogOpen(true)}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {t.albums.newAlbum}
                </Button>
              </div>
            ) : (
              <>
                <p className="mb-4 text-sm text-muted-foreground">
                  Selecione um álbum para adicionar {assetIds.length} foto(s)
                </p>
                <ScrollArea className="h-[300px]">
                  <div className="space-y-1">
                    {albums.map((album) => (
                      <button
                        key={album.id}
                        type="button"
                        className={cn(
                          'flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors',
                          'hover:bg-muted',
                          selectedAlbumId === album.id && 'bg-muted ring-2 ring-primary'
                        )}
                        onClick={() => setSelectedAlbumId(album.id)}
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded bg-muted">
                          <FolderPlus className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{album.name}</p>
                          {album.description && (
                            <p className="text-sm text-muted-foreground truncate">
                              {album.description}
                            </p>
                          )}
                        </div>
                        {selectedAlbumId === album.id && (
                          <Check className="h-5 w-5 text-primary" />
                        )}
                      </button>
                    ))}
                  </div>
                </ScrollArea>

                <Button
                  variant="outline"
                  className="mt-4 w-full"
                  onClick={() => setCreateDialogOpen(true)}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {t.albums.newAlbum}
                </Button>
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleClose}>
              {t.actions.cancel}
            </Button>
            <Button
              onClick={handleAdd}
              disabled={!selectedAlbumId || addAssets.isPending}
            >
              {addAssets.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adicionando...
                </>
              ) : (
                'Adicionar'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Album Dialog */}
      <CreateAlbumDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        initialAssetIds={assetIds}
      />
    </>
  )
}
