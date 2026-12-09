-- ============================================================================
-- V8: Flexible Selection Process Pipeline per Job Opening & Application Stage Key
-- ============================================================================

ALTER TABLE job_openings ADD COLUMN IF NOT EXISTS pipeline_stages TEXT;
ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS current_stage_key VARCHAR(100);
