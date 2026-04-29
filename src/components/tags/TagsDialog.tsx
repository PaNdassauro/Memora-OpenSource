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
  useAllTags,
  useAddTagToAsset,
  useRemoveTagFromAsset,
} from '@/hooks/useTags'
import { useAsset } from '@/hooks/useAssets'
import { t } from '@/lib/i18n'

interface TagsDialogProps {
  assetId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TagsDialog({ assetId, open, onOpenChange }: TagsDialogProps) {
  const { data: asset } = useAsset(assetId)
  const { data: allTags } = useAllTags()
  const addTagToAsset = useAddTagToAsset()
  const removeTagFromAsset = useRemoveTagFromAsset()

  const [newTag, setNewTag] = useState('')

  const assetTags = asset?.tags || []

  const handleAddTag = async (tag: string) => {
    const trimmedTag = tag.trim().toLowerCase()
    if (!trimmedTag) return
    if (assetTags.includes(trimmedTag)) return

    await addTagToAsset.mutateAsync({ assetId, tag: trimmedTag })
    setNewTag('')
  }

  const handleRemoveTag = async (tag: string) => {
    await removeTagFromAsset.mutateAsync({ assetId, tag })
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAddTag(newTag)
    }
  }

  // Suggestions: tags used in other photos but not in this one
  const suggestions = allTags?.filter(tag => !assetTags.includes(tag)) || []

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
          {/* Current tags */}
          {assetTags.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Tags nesta foto:</p>
              <div className="flex flex-wrap gap-2">
                {assetTags.map((tag) => (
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

          {/* Add new tag */}
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t.tags.addTag}:</p>
            <div className="flex gap-2">
              <Input
                placeholder="Digite uma tag..."
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={handleKeyDown}
                className="flex-1"
              />
              <Button
                size="sm"
                onClick={() => handleAddTag(newTag)}
                disabled={!newTag.trim() || addTagToAsset.isPending}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Sugestões:</p>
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
