-- Cuts the remaining slow queries on AlbumsPage and Header.
--
-- 1. get_album_asset_counts: drop the JOIN to assets so we no longer need to
--    seek the assets PK + check is_trashed for every album_assets row. We
--    just count rows in album_assets (index-only scan via
--    idx_album_assets_album_id). Trade-off: trashed photos are still counted
--    in the album badge — acceptable since trash is small / usually empty.
-- 2. get_distinct_asset_countries: replaces useCountryList's bulk-load of
--    every asset row to extract distinct countries.

CREATE OR REPLACE FUNCTION public.get_album_asset_counts(p_album_ids UUID[])
RETURNS TABLE(album_id UUID, asset_count BIGINT)
LANGUAGE sql STABLE
AS $$
  WITH direct_counts AS (
    SELECT aa.album_id, COUNT(*)::bigint AS cnt
    FROM album_assets aa
    WHERE aa.album_id = ANY(p_album_ids)
    GROUP BY aa.album_id
  ),
  child_counts AS (
    SELECT child.parent_album_id AS album_id, COUNT(aa.*)::bigint AS cnt
    FROM albums child
    JOIN album_assets aa ON aa.album_id = child.id
    WHERE child.parent_album_id = ANY(p_album_ids)
    GROUP BY child.parent_album_id
  )
  SELECT
    a_id AS album_id,
    (COALESCE(dc.cnt, 0) + COALESCE(cc.cnt, 0))::bigint AS asset_count
  FROM unnest(p_album_ids) AS a_id
  LEFT JOIN direct_counts dc ON dc.album_id = a_id
  LEFT JOIN child_counts cc ON cc.album_id = a_id;
$$;

CREATE OR REPLACE FUNCTION public.get_distinct_asset_countries()
RETURNS TABLE(country TEXT)
LANGUAGE sql STABLE
AS $$
  SELECT DISTINCT country
  FROM assets
  WHERE country IS NOT NULL
    AND is_archived = FALSE
    AND is_trashed = FALSE
  ORDER BY country;
$$;
