import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCreateAlbum, useMoveAlbumsToParent } from '@/hooks/useAlbums'
import { useUIStore } from '@/stores/uiStore'
import { t } from '@/lib/i18n'

interface GroupAlbumsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function GroupAlbumsDialog({ open, onOpenChange }: GroupAlbumsDialogProps) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const createAlbum = useCreateAlbum()
  const moveAlbums = useMoveAlbumsToParent()
  const { selectedAlbumIds, clearAlbumSelection } = useUIStore()
  const isPending = createAlbum.isPending || moveAlbums.isPending

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || selectedAlbumIds.size === 0) return

    try {
      const parent = await createAlbum.mutateAsync({ name: name.trim() })
      await moveAlbums.mutateAsync({
        parentAlbumId: parent.id,
        albumIds: Array.from(selectedAlbumIds),
      })

      onOpenChange(false)
      setName('')
      clearAlbumSelection()
      navigate(`/albums/${parent.id}`)
    } catch {
      toast.error('Erro ao agrupar albuns')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.albums.groupDialogTitle}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              {selectedAlbumIds.size} {t.albums.selectedCount}
            </p>
            <div className="space-y-2">
              <Label htmlFor="parentName">{t.albums.parentName}</Label>
              <Input
                id="parentName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Casamento Silva"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t.actions.cancel}
            </Button>
            <Button type="submit" disabled={!name.trim() || isPending}>
              {isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t.common.loading}</>
              ) : (
                t.albums.group
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
