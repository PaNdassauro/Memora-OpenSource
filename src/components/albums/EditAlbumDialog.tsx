import { useState, useEffect } from 'react'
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
import { useUpdateAlbum, AlbumWithCover } from '@/hooks/useAlbums'
import { t } from '@/lib/i18n'
import { Loader2 } from 'lucide-react'

interface EditAlbumDialogProps {
  album: AlbumWithCover | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditAlbumDialog({
  album,
  open,
  onOpenChange,
}: EditAlbumDialogProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const updateAlbum = useUpdateAlbum()

  useEffect(() => {
    if (album) {
      setName(album.name)
      setDescription(album.description || '')
    }
  }, [album])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!album || !name.trim()) return

    try {
      await updateAlbum.mutateAsync({
        id: album.id,
        updates: {
          name: name.trim(),
          description: description.trim() || null,
        },
      })

      onOpenChange(false)
    } catch (error) {
      console.error('Failed to update album:', error)
      toast.error('Erro ao atualizar álbum. Tente novamente.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.actions.edit} Álbum</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">{t.albums.albumName}</Label>
              <Input
                id="edit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Meu Álbum"
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-description">{t.albums.albumDescription}</Label>
              <Input
                id="edit-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrição opcional..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t.actions.cancel}
            </Button>
            <Button type="submit" disabled={!name.trim() || updateAlbum.isPending}>
              {updateAlbum.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t.common.loading}
                </>
              ) : (
                t.actions.save
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
