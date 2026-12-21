-- ============================================================================
-- V38: Nexora Enhancements
--   1. Direct Candidate -> Employee Conversion (nullable application_id/offer_id on onboarding_records)
--   2. Task Lifecycle & Daily Work Reporting (pending_work, challenges, task review fields)
--   3. Enhanced Holiday & Leave Management (holiday type/description/status/departments, leave rejection/cancellation/balances)
-- ============================================================================

-- 1. Allow onboarding_records for direct candidates from Candidate Module (without portal application/offer)
ALTER TABLE onboarding_records
    ALTER COLUMN application_id DROP NOT NULL;

ALTER TABLE onboarding_records
    ALTER COLUMN offer_id DROP NOT NULL;

ALTER TABLE onboarding_records
    ADD COLUMN IF NOT EXISTS candidate_record_id UUID;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_onboarding_candidate_record'
    ) THEN
        ALTER TABLE onboarding_records
            ADD CONSTRAINT fk_onboarding_candidate_record
                FOREIGN KEY (candidate_record_id) REFERENCES candidates (id) ON DELETE SET NULL;
    END IF;
END $$;

-- 2. Task Lifecycle & Daily Work Reporting Enhancements
ALTER TABLE wf_project_tasks
    ADD COLUMN IF NOT EXISTS reviewed_by UUID,
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE wf_work_report_entries
    ADD COLUMN IF NOT EXISTS pending_work TEXT,
    ADD COLUMN IF NOT EXISTS challenges TEXT;

-- 3. Holiday Management Enhancements
ALTER TABLE wf_holidays
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS holiday_type VARCHAR(40) NOT NULL DEFAULT 'PUBLIC',
    ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN IF NOT EXISTS applicable_department_ids TEXT;

-- 4. Leave Management Enhancements
ALTER TABLE wf_employee_leaves
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE wf_attendance_policies
    ADD COLUMN IF NOT EXISTS annual_paid_leaves INTEGER NOT NULL DEFAULT 12,
    ADD COLUMN IF NOT EXISTS annual_sick_leaves INTEGER NOT NULL DEFAULT 8,
    ADD COLUMN IF NOT EXISTS annual_casual_leaves INTEGER NOT NULL DEFAULT 6;
