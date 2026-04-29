-- Favoritos por usuário + tema no perfil.
-- Após a migração para workspace compartilhado (20260414_shared_workspace),
-- is_favorite virou estado coletivo por engano. Essa migration cria tabela
-- de junção user_asset_favorites com RLS por auth.uid() e adiciona
-- profiles.theme para que o tema siga o usuário entre dispositivos.

-- ============================================
-- 1. FAVORITOS POR USUÁRIO
-- ============================================
CREATE TABLE IF NOT EXISTS user_asset_favorites (
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, asset_id)
);

CREATE INDEX IF NOT EXISTS idx_uaf_asset ON user_asset_favorites(asset_id);
CREATE INDEX IF NOT EXISTS idx_uaf_user ON user_asset_favorites(user_id, created_at DESC);

-- Backfill: quem criou a foto e marcou como favorita preserva o favorito
INSERT INTO user_asset_favorites (user_id, asset_id)
SELECT user_id, id FROM assets WHERE is_favorite = TRUE
ON CONFLICT DO NOTHING;

ALTER TABLE user_asset_favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own favorites"   ON user_asset_favorites;
DROP POLICY IF EXISTS "Users insert own favorites" ON user_asset_favorites;
DROP POLICY IF EXISTS "Users delete own favorites" ON user_asset_favorites;

CREATE POLICY "Users view own favorites"
  ON user_asset_favorites FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own favorites"
  ON user_asset_favorites FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own favorites"
  ON user_asset_favorites FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Remover coluna global
DROP INDEX IF EXISTS idx_assets_is_favorite;
ALTER TABLE assets DROP COLUMN IF EXISTS is_favorite;

-- ============================================
-- 2. TEMA NO PERFIL
-- ============================================
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT 'dark'
  CHECK (theme IN ('light', 'dark', 'system'));
