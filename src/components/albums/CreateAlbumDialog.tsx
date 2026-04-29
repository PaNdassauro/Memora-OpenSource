import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCreateAlbum } from '@/hooks/useAlbums'
import { t } from '@/lib/i18n'
import { Loader2 } from 'lucide-react'

interface CreateAlbumDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialAssetIds?: string[]
  parentAlbumId?: string
}

export function CreateAlbumDialog({
  open,
  onOpenChange,
  initialAssetIds = [],
  parentAlbumId,
}: CreateAlbumDialogProps) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const createAlbum = useCreateAlbum()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    try {
      const album = await createAlbum.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        parent_album_id: parentAlbumId,
      })

      // TODO: Add initial assets if provided

      onOpenChange(false)
      setName('')
      setDescription('')
      navigate(`/albums/${album.id}`)
    } catch (error) {
      console.error('Failed to create album:', error)
      toast.error('Erro ao criar álbum. Tente novamente.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{parentAlbumId ? t.albums.newSubAlbum : t.albums.newAlbum}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">{t.albums.albumName}</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Meu Álbum"
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">{t.albums.albumDescription}</Label>
              <Input
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrição opcional..."
              />
            </div>

            {initialAssetIds.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {initialAssetIds.length} foto(s) serão adicionadas ao álbum
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t.actions.cancel}
            </Button>
            <Button type="submit" disabled={!name.trim() || createAlbum.isPending}>
              {createAlbum.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t.common.loading}
                </>
              ) : (
                t.actions.create
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
