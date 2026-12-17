-- ============================================================================
-- V30: Hiring Salary Currency (INR default), Structured Salary Fields & Indexes
-- ============================================================================

ALTER TABLE job_openings
    ADD COLUMN IF NOT EXISTS salary_min NUMERIC(14,2);

ALTER TABLE job_openings
    ADD COLUMN IF NOT EXISTS salary_max NUMERIC(14,2);

ALTER TABLE job_openings
    ADD COLUMN IF NOT EXISTS salary_currency VARCHAR(10) NOT NULL DEFAULT 'INR';

ALTER TABLE job_openings
    ADD COLUMN IF NOT EXISTS salary_frequency VARCHAR(20) NOT NULL DEFAULT 'YEARLY';

ALTER TABLE offer_letters
    ADD COLUMN IF NOT EXISTS salary_amount NUMERIC(14,2);

ALTER TABLE offer_letters
    ADD COLUMN IF NOT EXISTS salary_currency VARCHAR(10) NOT NULL DEFAULT 'INR';

ALTER TABLE offer_letters
    ADD COLUMN IF NOT EXISTS salary_frequency VARCHAR(20) NOT NULL DEFAULT 'YEARLY';

CREATE INDEX IF NOT EXISTS idx_ja_company_job_applied
    ON job_applications (company_id, job_id, applied_at DESC);
