import type { AlbumWithCover } from '@/hooks/useAlbums'

export interface DuplicateGroup {
  normalizedName: string
  albums: AlbumWithCover[]
}

/**
 * Normalizes an album name for duplicate detection:
 * - lowercase
 * - remove accents/diacritics
 * - remove trailing suffixes like (2), (3), - copy, _copy
 * - collapse whitespace and trim
 */
function normalizeAlbumName(name: string): string {
  return (
    name
      // lowercase
      .toLowerCase()
      // remove accents
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      // remove trailing copy suffixes: (2), (3), - copy, _copy, copy 2, etc.
      .replace(/\s*[\-_]?\s*\(?copy\)?\s*\d*\s*$/i, '')
      .replace(/\s*\(\d+\)\s*$/, '')
      .replace(/\s*[\-_]\s*\d+\s*$/, '')
      // collapse whitespace
      .replace(/\s+/g, ' ')
      .trim()
  )
}

/**
 * Finds groups of albums with similar/duplicate names.
 * Returns only groups with 2+ albums.
 */
export function findDuplicateGroups(albums: AlbumWithCover[]): DuplicateGroup[] {
  const groups = new Map<string, AlbumWithCover[]>()

  for (const album of albums) {
    const normalized = normalizeAlbumName(album.name)
    const existing = groups.get(normalized)
    if (existing) {
      existing.push(album)
    } else {
      groups.set(normalized, [album])
    }
  }

  const duplicates: DuplicateGroup[] = []
  for (const [normalizedName, groupAlbums] of groups) {
    if (groupAlbums.length >= 2) {
      // Sort by asset_count descending so the biggest album is first (default target)
      groupAlbums.sort((a, b) => (b.asset_count ?? 0) - (a.asset_count ?? 0))
      duplicates.push({ normalizedName, albums: groupAlbums })
    }
  }

  return duplicates
}
