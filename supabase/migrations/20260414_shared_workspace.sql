-- Shared workspace: every authenticated user can see and edit everything.
-- The user_id column stays as a "created by" attribute. This is the right
-- default for a single user or a small trusted team. For per-user
-- isolation, skip this migration and keep the policies in schema.sql.
--
-- Apply once in the Supabase SQL editor.

-- PROFILES: todo mundo vê todo mundo; só atualiza o próprio.
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Authenticated can view profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ASSETS
DROP POLICY IF EXISTS "Users can view own assets"   ON public.assets;
DROP POLICY IF EXISTS "Users can insert own assets" ON public.assets;
DROP POLICY IF EXISTS "Users can update own assets" ON public.assets;
DROP POLICY IF EXISTS "Users can delete own assets" ON public.assets;

CREATE POLICY "Authenticated full access on assets"
  ON public.assets FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ALBUMS
DROP POLICY IF EXISTS "Users can view own albums"   ON public.albums;
DROP POLICY IF EXISTS "Users can insert own albums" ON public.albums;
DROP POLICY IF EXISTS "Users can update own albums" ON public.albums;
DROP POLICY IF EXISTS "Users can delete own albums" ON public.albums;

CREATE POLICY "Authenticated full access on albums"
  ON public.albums FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ALBUM_ASSETS
DROP POLICY IF EXISTS "Users can view own album assets"  ON public.album_assets;
DROP POLICY IF EXISTS "Users can insert to own albums"   ON public.album_assets;
DROP POLICY IF EXISTS "Users can delete from own albums" ON public.album_assets;

CREATE POLICY "Authenticated full access on album_assets"
  ON public.album_assets FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- TECHNICAL_SHEETS
DROP POLICY IF EXISTS "Users can view own technical sheets"   ON public.technical_sheets;
DROP POLICY IF EXISTS "Users can insert own technical sheets" ON public.technical_sheets;
DROP POLICY IF EXISTS "Users can update own technical sheets" ON public.technical_sheets;
DROP POLICY IF EXISTS "Users can delete own technical sheets" ON public.technical_sheets;

CREATE POLICY "Authenticated full access on technical_sheets"
  ON public.technical_sheets FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- SHEET_TEMPLATES
DROP POLICY IF EXISTS "Users can view own sheet templates"   ON public.sheet_templates;
DROP POLICY IF EXISTS "Users can insert own sheet templates" ON public.sheet_templates;
DROP POLICY IF EXISTS "Users can update own sheet templates" ON public.sheet_templates;
DROP POLICY IF EXISTS "Users can delete own sheet templates" ON public.sheet_templates;

CREATE POLICY "Authenticated full access on sheet_templates"
  ON public.sheet_templates FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- TAGS
DROP POLICY IF EXISTS "Users can view own tags"   ON public.tags;
DROP POLICY IF EXISTS "Users can insert own tags" ON public.tags;
DROP POLICY IF EXISTS "Users can update own tags" ON public.tags;
DROP POLICY IF EXISTS "Users can delete own tags" ON public.tags;

CREATE POLICY "Authenticated full access on tags"
  ON public.tags FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ASSET_TAGS
DROP POLICY IF EXISTS "Users can view own asset tags"   ON public.asset_tags;
DROP POLICY IF EXISTS "Users can insert own asset tags" ON public.asset_tags;
DROP POLICY IF EXISTS "Users can delete own asset tags" ON public.asset_tags;

CREATE POLICY "Authenticated full access on asset_tags"
  ON public.asset_tags FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
