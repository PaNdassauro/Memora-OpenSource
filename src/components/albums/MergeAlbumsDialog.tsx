import { useState } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Label } from '@/components/ui/label'
import { useMergeAlbums } from '@/hooks/useAlbums'
import { getAssetUrl, getThumbnailUrl } from '@/lib/storage'
import { FolderHeart, Loader2 } from 'lucide-react'
import { t } from '@/lib/i18n'
import type { DuplicateGroup } from '@/lib/albumUtils'

interface MergeAlbumsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: DuplicateGroup[]
  onSuccess: () => void
}

export function MergeAlbumsDialog({
  open,
  onOpenChange,
  groups,
  onSuccess,
}: MergeAlbumsDialogProps) {
  // For each group, track which album the user wants to keep (default: first = most photos)
  const [targets, setTargets] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const group of groups) {
      initial[group.normalizedName] = group.albums[0].id
    }
    return initial
  })

  const mergeAlbums = useMergeAlbums()

  // Reset targets when groups change
  const currentGroupKeys = groups.map((g) => g.normalizedName).join(',')
  const [lastGroupKeys, setLastGroupKeys] = useState(currentGroupKeys)
  if (currentGroupKeys !== lastGroupKeys) {
    setLastGroupKeys(currentGroupKeys)
    const initial: Record<string, string> = {}
    for (const group of groups) {
      initial[group.normalizedName] = group.albums[0].id
    }
    setTargets(initial)
  }

  const handleMergeAll = async () => {
    try {
      for (const group of groups) {
        const targetId = targets[group.normalizedName]
        const sourceIds = group.albums
          .filter((a) => a.id !== targetId)
          .map((a) => a.id)

        if (sourceIds.length > 0) {
          await mergeAlbums.mutateAsync({
            targetAlbumId: targetId,
            sourceAlbumIds: sourceIds,
          })
        }
      }
      toast.success(t.albums.mergeSuccess)
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error(t.albums.mergeError)
    }
  }

  const totalMerges = groups.reduce((sum, g) => sum + g.albums.length - 1, 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t.albums.mergeDuplicates}</DialogTitle>
          <DialogDescription>{t.albums.mergeDescription}</DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh]">
          <div className="space-y-6 pr-4">
            {groups.map((group) => (
              <div key={group.normalizedName} className="space-y-2">
                <h4 className="text-sm font-medium text-muted-foreground capitalize">
                  {group.normalizedName}
                </h4>
                <RadioGroup
                  value={targets[group.normalizedName]}
                  onValueChange={(value) =>
                    setTargets((prev) => ({
                      ...prev,
                      [group.normalizedName]: value,
                    }))
                  }
                >
                  {group.albums.map((album) => {
                    const coverUrl = album.cover_asset?.thumbnail_path
                      ? getThumbnailUrl(album.cover_asset.thumbnail_path)
                      : album.cover_asset?.file_path
                        ? getAssetUrl(album.cover_asset.file_path)
                        : null

                    return (
                      <Label
                        key={album.id}
                        htmlFor={album.id}
                        className="flex items-center gap-3 rounded-lg border border-white/10 p-3 cursor-pointer hover:bg-white/5 transition-colors data-[state=checked]:border-primary"
                      >
                        <RadioGroupItem value={album.id} id={album.id} />
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-muted">
                          {coverUrl ? (
                            <img
                              src={coverUrl}
                              alt={album.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <FolderHeart className="h-5 w-5 text-muted-foreground/30" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {album.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {album.asset_count ?? 0} {t.albums.photosLabel}
                          </p>
                        </div>
                      </Label>
                    )
                  })}
                </RadioGroup>
              </div>
            ))}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={mergeAlbums.isPending}
          >
            {t.actions.cancel}
          </Button>
          <Button onClick={handleMergeAll} disabled={mergeAlbums.isPending}>
            {mergeAlbums.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            {t.albums.mergeAll} ({totalMerges})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
