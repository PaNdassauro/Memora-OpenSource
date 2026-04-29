import { z } from 'zod'

// Asset schemas
export const assetMetadataSchema = z.object({
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  taken_at: z.string().datetime().optional(),
  timezone: z.string().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  camera_make: z.string().optional(),
  camera_model: z.string().optional(),
  lens_model: z.string().optional(),
  focal_length: z.number().positive().optional(),
  aperture: z.number().positive().optional(),
  iso: z.number().positive().int().optional(),
  exposure_time: z.string().optional(),
})

export const createAssetSchema = z.object({
  file_path: z.string().min(1),
  thumbnail_path: z.string().optional(),
  original_filename: z.string().min(1),
  mime_type: z.string().min(1),
  file_size_bytes: z.number().positive(),
  ...assetMetadataSchema.shape,
})

export const updateAssetSchema = z.object({
  is_archived: z.boolean().optional(),
  is_trashed: z.boolean().optional(),
})

// Album schemas
export const createAlbumSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
})

export const updateAlbumSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional(),
  cover_asset_id: z.string().uuid().nullable().optional(),
  asset_order: z.enum(['taken_at_asc', 'taken_at_desc', 'created_at_asc', 'created_at_desc', 'filename_asc', 'filename_desc']).optional(),
})

export const addAssetsToAlbumSchema = z.object({
  album_id: z.string().uuid(),
  asset_ids: z.array(z.string().uuid()).min(1),
})

export const removeAssetsFromAlbumSchema = z.object({
  album_id: z.string().uuid(),
  asset_ids: z.array(z.string().uuid()).min(1),
})

// Tag schemas
export const createTagSchema = z.object({
  name: z.string().min(1).max(50),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
})

export const updateTagSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
})

// Technical sheet schemas
export const vendorSchema = z.object({
  category: z.string().max(100),
  name: z.string().max(200),
  instagram: z.string().max(200).optional(),
})

export const technicalSheetSchema = z.object({
  template_id: z.string().uuid().nullable().optional(),
  event_date: z.string().max(100).optional(),
  producer_name: z.string().max(200).optional(),
  venue: z.string().max(500).optional(),
  bride_name: z.string().max(200).optional(),
  bride_instagram: z.string().max(200).optional(),
  groom_name: z.string().max(200).optional(),
  groom_instagram: z.string().max(200).optional(),
  coordinators: z.string().max(1000).optional(),
  schedule: z.string().max(2000).optional(),
  photographer_name: z.string().max(200).optional(),
  photographer_instagram: z.string().max(200).optional(),
  videographer_name: z.string().max(200).optional(),
  videographer_instagram: z.string().max(200).optional(),
  vendors: z.array(vendorSchema).optional(),
  notes: z.string().max(2000).optional(),
  custom_data: z.record(z.string(), z.unknown()).optional(),
})

// Sheet template schemas
export const templateFieldSchema = z.object({
  key: z.string().min(1).max(100),
  label: z.string().min(1).max(200),
  type: z.enum(['text', 'textarea', 'date', 'instagram', 'vendor-list']),
  placeholder: z.string().max(500).optional(),
})

export const templateSectionSchema = z.object({
  title: z.string().min(1).max(200),
  fields: z.array(templateFieldSchema).min(1),
})

export const sheetTemplateSchema = z.object({
  name: z.string().min(1).max(200),
  sections: z.array(templateSectionSchema).min(1),
})

// People schemas
export const createPersonSchema = z.object({
  name: z.string().min(1).max(200),
})

export const updatePersonSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  cover_face_id: z.string().uuid().nullable().optional(),
})

// Face schemas
export const createFaceSchema = z.object({
  asset_id: z.string().uuid(),
  person_id: z.string().uuid().nullable().optional(),
  descriptor: z.array(z.number()).length(128),
  box_x: z.number().min(0).max(1),
  box_y: z.number().min(0).max(1),
  box_width: z.number().min(0).max(1),
  box_height: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
})

export const assignFaceSchema = z.object({
  face_id: z.string().uuid(),
  person_id: z.string().uuid().nullable(),
})

// Search/filter schemas
export const assetFilterSchema = z.object({
  search: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  isFavorite: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  mimeType: z.string().optional(),
  albumId: z.string().uuid().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
})

export const paginationSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(50),
})

// Type exports
export type AssetMetadata = z.infer<typeof assetMetadataSchema>
export type CreateAsset = z.infer<typeof createAssetSchema>
export type UpdateAsset = z.infer<typeof updateAssetSchema>
export type CreateAlbum = z.infer<typeof createAlbumSchema>
export type UpdateAlbum = z.infer<typeof updateAlbumSchema>
export type AddAssetsToAlbum = z.infer<typeof addAssetsToAlbumSchema>
export type RemoveAssetsFromAlbum = z.infer<typeof removeAssetsFromAlbumSchema>
export type CreateTag = z.infer<typeof createTagSchema>
export type UpdateTag = z.infer<typeof updateTagSchema>
export type AssetFilter = z.infer<typeof assetFilterSchema>
export type Pagination = z.infer<typeof paginationSchema>
export type TechnicalSheetInput = z.infer<typeof technicalSheetSchema>
export type VendorInput = z.infer<typeof vendorSchema>
export type CreatePerson = z.infer<typeof createPersonSchema>
export type UpdatePerson = z.infer<typeof updatePersonSchema>
export type CreateFace = z.infer<typeof createFaceSchema>
export type AssignFace = z.infer<typeof assignFaceSchema>
