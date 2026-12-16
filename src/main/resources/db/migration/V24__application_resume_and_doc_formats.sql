-- ============================================================================
-- V24: Per-Application Resume Storage
--   - Stores application-specific resume bytes, MIME type, size, and timestamp
--     directly on job_applications so HR can preview/download the resume
--     submitted with each job application without overwriting profile resumes.
-- ============================================================================

ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS resume_data BYTEA;
ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS resume_content_type VARCHAR(150);
ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS resume_size_bytes BIGINT;
ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS resume_uploaded_at TIMESTAMP WITH TIME ZONE;
