-- RPC: people_in_album
-- Returns the people that appear in at least one photo of the given album,
-- ordered by how many photos in that album they appear in.
-- Includes cover face metadata so the UI can render a cropped thumbnail.

CREATE OR REPLACE FUNCTION public.people_in_album(p_album_id UUID)
RETURNS TABLE (
  id               UUID,
  name             TEXT,
  album_face_count BIGINT,
  cover_face_id    UUID,
  cover_bbox_x     NUMERIC,
  cover_bbox_y     NUMERIC,
  cover_bbox_w     NUMERIC,
  cover_bbox_h     NUMERIC,
  cover_asset_id   UUID,
  cover_thumbnail_path TEXT,
  cover_file_path  TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH per_person AS (
    SELECT af.person_id, COUNT(*) AS c
    FROM public.asset_faces af
    JOIN public.album_assets aa ON aa.asset_id = af.asset_id
    WHERE aa.album_id = p_album_id
      AND af.person_id IS NOT NULL
    GROUP BY af.person_id
  )
  SELECT
    p.id,
    p.name,
    pp.c AS album_face_count,
    cover.id                AS cover_face_id,
    cover.bbox_x            AS cover_bbox_x,
    cover.bbox_y            AS cover_bbox_y,
    cover.bbox_w            AS cover_bbox_w,
    cover.bbox_h            AS cover_bbox_h,
    ca.id                   AS cover_asset_id,
    ca.thumbnail_path       AS cover_thumbnail_path,
    ca.file_path            AS cover_file_path
  FROM per_person pp
  JOIN public.people p ON p.id = pp.person_id
  LEFT JOIN public.asset_faces cover ON cover.id = p.cover_face_id
  LEFT JOIN public.assets ca ON ca.id = cover.asset_id
  WHERE p.is_hidden = false
  ORDER BY pp.c DESC, p.name ASC;
$$;

GRANT EXECUTE ON FUNCTION public.people_in_album(UUID) TO authenticated, service_role;
