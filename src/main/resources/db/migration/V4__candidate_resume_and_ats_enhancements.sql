-- ============================================================================
-- V4: Candidate Resume File Storage & ATS Snapshot Enhancements
-- ============================================================================

ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS resume_data BYTEA;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS resume_content_type VARCHAR(150);
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS resume_size_bytes BIGINT;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS resume_uploaded_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS resume_snapshot_filename VARCHAR(255);
