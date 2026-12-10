-- ============================================================================
-- V13: AI Candidate Matching Submodule Schema & Permissions
-- ============================================================================

INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at) VALUES
('20000000-0000-0000-0000-000000000201', '10000000-0000-0000-0000-000000000001', 'hiring.matching.view', 'View AI Candidate Matching', 'HIRING', 'COMPANY', 'View AI candidate matching jobs, ranked results, comparisons, and history', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000202', '10000000-0000-0000-0000-000000000001', 'hiring.matching.run', 'Run AI Candidate Matching', 'HIRING', 'COMPANY', 'Initiate and re-run AI candidate matching analysis for job openings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000203', '10000000-0000-0000-0000-000000000001', 'hiring.matching.manage', 'Manage AI Matching Actions', 'HIRING', 'COMPANY', 'Shortlist, assign recruiters, add notes, and override AI recommendations', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('COMPANY_ADMIN', 'HR_MANAGER')
  AND p.code IN ('hiring.matching.view', 'hiring.matching.run', 'hiring.matching.manage')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

CREATE TABLE ai_matching_runs (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    job_id UUID NOT NULL,
    run_version INTEGER NOT NULL DEFAULT 1,
    engine_version VARCHAR(80) NOT NULL DEFAULT 'nexora-semantic-v1.0',
    criteria_weights_json TEXT NOT NULL,
    job_requirements_hash VARCHAR(128) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'COMPLETED',
    total_applicants INTEGER NOT NULL DEFAULT 0,
    analyzed_count INTEGER NOT NULL DEFAULT 0,
    triggered_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_ai_run_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_run_job FOREIGN KEY (job_id) REFERENCES job_openings (id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_run_user FOREIGN KEY (triggered_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_ai_runs_company_job ON ai_matching_runs (company_id, job_id);

CREATE TABLE ai_candidate_matches (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    run_id UUID NOT NULL,
    job_id UUID NOT NULL,
    application_id UUID NOT NULL,
    candidate_user_id UUID NOT NULL,
    overall_score DOUBLE PRECISION NOT NULL,
    match_category VARCHAR(40) NOT NULL,
    technical_skills_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    experience_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    education_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    projects_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    responsibilities_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    preferred_skills_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    notice_period_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    salary_compatibility VARCHAR(40) NOT NULL DEFAULT 'UNSPECIFIED',
    notice_period_compatibility VARCHAR(40) NOT NULL DEFAULT 'UNSPECIFIED',
    matched_skills_json TEXT,
    missing_mandatory_skills_json TEXT,
    partially_matched_skills_json TEXT,
    relevant_projects_json TEXT,
    experience_alignment TEXT,
    education_alignment TEXT,
    responsibility_alignment TEXT,
    resume_evidence_json TEXT,
    ai_explanation TEXT,
    suggested_next_action VARCHAR(120),
    previous_score DOUBLE PRECISION,
    score_delta DOUBLE PRECISION,
    override_decision VARCHAR(80),
    override_reason TEXT,
    overridden_by UUID,
    overridden_at TIMESTAMP WITH TIME ZONE,
    assigned_recruiter_id UUID,
    internal_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_ai_match_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_match_run FOREIGN KEY (run_id) REFERENCES ai_matching_runs (id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_match_job FOREIGN KEY (job_id) REFERENCES job_openings (id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_match_app FOREIGN KEY (application_id) REFERENCES job_applications (id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_match_candidate FOREIGN KEY (candidate_user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_match_recruiter FOREIGN KEY (assigned_recruiter_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ai_match_overrider FOREIGN KEY (overridden_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_ai_match_company_run ON ai_candidate_matches (company_id, run_id);
CREATE INDEX idx_ai_match_job ON ai_candidate_matches (job_id);
CREATE INDEX idx_ai_match_app ON ai_candidate_matches (application_id);
