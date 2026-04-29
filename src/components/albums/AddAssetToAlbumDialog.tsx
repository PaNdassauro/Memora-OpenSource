import { AddSelectedToAlbumDialog } from '@/components/assets/AddSelectedToAlbumDialog'

interface AddAssetToAlbumDialogProps {
  assetId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Simple wrapper around AddSelectedToAlbumDialog for adding a single asset
 * Used by the context menu in AssetCard
 */
export function AddAssetToAlbumDialog({
  assetId,
  open,
  onOpenChange,
}: AddAssetToAlbumDialogProps) {
  if (!assetId) return null

  return (
    <AddSelectedToAlbumDialog
      open={open}
      onOpenChange={onOpenChange}
      assetIds={[assetId]}
    />
  )
}
