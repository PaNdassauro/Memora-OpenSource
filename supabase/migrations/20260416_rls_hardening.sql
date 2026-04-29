-- RLS hardening: close anon-role holes while preserving shared-workspace model.
-- Context: 20260414_shared_workspace.sql + 20260414_per_user_prefs.sql set the
-- intended policies for business tables. This migration fixes the remaining
-- gaps on face-recognition tables (people, faces) and Supabase Storage
-- objects, where policies used USING(true) without a TO authenticated clause
-- and therefore exposed data to the anon role.

-- ----------------------------------------------------------------------------
-- public.people
-- ----------------------------------------------------------------------------
ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all on people" ON public.people;
DROP POLICY IF EXISTS "Users can view own people" ON public.people;
DROP POLICY IF EXISTS "Users can insert own people" ON public.people;
DROP POLICY IF EXISTS "Users can update own people" ON public.people;
DROP POLICY IF EXISTS "Users can delete own people" ON public.people;

CREATE POLICY "Authenticated full access on people"
  ON public.people FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- public.faces
-- ----------------------------------------------------------------------------
ALTER TABLE public.faces ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all on faces" ON public.faces;
DROP POLICY IF EXISTS "Users can view faces on own assets" ON public.faces;
DROP POLICY IF EXISTS "Users can insert faces on own assets" ON public.faces;
DROP POLICY IF EXISTS "Users can update faces on own assets" ON public.faces;
DROP POLICY IF EXISTS "Users can delete faces on own assets" ON public.faces;

CREATE POLICY "Authenticated full access on faces"
  ON public.faces FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- storage.objects — bucket 'assets' (Supabase Storage, local volume)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow all on assets"             ON storage.objects;
DROP POLICY IF EXISTS "Allow public upload to assets"   ON storage.objects;
DROP POLICY IF EXISTS "Allow public read from assets"   ON storage.objects;
DROP POLICY IF EXISTS "Allow public delete from assets" ON storage.objects;

CREATE POLICY "Authenticated upload to assets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'assets');

CREATE POLICY "Authenticated read from assets"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'assets');

CREATE POLICY "Authenticated update on assets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'assets')
  WITH CHECK (bucket_id = 'assets');

CREATE POLICY "Authenticated delete from assets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'assets');

-- ----------------------------------------------------------------------------
-- storage.objects — bucket 'thumbnails'
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow all on thumbnails"             ON storage.objects;
DROP POLICY IF EXISTS "Allow public upload to thumbnails"   ON storage.objects;
DROP POLICY IF EXISTS "Allow public read from thumbnails"   ON storage.objects;
DROP POLICY IF EXISTS "Allow public delete from thumbnails" ON storage.objects;

CREATE POLICY "Authenticated upload to thumbnails"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'thumbnails');

CREATE POLICY "Authenticated read from thumbnails"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'thumbnails');

CREATE POLICY "Authenticated update on thumbnails"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'thumbnails')
  WITH CHECK (bucket_id = 'thumbnails');

CREATE POLICY "Authenticated delete from thumbnails"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'thumbnails');
