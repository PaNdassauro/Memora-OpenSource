-- Album Countries RPC
-- Run this in Supabase SQL Editor
-- Returns the most common country for each album (from its assets)

CREATE OR REPLACE FUNCTION get_album_countries(p_album_ids UUID[])
RETURNS TABLE(album_id UUID, country TEXT)
LANGUAGE sql STABLE
AS $$
  SELECT DISTINCT ON (aa.album_id)
    aa.album_id,
    a.country
  FROM album_assets aa
  JOIN assets a ON a.id = aa.asset_id
  WHERE aa.album_id = ANY(p_album_ids)
    AND a.country IS NOT NULL
    AND a.is_trashed = FALSE
  ORDER BY aa.album_id, COUNT(*) OVER (PARTITION BY aa.album_id, a.country) DESC
$$;
