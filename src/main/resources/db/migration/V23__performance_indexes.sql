-- V23: Performance indexes for high-frequency multi-tenant onboarding and workforce queries

-- Workforce Payroll & Reports
CREATE INDEX IF NOT EXISTS idx_wfpr_period_created
    ON wf_payroll_records (period_id, created_at);

CREATE INDEX IF NOT EXISTS idx_wfpa_record_created
    ON wf_payroll_adjustments (payroll_record_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_wfdwr_company_member_date
    ON wf_daily_work_reports (company_id, membership_id, work_date DESC);

-- Onboarding Workspace & Lists
CREATE INDEX IF NOT EXISTS idx_onb_candidate_user
    ON onboarding_records (candidate_user_id);

CREATE INDEX IF NOT EXISTS idx_onb_company_created
    ON onboarding_records (company_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_onb_tasks_onb_company_created
    ON onboarding_tasks (onboarding_id, company_id, created_at);

CREATE INDEX IF NOT EXISTS idx_onb_docs_onb_company_created
    ON onboarding_documents (onboarding_id, company_id, created_at);

CREATE INDEX IF NOT EXISTS idx_agr_sig_onb_company_created
    ON agreement_signatures (onboarding_id, company_id, created_at);

CREATE INDEX IF NOT EXISTS idx_it_prov_onb_company
    ON it_provisionings (onboarding_id, company_id);

CREATE INDEX IF NOT EXISTS idx_payroll_onb_company
    ON payroll_onboarding_details (onboarding_id, company_id);

-- Candidate Resumes
CREATE INDEX IF NOT EXISTS idx_cand_resumes_cand_company_primary
    ON candidate_resumes (candidate_id, company_id, is_primary);
