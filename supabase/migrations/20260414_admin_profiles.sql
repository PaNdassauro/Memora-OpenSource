-- Adds an `is_admin` flag to profiles so that admin-only Edge Functions and
-- pages (face backfill, etc.) can authorise the caller without depending on
-- email-domain heuristics.
--
-- After applying, mark yourself as admin with:
--   UPDATE public.profiles SET is_admin = true WHERE id = '<your auth.users id>';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

-- Make sure the new-user trigger keeps creating a profile for every signup
-- and that it is idempotent (re-running this migration is safe).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
