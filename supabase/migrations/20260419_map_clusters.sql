-- Server-side aggregation for /map. Returns one row per (rounded lat, rounded
-- lng) bucket — count + a representative photo. Caller picks the precision
-- based on current zoom (see precisionForZoom in MapPage).

CREATE OR REPLACE FUNCTION public.get_geo_clusters(p_precision INT DEFAULT 1)
RETURNS TABLE(
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  photo_count BIGINT,
  sample_thumbnail TEXT,
  sample_id UUID,
  country TEXT,
  city TEXT
)
LANGUAGE sql STABLE
AS $$
  WITH bucketed AS (
    SELECT
      ROUND(latitude::numeric, p_precision)::float8 AS bucket_lat,
      ROUND(longitude::numeric, p_precision)::float8 AS bucket_lng,
      id, thumbnail_path, country, city, taken_at
    FROM public.assets
    WHERE latitude IS NOT NULL
      AND longitude IS NOT NULL
      AND is_archived = FALSE
      AND is_trashed  = FALSE
  ),
  agg AS (
    SELECT bucket_lat, bucket_lng, COUNT(*)::bigint AS photo_count
    FROM bucketed
    GROUP BY bucket_lat, bucket_lng
  ),
  -- Representative photo per bucket: most-recent one we can find.
  sample AS (
    SELECT DISTINCT ON (bucket_lat, bucket_lng)
      bucket_lat, bucket_lng, id, thumbnail_path, country, city
    FROM bucketed
    ORDER BY bucket_lat, bucket_lng, taken_at DESC NULLS LAST, id
  )
  SELECT
    a.bucket_lat AS lat,
    a.bucket_lng AS lng,
    a.photo_count,
    s.thumbnail_path AS sample_thumbnail,
    s.id  AS sample_id,
    s.country,
    s.city
  FROM agg a
  JOIN sample s
    ON s.bucket_lat = a.bucket_lat
   AND s.bucket_lng = a.bucket_lng
  ORDER BY a.photo_count DESC;
$$;
