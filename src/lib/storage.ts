import { supabase } from '@/lib/supabase'

// All photo uploads/downloads go through Supabase Storage. In a fully
// self-hosted deployment, Supabase Storage uses the local filesystem of
// the storage-api container.

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string

// Optional public URL overrides — useful when a CDN or reverse proxy sits
// in front of the storage service. If unset, we derive the URL from the
// Supabase public-object endpoint.
const ASSETS_URL_OVERRIDE = import.meta.env.VITE_ASSETS_URL as string | undefined
const THUMBNAILS_URL_OVERRIDE = import.meta.env.VITE_THUMBNAILS_URL as string | undefined

function publicBucketUrl(bucket: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}`
}

const ASSETS_URL = ASSETS_URL_OVERRIDE ?? publicBucketUrl('assets')
const THUMBNAILS_URL = THUMBNAILS_URL_OVERRIDE ?? publicBucketUrl('thumbnails')

export function getAssetUrl(path: string): string {
  return `${ASSETS_URL}/${path}`
}

export function getThumbnailUrl(path: string): string {
  return `${THUMBNAILS_URL}/${path}`
}

export async function uploadAsset(
  key: string,
  file: File | Blob,
  bucket: 'assets' | 'thumbnails',
  contentType: string
): Promise<void> {
  const { error } = await supabase.storage.from(bucket).upload(key, file, {
    contentType,
    upsert: false,
  })
  if (error) throw new Error(`Upload to ${bucket} failed: ${error.message}`)
}

export async function deleteAssets(
  keys: string[],
  bucket: 'assets' | 'thumbnails'
): Promise<void> {
  if (keys.length === 0) return
  const { error } = await supabase.storage.from(bucket).remove(keys)
  if (error) {
    console.error(`[storage] delete from ${bucket} failed:`, error.message)
    throw new Error(error.message)
  }
}

// Backwards-compatible aliases — the codebase historically used B2-flavored
// names. Keep them so the diff stays small.
export const uploadToB2 = uploadAsset
export const deleteFromB2 = deleteAssets
