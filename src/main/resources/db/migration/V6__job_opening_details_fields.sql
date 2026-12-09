-- ============================================================================
-- V6: Extended Job Opening Details (Skills, Qualifications, Experience, Responsibilities, Deadline, Vacancies)
-- ============================================================================

ALTER TABLE job_openings ADD COLUMN IF NOT EXISTS responsibilities TEXT;
ALTER TABLE job_openings ADD COLUMN IF NOT EXISTS required_skills TEXT;
ALTER TABLE job_openings ADD COLUMN IF NOT EXISTS educational_qualifications VARCHAR(500);
ALTER TABLE job_openings ADD COLUMN IF NOT EXISTS experience_requirements VARCHAR(255);
ALTER TABLE job_openings ADD COLUMN IF NOT EXISTS application_deadline DATE;
ALTER TABLE job_openings ADD COLUMN IF NOT EXISTS vacancies INTEGER DEFAULT 1;
