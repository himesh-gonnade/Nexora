-- ============================================================================
-- V42: Phase 3 Performance & Query Optimization Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_wf_tasks_company_project
    ON wf_project_tasks (company_id, project_id);

CREATE INDEX IF NOT EXISTS idx_wf_tasks_company_assignee
    ON wf_project_tasks (company_id, assignee_membership_id);

CREATE INDEX IF NOT EXISTS idx_wf_milestones_company_project
    ON wf_project_milestones (company_id, project_id);

CREATE INDEX IF NOT EXISTS idx_wf_milestones_company_member_status
    ON wf_project_milestones (company_id, membership_id, status);

CREATE INDEX IF NOT EXISTS idx_wf_reports_company_date
    ON wf_daily_work_reports (company_id, work_date DESC);

CREATE INDEX IF NOT EXISTS idx_wf_report_entries_report
    ON wf_work_report_entries (report_id);

CREATE INDEX IF NOT EXISTS idx_wf_report_entries_company_task
    ON wf_work_report_entries (company_id, task_id);

CREATE INDEX IF NOT EXISTS idx_am_alloc_company_member_status
    ON am_asset_allocations (company_id, membership_id, status);

CREATE INDEX IF NOT EXISTS idx_ob_tasks_onboarding_status
    ON onboarding_tasks (onboarding_id, status);

CREATE INDEX IF NOT EXISTS idx_audit_logs_company_created
    ON audit_logs (company_id, created_at DESC);
