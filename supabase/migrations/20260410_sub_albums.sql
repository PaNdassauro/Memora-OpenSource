-- Sub-Albums Migration
-- Run this in Supabase SQL Editor

-- 1. Add parent_album_id column (self-referencing FK)
ALTER TABLE albums
  ADD COLUMN IF NOT EXISTS parent_album_id UUID REFERENCES albums(id) ON DELETE CASCADE;

-- 2. Index for fast child lookups
CREATE INDEX IF NOT EXISTS idx_albums_parent_album_id ON albums(parent_album_id);

-- 3. Update asset counts RPC to aggregate children into parent.
-- NOTE: superseded by 20260416_perf_photos_tab.sql (explicit ::bigint casts +
-- CTEs to avoid per-album correlated subqueries). Kept here as reference.
CREATE OR REPLACE FUNCTION get_album_asset_counts(p_album_ids UUID[])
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
