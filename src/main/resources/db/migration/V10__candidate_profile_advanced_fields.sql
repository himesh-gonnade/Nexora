-- ============================================================================
-- V10: Candidate Profile Advanced Fields for ATS Filtering
-- ============================================================================

ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS current_designation VARCHAR(150);
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS preferred_role VARCHAR(150);
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS current_company VARCHAR(150);
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS relevant_experience_years INTEGER;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS employment_type_preference VARCHAR(50);

ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS current_ctc DOUBLE PRECISION;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS expected_ctc DOUBLE PRECISION;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS ctc_negotiable BOOLEAN;

ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS notice_period VARCHAR(50);
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS notice_period_days INTEGER;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS earliest_joining_date DATE;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS serving_notice_period BOOLEAN;

ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS primary_skills TEXT;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS educational_qualification VARCHAR(200);
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS specialization VARCHAR(200);
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS certifications TEXT;
