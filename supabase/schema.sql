-- Memora Database Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- PROFILES TABLE (extends auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  storage_quota_bytes BIGINT DEFAULT 10737418240, -- 10GB default
  theme TEXT DEFAULT 'dark' CHECK (theme IN ('light', 'dark', 'system')),
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Backwards-compat: ensure column exists when re-running on a pre-existing DB.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- ASSETS TABLE (photos/videos)
-- ============================================
CREATE TABLE IF NOT EXISTS assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  thumbnail_path TEXT,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  width INT,
  height INT,
  duration_seconds DECIMAL(10, 2), -- Video duration
  file_hash TEXT,                   -- SHA-256 hash for duplicate detection
  -- EXIF metadata
  taken_at TIMESTAMPTZ,
  timezone TEXT,
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  city TEXT,
  country TEXT,
  camera_make TEXT,
  camera_model TEXT,
  lens_model TEXT,
  focal_length DECIMAL(6, 2),
  aperture DECIMAL(4, 2),
  iso INT,
  exposure_time TEXT,
  -- Organization (favoritos ficam em user_asset_favorites, per-user)
  is_archived BOOLEAN DEFAULT FALSE,
  is_trashed BOOLEAN DEFAULT FALSE,
  trashed_at TIMESTAMPTZ,
  -- AI-generated content
  ai_description TEXT,
  ai_processed_at TIMESTAMPTZ,
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for common queries
CREATE INDEX IF NOT EXISTS idx_assets_user_id ON assets(user_id);
CREATE INDEX IF NOT EXISTS idx_assets_taken_at ON assets(taken_at DESC);
CREATE INDEX IF NOT EXISTS idx_assets_created_at ON assets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assets_is_archived ON assets(user_id, is_archived) WHERE is_archived = TRUE;
CREATE INDEX IF NOT EXISTS idx_assets_is_trashed ON assets(user_id, is_trashed) WHERE is_trashed = TRUE;
CREATE INDEX IF NOT EXISTS idx_assets_file_hash ON assets(user_id, file_hash);

-- ============================================
-- ALBUMS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  parent_album_id UUID REFERENCES albums(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  cover_asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
  asset_order TEXT DEFAULT 'taken_at_desc',
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_albums_user_id ON albums(user_id);
CREATE INDEX IF NOT EXISTS idx_albums_parent_album_id ON albums(parent_album_id);

-- ============================================
-- ALBUM_ASSETS TABLE (junction table)
-- ============================================
CREATE TABLE IF NOT EXISTS album_assets (
  album_id UUID NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (album_id, asset_id)
);

CREATE INDEX IF NOT EXISTS idx_album_assets_album_id ON album_assets(album_id);
CREATE INDEX IF NOT EXISTS idx_album_assets_asset_id ON album_assets(asset_id);

-- ============================================
-- SHEET TEMPLATES TABLE (referenced by technical_sheets below)
-- ============================================
CREATE TABLE IF NOT EXISTS sheet_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sections JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_sheet_templates_user_id ON sheet_templates(user_id);

-- ============================================
-- TECHNICAL SHEETS TABLE (1:1 with albums)
-- ============================================
CREATE TABLE IF NOT EXISTS technical_sheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id UUID NOT NULL UNIQUE REFERENCES albums(id) ON DELETE CASCADE,
  event_date TEXT,
  producer_name TEXT,
  venue TEXT,
  bride_name TEXT,
  bride_instagram TEXT,
  groom_name TEXT,
  groom_instagram TEXT,
  coordinators TEXT,
  schedule TEXT,
  photographer_name TEXT,
  photographer_instagram TEXT,
  videographer_name TEXT,
  videographer_instagram TEXT,
  vendors JSONB DEFAULT '[]',
  notes TEXT,
  template_id UUID REFERENCES sheet_templates(id) ON DELETE SET NULL,
  custom_data JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PEOPLE TABLE (named individuals for face recognition)
-- ============================================
CREATE TABLE IF NOT EXISTS people (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cover_face_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_people_user_id ON people(user_id);

-- ============================================
-- FACES TABLE (individual face detections)
-- ============================================
CREATE TABLE IF NOT EXISTS faces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  person_id UUID REFERENCES people(id) ON DELETE SET NULL,
  descriptor FLOAT8[] NOT NULL,
  box_x FLOAT NOT NULL,
  box_y FLOAT NOT NULL,
  box_width FLOAT NOT NULL,
  box_height FLOAT NOT NULL,
  confidence FLOAT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_faces_asset_id ON faces(asset_id);
CREATE INDEX IF NOT EXISTS idx_faces_person_id ON faces(person_id);

ALTER TABLE people
  ADD CONSTRAINT fk_people_cover_face
  FOREIGN KEY (cover_face_id) REFERENCES faces(id) ON DELETE SET NULL;

-- ============================================
-- TAGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT,
  UNIQUE(user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_tags_user_id ON tags(user_id);

-- ============================================
-- ASSET_TAGS TABLE (junction table)
-- ============================================
CREATE TABLE IF NOT EXISTS asset_tags (
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (asset_id, tag_id)
);

-- ============================================
-- USER_ASSET_FAVORITES TABLE (per-user favorites)
-- ============================================
CREATE TABLE IF NOT EXISTS user_asset_favorites (
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, asset_id)
);

CREATE INDEX IF NOT EXISTS idx_uaf_asset ON user_asset_favorites(asset_id);
CREATE INDEX IF NOT EXISTS idx_uaf_user ON user_asset_favorites(user_id, created_at DESC);

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE album_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE people ENABLE ROW LEVEL SECURITY;
ALTER TABLE faces ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_tags ENABLE ROW LEVEL SECURITY;

-- Profiles: users can only access their own profile
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- Assets: users can only access their own assets
CREATE POLICY "Users can view own assets"
  ON assets FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own assets"
  ON assets FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own assets"
  ON assets FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own assets"
  ON assets FOR DELETE
  USING (auth.uid() = user_id);

-- Albums: users can only access their own albums
CREATE POLICY "Users can view own albums"
  ON albums FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own albums"
  ON albums FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own albums"
  ON albums FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own albums"
  ON albums FOR DELETE
  USING (auth.uid() = user_id);

-- Album assets: users can manage assets in their albums
CREATE POLICY "Users can view own album assets"
  ON album_assets FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM albums WHERE albums.id = album_assets.album_id AND albums.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert to own albums"
  ON album_assets FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM albums WHERE albums.id = album_assets.album_id AND albums.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete from own albums"
  ON album_assets FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM albums WHERE albums.id = album_assets.album_id AND albums.user_id = auth.uid()
    )
  );

-- Technical sheets: users can manage sheets for their own albums
ALTER TABLE technical_sheets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own technical sheets"
  ON technical_sheets FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM albums WHERE albums.id = technical_sheets.album_id AND albums.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own technical sheets"
  ON technical_sheets FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM albums WHERE albums.id = technical_sheets.album_id AND albums.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own technical sheets"
  ON technical_sheets FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM albums WHERE albums.id = technical_sheets.album_id AND albums.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own technical sheets"
  ON technical_sheets FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM albums WHERE albums.id = technical_sheets.album_id AND albums.user_id = auth.uid()
    )
  );

