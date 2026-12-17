-- ============================================================================
-- V31: Candidate Profile Address Fields & Cleanup of Raw Parsed PDF Text
-- ============================================================================

ALTER TABLE candidate_profiles
    ADD COLUMN IF NOT EXISTS address VARCHAR(500);

ALTER TABLE candidate_profiles
    ADD COLUMN IF NOT EXISTS city VARCHAR(100);

ALTER TABLE candidate_profiles
    ADD COLUMN IF NOT EXISTS state VARCHAR(100);

ALTER TABLE candidate_profiles
    ADD COLUMN IF NOT EXISTS country VARCHAR(100);

ALTER TABLE candidate_profiles
    ADD COLUMN IF NOT EXISTS postal_code VARCHAR(30);

-- Remove unwanted raw PDF internal structures from summary & extracted_text
-- without touching original uploaded resume binary files (resume_data / file_data).
UPDATE candidate_profiles
SET summary = NULL
WHERE summary IS NOT NULL
  AND (summary LIKE '%PDF-%' OR summary LIKE '%ReportLab%' OR summary LIKE '%1 0 obj%' OR summary LIKE '%/BaseFont%');

UPDATE candidate_resumes
SET extracted_text = NULL
WHERE extracted_text IS NOT NULL;
