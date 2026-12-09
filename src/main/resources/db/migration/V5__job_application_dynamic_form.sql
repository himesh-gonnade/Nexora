-- ============================================================================
-- V5: Dynamic Job Application Form Schema & Candidate Form Responses
-- ============================================================================

ALTER TABLE job_openings ADD COLUMN IF NOT EXISTS application_form_schema TEXT;
ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS form_responses TEXT;
