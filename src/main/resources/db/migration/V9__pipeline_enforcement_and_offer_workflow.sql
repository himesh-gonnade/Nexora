-- ============================================================================
-- V9: Sequential ATS Pipeline Enforcement, Multi-Round Interviews & Offer Workflow
-- ============================================================================

ALTER TABLE interviews ADD COLUMN IF NOT EXISTS stage_key VARCHAR(100);
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS outcome VARCHAR(30);

ALTER TABLE offer_letters ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
