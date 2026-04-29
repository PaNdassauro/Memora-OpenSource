-- Add tags to albums (same pattern as assets.tags)
ALTER TABLE albums ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';
