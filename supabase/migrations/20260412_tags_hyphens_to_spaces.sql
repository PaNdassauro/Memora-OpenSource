-- Replace hyphens with spaces in all asset tags
-- Run this in Supabase SQL Editor

UPDATE assets
SET tags = (
  SELECT array_agg(replace(tag, '-', ' '))
  FROM unnest(tags) AS tag
)
WHERE tags IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM unnest(tags) AS t WHERE t LIKE '%-%'
  );
