-- ===========================================
-- STORAGE BUCKETS
-- Run this in the Supabase SQL editor (or it is auto-applied by the
-- bundled docker-compose stack).
-- ===========================================

-- Originals bucket. Public so the frontend can render images directly via
-- the storage public URL. Self-hosted Memora is intended for a single
-- user / small trusted team — paths are random UUIDs, not enumerable.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'assets',
  'assets',
  true,
  524288000, -- 500 MB
  ARRAY[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'image/heic', 'image/heif', 'image/tiff', 'image/bmp',
    'video/mp4', 'video/quicktime', 'video/x-msvideo',
    'video/x-matroska', 'video/3gpp', 'video/x-ms-wmv',
    'video/webm', 'application/octet-stream'
  ]
)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

-- Thumbnails bucket — public for fast list rendering.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'thumbnails',
  'thumbnails',
  true,
  10485760, -- 10 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

-- ===========================================
-- POLICIES — authenticated users can read/write both buckets.
-- The frontend always uses the user's JWT, so anonymous traffic cannot
-- mutate storage.
-- ===========================================

DROP POLICY IF EXISTS "Authenticated upload to assets"   ON storage.objects;
DROP POLICY IF EXISTS "Authenticated read from assets"   ON storage.objects;
DROP POLICY IF EXISTS "Authenticated update on assets"   ON storage.objects;
DROP POLICY IF EXISTS "Authenticated delete from assets" ON storage.objects;

CREATE POLICY "Authenticated upload to assets"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'assets');

CREATE POLICY "Authenticated read from assets"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'assets');

CREATE POLICY "Authenticated update on assets"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'assets')
  WITH CHECK (bucket_id = 'assets');

CREATE POLICY "Authenticated delete from assets"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'assets');

DROP POLICY IF EXISTS "Authenticated upload to thumbnails"   ON storage.objects;
DROP POLICY IF EXISTS "Authenticated read from thumbnails"   ON storage.objects;
DROP POLICY IF EXISTS "Authenticated update on thumbnails"   ON storage.objects;
DROP POLICY IF EXISTS "Authenticated delete from thumbnails" ON storage.objects;

CREATE POLICY "Authenticated upload to thumbnails"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'thumbnails');

CREATE POLICY "Authenticated read from thumbnails"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'thumbnails');

CREATE POLICY "Authenticated update on thumbnails"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'thumbnails')
  WITH CHECK (bucket_id = 'thumbnails');

CREATE POLICY "Authenticated delete from thumbnails"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'thumbnails');
