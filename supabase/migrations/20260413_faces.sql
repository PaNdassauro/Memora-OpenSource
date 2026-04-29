-- Face recognition: people and faces tables

-- ============================================
-- PEOPLE TABLE (named individuals)
-- ============================================
CREATE TABLE IF NOT EXISTS people (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cover_face_id UUID,  -- FK added after faces table
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_people_user_id ON people(user_id);

-- ============================================
-- FACES TABLE (individual face detections)
-- ============================================
CREATE TABLE IF NOT EXISTS faces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  person_id UUID REFERENCES people(id) ON DELETE SET NULL,
  descriptor FLOAT8[] NOT NULL,  -- 128-dim face embedding
  box_x FLOAT NOT NULL,          -- bounding box (0-1 relative)
  box_y FLOAT NOT NULL,
  box_width FLOAT NOT NULL,
  box_height FLOAT NOT NULL,
  confidence FLOAT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_faces_asset_id ON faces(asset_id);
CREATE INDEX IF NOT EXISTS idx_faces_person_id ON faces(person_id);

-- Deferred FK for cover_face_id
ALTER TABLE people
  ADD CONSTRAINT fk_people_cover_face
  FOREIGN KEY (cover_face_id) REFERENCES faces(id) ON DELETE SET NULL;

-- ============================================
-- ROW LEVEL SECURITY (permissive — single-user app, no Supabase auth)
-- ============================================
ALTER TABLE people ENABLE ROW LEVEL SECURITY;
ALTER TABLE faces ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all on people" ON people FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on faces" ON faces FOR ALL USING (true) WITH CHECK (true);
