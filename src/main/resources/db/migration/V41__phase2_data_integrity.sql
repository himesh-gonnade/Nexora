-- ============================================================================
-- V41: Phase 2 Business Logic & Data Integrity Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_wf_milestones_payroll_record
    ON wf_project_milestones (payroll_record_id);

CREATE INDEX IF NOT EXISTS idx_ob_tasks_status_due_date
    ON onboarding_tasks (company_id, status, due_date);
