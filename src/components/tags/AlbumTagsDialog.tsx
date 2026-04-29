import { useState } from 'react'
import { Tag, Plus, X } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  useAllAlbumTags,
  useAddTagToAlbum,
  useRemoveTagFromAlbum,
} from '@/hooks/useAlbumTags'
import { useAlbum } from '@/hooks/useAlbums'
import { t } from '@/lib/i18n'

interface AlbumTagsDialogProps {
  albumId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AlbumTagsDialog({ albumId, open, onOpenChange }: AlbumTagsDialogProps) {
  const { data: album } = useAlbum(albumId)
  const { data: allTags } = useAllAlbumTags()
  const addTag = useAddTagToAlbum()
  const removeTag = useRemoveTagFromAlbum()

  const [newTag, setNewTag] = useState('')

  const albumTags: string[] = album?.tags || []

  const handleAddTag = async (tag: string) => {
    const trimmed = tag.trim().toLowerCase()
    if (!trimmed || albumTags.includes(trimmed)) return
    await addTag.mutateAsync({ albumId, tag: trimmed })
    setNewTag('')
  }

  const handleRemoveTag = async (tag: string) => {
    await removeTag.mutateAsync({ albumId, tag })
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAddTag(newTag)
    }
  }

  const suggestions = allTags?.filter(tag => !albumTags.includes(tag)) || []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="h-5 w-5" />
            {t.tags.title}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {albumTags.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{t.albumTags.current}:</p>
              <div className="flex flex-wrap gap-2">
                {albumTags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="cursor-pointer hover:bg-destructive/20"
                    onClick={() => handleRemoveTag(tag)}
                  >
                    {tag}
                    <X className="ml-1 h-3 w-3" />
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t.tags.addTag}:</p>
            <div className="flex gap-2">
              <Input
                placeholder={t.albumTags.placeholder}
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={handleKeyDown}
                className="flex-1"
              />
              <Button
                size="sm"
                onClick={() => handleAddTag(newTag)}
                disabled={!newTag.trim() || addTag.isPending}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {suggestions.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{t.albumTags.suggestions}:</p>
              <ScrollArea className="max-h-[120px]">
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((tag) => (
                    <Badge
                      key={tag}
                      variant="outline"
                      className="cursor-pointer hover:bg-accent"
                      onClick={() => handleAddTag(tag)}
                    >
                      <Plus className="mr-1 h-3 w-3" />
                      {tag}
                    </Badge>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
