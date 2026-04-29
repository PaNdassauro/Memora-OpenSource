-- Facial recognition: Immich-style stack (InsightFace buffalo_l, ArcFace 512-D, pgvector, DBSCAN-like clustering).
-- Replaces the unused 128-D face-api.js skeleton from 20260413_faces.sql (faces table was empty).

CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================
-- DROP LEGACY (empty)
-- ============================================
ALTER TABLE public.people DROP CONSTRAINT IF EXISTS fk_people_cover_face;
DROP TABLE IF EXISTS public.faces CASCADE;

-- ============================================
-- PEOPLE: extend with face_count + is_hidden
-- ============================================
ALTER TABLE public.people
  ADD COLUMN IF NOT EXISTS face_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_people_face_count ON public.people(face_count DESC)
  WHERE is_hidden = false;

-- ============================================
-- ASSET_FACES (detection metadata, 1 row per detected face)
-- ============================================
CREATE TABLE public.asset_faces (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id    UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  person_id   UUID REFERENCES public.people(id) ON DELETE SET NULL,
  bbox_x      NUMERIC NOT NULL,
  bbox_y      NUMERIC NOT NULL,
  bbox_w      NUMERIC NOT NULL,
  bbox_h      NUMERIC NOT NULL,
  score       NUMERIC NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'ml' CHECK (source_type IN ('ml','manual')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_asset_faces_asset_id  ON public.asset_faces(asset_id);
CREATE INDEX idx_asset_faces_person_id ON public.asset_faces(person_id) WHERE person_id IS NOT NULL;
CREATE INDEX idx_asset_faces_orphans   ON public.asset_faces(created_at) WHERE person_id IS NULL;

-- people.cover_face_id now points at asset_faces
ALTER TABLE public.people
  ADD CONSTRAINT fk_people_cover_face
  FOREIGN KEY (cover_face_id) REFERENCES public.asset_faces(id) ON DELETE SET NULL;

-- ============================================
-- FACE_EMBEDDINGS (separate table to isolate the vector index)
-- ============================================
CREATE TABLE public.face_embeddings (
  face_id   UUID PRIMARY KEY REFERENCES public.asset_faces(id) ON DELETE CASCADE,
  embedding vector(512) NOT NULL
);

CREATE INDEX face_embeddings_hnsw
  ON public.face_embeddings
  USING hnsw (embedding vector_cosine_ops)
  WITH (ef_construction = 300, m = 16);

-- ============================================
-- RLS (shared-workspace model, same as 20260416_rls_hardening.sql)
-- ============================================
ALTER TABLE public.asset_faces      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.face_embeddings  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated full access on asset_faces"
  ON public.asset_faces FOR ALL
  TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated full access on face_embeddings"
  ON public.face_embeddings FOR ALL
  TO authenticated USING (true) WITH CHECK (true);

-- ============================================
-- RPC: assign_face_to_person
-- Incremental DBSCAN-like: for a newly-inserted face, find neighbors within
-- max_distance; if >= min_faces of them agree on a person, join that person;
-- else if >= min_faces raw neighbors exist without a person, create a new one.
-- Otherwise leave NULL (picked up by reassign_orphan_faces later).
-- ============================================
CREATE OR REPLACE FUNCTION public.assign_face_to_person(
  p_face_id      UUID,
  p_max_distance FLOAT DEFAULT 0.5,
  p_min_faces    INT   DEFAULT 3
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_embedding    vector(512);
  v_person_id    UUID;
  v_new_person   UUID;
  v_owner        UUID;
  v_neighbor_ids UUID[];
BEGIN
  SELECT embedding INTO v_embedding
  FROM public.face_embeddings
  WHERE face_id = p_face_id;

  IF v_embedding IS NULL THEN
    RETURN NULL;
  END IF;

  -- Dominant person among neighbors (if enough agree)
  WITH neighbors AS (
    SELECT fe.face_id, af.person_id
    FROM public.face_embeddings fe
    JOIN public.asset_faces af ON af.id = fe.face_id
    WHERE fe.face_id <> p_face_id
      AND (fe.embedding <=> v_embedding) <= p_max_distance
    ORDER BY fe.embedding <=> v_embedding
    LIMIT 20
  ),
  grouped AS (
    SELECT person_id, COUNT(*) AS c
    FROM neighbors
    WHERE person_id IS NOT NULL
    GROUP BY person_id
    ORDER BY c DESC
    LIMIT 1
  )
  SELECT person_id INTO v_person_id
  FROM grouped
  WHERE c >= p_min_faces;

  IF v_person_id IS NOT NULL THEN
    UPDATE public.asset_faces SET person_id = v_person_id WHERE id = p_face_id;
    -- face_count maintained by trg_asset_faces_sync_face_count
    RETURN v_person_id;
  END IF;

  -- No dominant person — check if there are enough orphan neighbors to form a new cluster
  SELECT array_agg(fe.face_id) INTO v_neighbor_ids
  FROM public.face_embeddings fe
  JOIN public.asset_faces af ON af.id = fe.face_id
  WHERE fe.face_id <> p_face_id
    AND (fe.embedding <=> v_embedding) <= p_max_distance
    AND af.person_id IS NULL;

  IF v_neighbor_ids IS NOT NULL AND array_length(v_neighbor_ids, 1) >= (p_min_faces - 1) THEN
    -- Owner of new person = owner of the asset the new face belongs to
    SELECT a.user_id INTO v_owner
    FROM public.asset_faces af
    JOIN public.assets a ON a.id = af.asset_id
    WHERE af.id = p_face_id;

    INSERT INTO public.people (user_id, name, cover_face_id)
    VALUES (v_owner, '', p_face_id)
    RETURNING id INTO v_new_person;

    UPDATE public.asset_faces
    SET person_id = v_new_person
    WHERE id = p_face_id OR id = ANY(v_neighbor_ids);
    -- face_count incremented by trg_asset_faces_sync_face_count per updated row

    RETURN v_new_person;
  END IF;

  RETURN NULL;
END;
$$;

-- ============================================
-- RPC: reassign_orphan_faces
-- Periodic retry for faces left unassigned (daily cron).
-- ============================================
CREATE OR REPLACE FUNCTION public.reassign_orphan_faces(
  p_max_distance FLOAT DEFAULT 0.5,
  p_min_faces    INT   DEFAULT 3,
  p_limit        INT   DEFAULT 1000
) RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD;
  assigned INT := 0;
  v_result UUID;
BEGIN
  FOR r IN
    SELECT af.id
    FROM public.asset_faces af
    WHERE af.person_id IS NULL
    ORDER BY af.created_at
    LIMIT p_limit
  LOOP
    v_result := public.assign_face_to_person(r.id, p_max_distance, p_min_faces);
    IF v_result IS NOT NULL THEN
      assigned := assigned + 1;
    END IF;
  END LOOP;

  RETURN assigned;
END;
$$;

-- ============================================
-- RPC: merge_people (user-initiated merge via UI)
-- ============================================
CREATE OR REPLACE FUNCTION public.merge_people(
  p_source_id UUID,
  p_target_id UUID
) RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  moved INT;
BEGIN
  IF p_source_id = p_target_id THEN
    RETURN 0;
  END IF;

  UPDATE public.asset_faces
  SET person_id = p_target_id
  WHERE person_id = p_source_id;
  GET DIAGNOSTICS moved = ROW_COUNT;
  -- face_count maintained by trg_asset_faces_sync_face_count

  DELETE FROM public.people WHERE id = p_source_id;

  RETURN moved;
END;
$$;

-- ============================================
-- RPC: unassign_face (user says "that's not this person")
-- ============================================
CREATE OR REPLACE FUNCTION public.unassign_face(p_face_id UUID) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_person UUID;
BEGIN
  SELECT person_id INTO v_old_person FROM public.asset_faces WHERE id = p_face_id;

  UPDATE public.asset_faces SET person_id = NULL WHERE id = p_face_id;
  -- face_count maintained by trg_asset_faces_sync_face_count
END;
$$;

-- ============================================
-- Trigger: keep people.face_count in sync with asset_faces.person_id
-- (Idempotent and simpler than scattering UPDATEs across every code path
-- that touches asset_faces.)
-- ============================================
CREATE OR REPLACE FUNCTION public.sync_person_face_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.person_id IS NOT NULL THEN
      UPDATE public.people SET face_count = face_count + 1 WHERE id = NEW.person_id;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.person_id IS NOT NULL THEN
      UPDATE public.people SET face_count = GREATEST(face_count - 1, 0) WHERE id = OLD.person_id;
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    IF COALESCE(OLD.person_id::TEXT, '') <> COALESCE(NEW.person_id::TEXT, '') THEN
      IF OLD.person_id IS NOT NULL THEN
        UPDATE public.people SET face_count = GREATEST(face_count - 1, 0) WHERE id = OLD.person_id;
      END IF;
      IF NEW.person_id IS NOT NULL THEN
        UPDATE public.people SET face_count = face_count + 1 WHERE id = NEW.person_id;
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_asset_faces_sync_face_count
  AFTER INSERT OR UPDATE OF person_id OR DELETE ON public.asset_faces
  FOR EACH ROW EXECUTE FUNCTION public.sync_person_face_count();

-- NOTE: assign_face_to_person and merge_people already manipulate face_count
-- directly. The trigger above handles all OTHER paths (manual UI assignments,
-- cascades, unassigns). assign_face_to_person/merge_people's in-band UPDATEs
-- are a no-op duplication guarded by their own logic — kept for clarity of
-- intent but remove later if the trigger proves sufficient.

-- ============================================
-- RPC: pending_face_assets
-- Returns image assets that have not been processed by detect-faces yet.
-- Used by backfill-faces Edge Function.
-- ============================================
CREATE OR REPLACE FUNCTION public.pending_face_assets(p_limit INT DEFAULT 50)
RETURNS TABLE (id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id
  FROM public.assets a
  WHERE a.mime_type LIKE 'image/%'
    AND a.is_trashed = false
    AND NOT EXISTS (
      SELECT 1 FROM public.asset_faces af WHERE af.asset_id = a.id
    )
  ORDER BY a.created_at DESC
  LIMIT p_limit;
$$;

CREATE OR REPLACE FUNCTION public.pending_face_assets_count()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)
  FROM public.assets a
  WHERE a.mime_type LIKE 'image/%'
    AND a.is_trashed = false
    AND NOT EXISTS (
      SELECT 1 FROM public.asset_faces af WHERE af.asset_id = a.id
    );
$$;

-- ============================================
-- Grants so authenticated role can call the RPCs
-- ============================================
GRANT EXECUTE ON FUNCTION public.assign_face_to_person(UUID, FLOAT, INT)     TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reassign_orphan_faces(FLOAT, INT, INT)       TO service_role;
GRANT EXECUTE ON FUNCTION public.merge_people(UUID, UUID)                     TO authenticated;
GRANT EXECUTE ON FUNCTION public.unassign_face(UUID)                          TO authenticated;
GRANT EXECUTE ON FUNCTION public.pending_face_assets(INT)                     TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pending_face_assets_count()                  TO authenticated, service_role;
