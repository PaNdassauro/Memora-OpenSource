-- Fix 500 on get_album_asset_counts.
-- Previous body returned bigint + SUM(bigint)=numeric, failing the row-type
-- cast. Replaces per-album correlated subqueries with two CTE aggregates and
-- applies explicit ::bigint casts.
--
-- (An earlier draft of this migration also added a partial composite index on
-- public.assets, but EXPLAIN showed idx_assets_taken_at already serves the
-- HomePage query in ~9ms — the bottleneck is wire payload, not the DB plan.)

CREATE OR REPLACE FUNCTION public.get_album_asset_counts(p_album_ids UUID[])
RETURNS TABLE(album_id UUID, asset_count BIGINT)
LANGUAGE sql STABLE
AS $$
  WITH direct_counts AS (
    SELECT aa.album_id, COUNT(*)::bigint AS cnt
    FROM album_assets aa
    JOIN assets ast ON ast.id = aa.asset_id
    WHERE aa.album_id = ANY(p_album_ids) AND ast.is_trashed = FALSE
    GROUP BY aa.album_id
  ),
  child_counts AS (
    SELECT child.parent_album_id AS album_id, COUNT(*)::bigint AS cnt
    FROM albums child
    JOIN album_assets aa ON aa.album_id = child.id
    JOIN assets ast ON ast.id = aa.asset_id
    WHERE child.parent_album_id = ANY(p_album_ids) AND ast.is_trashed = FALSE
    GROUP BY child.parent_album_id
  )
  SELECT
    a.id AS album_id,
    (COALESCE(dc.cnt, 0) + COALESCE(cc.cnt, 0))::bigint AS asset_count
  FROM unnest(p_album_ids) AS a_id
  JOIN albums a ON a.id = a_id
  LEFT JOIN direct_counts dc ON dc.album_id = a.id
  LEFT JOIN child_counts cc ON cc.album_id = a.id;
$$;
