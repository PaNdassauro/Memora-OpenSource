export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string | null
          avatar_url: string | null
          storage_quota_bytes: number
          theme: 'light' | 'dark' | 'system' | null
          is_admin: boolean
          created_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          avatar_url?: string | null
          storage_quota_bytes?: number
          theme?: 'light' | 'dark' | 'system' | null
          is_admin?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          avatar_url?: string | null
          storage_quota_bytes?: number
          theme?: 'light' | 'dark' | 'system' | null
          is_admin?: boolean
          created_at?: string
        }
        Relationships: []
      }
      assets: {
        Row: {
          id: string
          user_id: string
          file_path: string
          thumbnail_path: string | null
          original_filename: string
          mime_type: string
          file_size_bytes: number
          width: number | null
          height: number | null
          duration_seconds: number | null
          file_hash: string | null
          taken_at: string | null
          timezone: string | null
          latitude: number | null
          longitude: number | null
          city: string | null
          country: string | null
          camera_make: string | null
          camera_model: string | null
          lens_model: string | null
          focal_length: number | null
          aperture: number | null
          iso: number | null
          exposure_time: string | null
          is_archived: boolean
          is_trashed: boolean
          trashed_at: string | null
          tags: string[] | null
          ai_description: string | null
          ai_processed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          file_path: string
          thumbnail_path?: string | null
          original_filename: string
          mime_type: string
          file_size_bytes: number
          width?: number | null
          height?: number | null
          duration_seconds?: number | null
          file_hash?: string | null
          taken_at?: string | null
          timezone?: string | null
          latitude?: number | null
          longitude?: number | null
          city?: string | null
          country?: string | null
          camera_make?: string | null
          camera_model?: string | null
          lens_model?: string | null
          focal_length?: number | null
          aperture?: number | null
          iso?: number | null
          exposure_time?: string | null
          is_archived?: boolean
          is_trashed?: boolean
          trashed_at?: string | null
          tags?: string[] | null
          ai_description?: string | null
          ai_processed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          file_path?: string
          thumbnail_path?: string | null
          original_filename?: string
          mime_type?: string
          file_size_bytes?: number
          width?: number | null
          height?: number | null
          duration_seconds?: number | null
          file_hash?: string | null
          taken_at?: string | null
          timezone?: string | null
          latitude?: number | null
          longitude?: number | null
          city?: string | null
          country?: string | null
          camera_make?: string | null
          camera_model?: string | null
          lens_model?: string | null
          focal_length?: number | null
          aperture?: number | null
          iso?: number | null
          exposure_time?: string | null
          is_archived?: boolean
          is_trashed?: boolean
          trashed_at?: string | null
          tags?: string[] | null
          ai_description?: string | null
          ai_processed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assets_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      albums: {
        Row: {
          id: string
          user_id: string
          parent_album_id: string | null
          name: string
          description: string | null
          cover_asset_id: string | null
          asset_order: string
          tags: string[] | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          parent_album_id?: string | null
          name: string
          description?: string | null
          cover_asset_id?: string | null
          asset_order?: string
          tags?: string[] | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          parent_album_id?: string | null
          name?: string
          description?: string | null
          cover_asset_id?: string | null
          asset_order?: string
          tags?: string[] | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "albums_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "albums_cover_asset_id_fkey"
            columns: ["cover_asset_id"]
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "albums_parent_album_id_fkey"
            columns: ["parent_album_id"]
            referencedRelation: "albums"
            referencedColumns: ["id"]
          }
        ]
      }
      album_assets: {
        Row: {
          album_id: string
          asset_id: string
          added_at: string
        }
        Insert: {
          album_id: string
          asset_id: string
          added_at?: string
        }
        Update: {
          album_id?: string
          asset_id?: string
          added_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "album_assets_album_id_fkey"
            columns: ["album_id"]
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "album_assets_asset_id_fkey"
            columns: ["asset_id"]
            referencedRelation: "assets"
            referencedColumns: ["id"]
          }
        ]
      }
      tags: {
        Row: {
          id: string
          user_id: string
          name: string
          color: string | null
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          color?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          color?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tags_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      technical_sheets: {
        Row: {
          id: string
          album_id: string
          template_id: string | null
          event_date: string | null
          producer_name: string | null
          venue: string | null
          bride_name: string | null
          bride_instagram: string | null
          groom_name: string | null
          groom_instagram: string | null
          coordinators: string | null
          schedule: string | null
          photographer_name: string | null
          photographer_instagram: string | null
          videographer_name: string | null
          videographer_instagram: string | null
          vendors: Json
          notes: string | null
          custom_data: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          album_id: string
          template_id?: string | null
          event_date?: string | null
          producer_name?: string | null
          venue?: string | null
          bride_name?: string | null
          bride_instagram?: string | null
          groom_name?: string | null
          groom_instagram?: string | null
          coordinators?: string | null
          schedule?: string | null
          photographer_name?: string | null
          photographer_instagram?: string | null
          videographer_name?: string | null
          videographer_instagram?: string | null
          vendors?: Json
          notes?: string | null
          custom_data?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          album_id?: string
          template_id?: string | null
          event_date?: string | null
          producer_name?: string | null
          venue?: string | null
          bride_name?: string | null
          bride_instagram?: string | null
          groom_name?: string | null
          groom_instagram?: string | null
          coordinators?: string | null
          schedule?: string | null
          photographer_name?: string | null
          photographer_instagram?: string | null
          videographer_name?: string | null
          videographer_instagram?: string | null
          vendors?: Json
          notes?: string | null
          custom_data?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "technical_sheets_album_id_fkey"
            columns: ["album_id"]
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "technical_sheets_template_id_fkey"
            columns: ["template_id"]
            referencedRelation: "sheet_templates"
            referencedColumns: ["id"]
          }
        ]
      }
      sheet_templates: {
        Row: {
          id: string
          user_id: string
          name: string
          sections: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          sections?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          sections?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sheet_templates_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      people: {
        Row: {
          id: string
          user_id: string
          name: string
          cover_face_id: string | null
          face_count: number
          is_hidden: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          cover_face_id?: string | null
          face_count?: number
          is_hidden?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          cover_face_id?: string | null
          face_count?: number
          is_hidden?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_people_cover_face"
            columns: ["cover_face_id"]
            referencedRelation: "asset_faces"
            referencedColumns: ["id"]
          }
        ]
      }
      asset_faces: {
        Row: {
          id: string
          asset_id: string
          person_id: string | null
          bbox_x: number
          bbox_y: number
          bbox_w: number
          bbox_h: number
          score: number
          source_type: 'ml' | 'manual'
          created_at: string
        }
        Insert: {
          id?: string
          asset_id: string
          person_id?: string | null
          bbox_x: number
          bbox_y: number
          bbox_w: number
          bbox_h: number
          score: number
          source_type?: 'ml' | 'manual'
          created_at?: string
        }
        Update: {
          id?: string
          asset_id?: string
          person_id?: string | null
          bbox_x?: number
          bbox_y?: number
          bbox_w?: number
          bbox_h?: number
          score?: number
          source_type?: 'ml' | 'manual'
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "asset_faces_asset_id_fkey"
            columns: ["asset_id"]
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_faces_person_id_fkey"
            columns: ["person_id"]
            referencedRelation: "people"
            referencedColumns: ["id"]
          }
        ]
      }
      face_embeddings: {
        Row: {
          face_id: string
          embedding: string
        }
        Insert: {
          face_id: string
          embedding: string
        }
        Update: {
          face_id?: string
          embedding?: string
        }
        Relationships: [
          {
            foreignKeyName: "face_embeddings_face_id_fkey"
            columns: ["face_id"]
            referencedRelation: "asset_faces"
            referencedColumns: ["id"]
          }
        ]
      }
      user_asset_favorites: {
        Row: {
          user_id: string
          asset_id: string
          created_at: string
        }
        Insert: {
          user_id: string
          asset_id: string
          created_at?: string
        }
        Update: {
          user_id?: string
          asset_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_asset_favorites_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_asset_favorites_asset_id_fkey"
            columns: ["asset_id"]
            referencedRelation: "assets"
            referencedColumns: ["id"]
          }
        ]
      }
      asset_tags: {
        Row: {
          asset_id: string
          tag_id: string
        }
        Insert: {
          asset_id: string
          tag_id: string
        }
        Update: {
          asset_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "asset_tags_asset_id_fkey"
            columns: ["asset_id"]
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_tags_tag_id_fkey"
            columns: ["tag_id"]
            referencedRelation: "tags"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_face_to_person: {
        Args: { p_face_id: string; p_max_distance?: number; p_min_faces?: number }
        Returns: string | null
      }
      reassign_orphan_faces: {
        Args: { p_max_distance?: number; p_min_faces?: number; p_limit?: number }
        Returns: number
      }
      merge_people: {
        Args: { p_source_id: string; p_target_id: string }
        Returns: number
      }
      unassign_face: {
        Args: { p_face_id: string }
        Returns: void
      }
      pending_face_assets: {
        Args: { p_limit?: number }
        Returns: { id: string }[]
      }
      pending_face_assets_count: {
        Args: Record<string, never>
        Returns: number
      }
      pending_face_assets_in_album: {
        Args: { p_album_id: string; p_limit?: number }
        Returns: { id: string }[]
      }
      pending_face_assets_in_album_count: {
        Args: { p_album_id: string }
        Returns: number
      }
      people_in_album: {
        Args: { p_album_id: string }
        Returns: {
          id: string
          name: string
          album_face_count: number
          cover_face_id: string | null
          cover_bbox_x: number | null
          cover_bbox_y: number | null
          cover_bbox_w: number | null
          cover_bbox_h: number | null
          cover_asset_id: string | null
          cover_thumbnail_path: string | null
          cover_file_path: string | null
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

// Helper types
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type InsertTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert']
export type UpdateTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update']

// Convenience types
export type Profile = Tables<'profiles'>
export type Asset = Tables<'assets'>
export type Album = Tables<'albums'>
export type AlbumAsset = Tables<'album_assets'>
export type Tag = Tables<'tags'>
export type AssetTag = Tables<'asset_tags'>
export type TechnicalSheet = Tables<'technical_sheets'>
export type SheetTemplate = Tables<'sheet_templates'>
export type Person = Tables<'people'>
export type AssetFace = Tables<'asset_faces'>
export type FaceEmbedding = Tables<'face_embeddings'>

export interface Vendor {
  category: string
  name: string
  instagram?: string
}
