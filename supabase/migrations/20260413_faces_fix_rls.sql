-- Fix RLS for single-user app (no Supabase auth, auth.uid() is always NULL)
-- Drop restrictive policies and replace with permissive ones

-- Drop existing people policies
DROP POLICY IF EXISTS "Users can view own people" ON people;
DROP POLICY IF EXISTS "Users can insert own people" ON people;
DROP POLICY IF EXISTS "Users can update own people" ON people;
DROP POLICY IF EXISTS "Users can delete own people" ON people;

-- Drop existing faces policies
DROP POLICY IF EXISTS "Users can view own faces" ON faces;
DROP POLICY IF EXISTS "Users can insert own faces" ON faces;
DROP POLICY IF EXISTS "Users can update own faces" ON faces;
DROP POLICY IF EXISTS "Users can delete own faces" ON faces;

-- Permissive policies (single-user app, no auth)
CREATE POLICY "Allow all on people" ON people FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on faces" ON faces FOR ALL USING (true) WITH CHECK (true);

-- Remove FK to profiles (user_id '00000000...' may not exist in profiles table)
ALTER TABLE people DROP CONSTRAINT IF EXISTS people_user_id_fkey;
ALTER TABLE people ALTER COLUMN user_id DROP NOT NULL;
