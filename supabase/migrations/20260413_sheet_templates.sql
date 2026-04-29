-- ============================================
-- SHEET TEMPLATES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS sheet_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sections JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_sheet_templates_user_id ON sheet_templates(user_id);

-- Add template support to technical_sheets
ALTER TABLE technical_sheets
  ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES sheet_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS custom_data JSONB DEFAULT '{}';

-- ============================================
-- RLS for sheet_templates
-- ============================================
ALTER TABLE sheet_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own sheet templates"
  ON sheet_templates FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own sheet templates"
  ON sheet_templates FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own sheet templates"
  ON sheet_templates FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own sheet templates"
  ON sheet_templates FOR DELETE
  USING (auth.uid() = user_id);
