-- Album favorites (per-user) + album archive (collective, cascades to photos).

-- 1. Per-user favorite albums (espelha user_asset_favorites).
CREATE TABLE IF NOT EXISTS public.user_album_favorites (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  album_id UUID NOT NULL REFERENCES public.albums(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, album_id)
);
CREATE INDEX IF NOT EXISTS idx_uaf_album      ON public.user_album_favorites(album_id);
CREATE INDEX IF NOT EXISTS idx_uaf_album_user ON public.user_album_favorites(user_id, created_at DESC);

ALTER TABLE public.user_album_favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own album favorites"   ON public.user_album_favorites;
CREATE POLICY "Users view own album favorites"
  ON public.user_album_favorites FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own album favorites" ON public.user_album_favorites;
CREATE POLICY "Users insert own album favorites"
  ON public.user_album_favorites FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own album favorites" ON public.user_album_favorites;
CREATE POLICY "Users delete own album favorites"
  ON public.user_album_favorites FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 2. Coletivo: is_archived em albums.
ALTER TABLE public.albums
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_albums_is_archived
  ON public.albums(is_archived) WHERE is_archived = TRUE;

-- 3. RPC atômica pra arquivar/desarquivar álbum + cascata pras fotos
-- (direct + sub-albums). Evita batch loop no client e statement_timeout
-- em álbuns grandes (single transaction).
CREATE OR REPLACE FUNCTION public.set_album_archived(
  p_album_id UUID,
  p_archived BOOLEAN
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  UPDATE public.albums SET is_archived = p_archived WHERE id = p_album_id;

  UPDATE public.assets
  SET is_archived = p_archived
  WHERE id IN (
    SELECT aa.asset_id
    FROM public.album_assets aa
    WHERE aa.album_id = p_album_id
       OR aa.album_id IN (
         SELECT id FROM public.albums WHERE parent_album_id = p_album_id
       )
  );
END;
$$;