-- Sheet templates: users can only access their own templates
ALTER TABLE sheet_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own sheet templates"
  ON sheet_templates FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own sheet templates"
  ON sheet_templates FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own sheet templates"
  ON sheet_templates FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own sheet templates"
  ON sheet_templates FOR DELETE
  USING (auth.uid() = user_id);

-- People & Faces: permissive policies (single-user app, no Supabase auth)
CREATE POLICY "Allow all on people" ON people FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on faces" ON faces FOR ALL USING (true) WITH CHECK (true);

-- Tags: users can only access their own tags
CREATE POLICY "Users can view own tags"
  ON tags FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own tags"
  ON tags FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own tags"
  ON tags FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own tags"
  ON tags FOR DELETE
  USING (auth.uid() = user_id);

-- Asset tags: users can manage tags on their assets
CREATE POLICY "Users can view own asset tags"
  ON asset_tags FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM assets WHERE assets.id = asset_tags.asset_id AND assets.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own asset tags"
  ON asset_tags FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM assets WHERE assets.id = asset_tags.asset_id AND assets.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own asset tags"
  ON asset_tags FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM assets WHERE assets.id = asset_tags.asset_id AND assets.user_id = auth.uid()
    )
  );

-- ============================================
-- STORAGE BUCKETS
-- ============================================
-- Run these in the Supabase dashboard under Storage

-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('assets', 'assets', false);

-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('thumbnails', 'thumbnails', true);

-- Storage policies (run in SQL editor):
-- CREATE POLICY "Users can upload own assets"
-- ON storage.objects FOR INSERT
-- WITH CHECK (bucket_id = 'assets' AND auth.uid()::text = (storage.foldername(name))[1]);

-- CREATE POLICY "Users can view own assets"
-- ON storage.objects FOR SELECT
-- USING (bucket_id = 'assets' AND auth.uid()::text = (storage.foldername(name))[1]);

-- CREATE POLICY "Users can delete own assets"
-- ON storage.objects FOR DELETE
-- USING (bucket_id = 'assets' AND auth.uid()::text = (storage.foldername(name))[1]);

-- CREATE POLICY "Anyone can view thumbnails"
-- ON storage.objects FOR SELECT
-- USING (bucket_id = 'thumbnails');

-- CREATE POLICY "Users can upload own thumbnails"
-- ON storage.objects FOR INSERT
-- WITH CHECK (bucket_id = 'thumbnails' AND auth.uid()::text = (storage.foldername(name))[1]);
