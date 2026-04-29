-- Adds album-scoped variants of the pending-face-assets helpers so the
-- "Analisar rostos do álbum" UI action can filter and page through
-- only the photos belonging to a given album (including sub-albums).

CREATE OR REPLACE FUNCTION public.pending_face_assets_in_album(
  p_album_id UUID,
  p_limit    INT DEFAULT 50
)
RETURNS TABLE (id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id
  FROM public.assets a
  JOIN public.album_assets aa ON aa.asset_id = a.id
  WHERE aa.album_id = p_album_id
    AND a.mime_type LIKE 'image/%'
    AND a.is_trashed = false
    AND NOT EXISTS (
      SELECT 1 FROM public.asset_faces af WHERE af.asset_id = a.id
    )
  ORDER BY a.created_at DESC
  LIMIT p_limit;
$$;

CREATE OR REPLACE FUNCTION public.pending_face_assets_in_album_count(
  p_album_id UUID
)
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)
  FROM public.assets a
  JOIN public.album_assets aa ON aa.asset_id = a.id
  WHERE aa.album_id = p_album_id
    AND a.mime_type LIKE 'image/%'
    AND a.is_trashed = false
    AND NOT EXISTS (
      SELECT 1 FROM public.asset_faces af WHERE af.asset_id = a.id
    );
$$;

GRANT EXECUTE ON FUNCTION public.pending_face_assets_in_album(UUID, INT)   TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pending_face_assets_in_album_count(UUID)  TO authenticated, service_role;
