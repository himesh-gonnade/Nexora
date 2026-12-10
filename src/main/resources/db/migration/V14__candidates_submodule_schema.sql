-- ============================================================================
-- V14: Centralized Candidates, Talent Pools, Resume Parsing & Bulk Import
-- ============================================================================

INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at) VALUES
('20000000-0000-0000-0000-000000000210', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.view', 'View Candidates', 'HIRING', 'COMPANY', 'View centralized candidate database and profiles', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000211', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.create', 'Create Candidate', 'HIRING', 'COMPANY', 'Manually add candidates to the centralized database', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000212', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.edit', 'Edit Candidate', 'HIRING', 'COMPANY', 'Update candidate profiles, notes, tags, and experience', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000213', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.delete', 'Delete/Archive Candidate', 'HIRING', 'COMPANY', 'Archive or delete candidate records', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000214', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.upload_resume', 'Upload Candidate Resume', 'HIRING', 'COMPANY', 'Upload, parse, and download candidate resumes', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000215', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.import', 'Import Candidates', 'HIRING', 'COMPANY', 'Bulk import candidates from Excel/CSV files', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000216', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.export', 'Export Candidates', 'HIRING', 'COMPANY', 'Export candidate database and import error reports', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000217', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.assign', 'Assign Recruiter', 'HIRING', 'COMPANY', 'Assign recruiters to candidates individually or in bulk', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000218', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.talent_pools', 'Manage Talent Pools', 'HIRING', 'COMPANY', 'Create and organize custom candidate talent pools', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000219', '10000000-0000-0000-0000-000000000001', 'hiring.candidates.associate_job', 'Associate Candidate with Job', 'HIRING', 'COMPANY', 'Associate centralized candidates with job openings in ATS', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('COMPANY_ADMIN', 'HR_MANAGER')
  AND p.code LIKE 'hiring.candidates.%'
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 1. Centralized Candidate Entity
CREATE TABLE candidates (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    user_id UUID,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    current_company VARCHAR(200),
    current_designation VARCHAR(200),
    total_experience_years DOUBLE PRECISION,
    relevant_experience_years DOUBLE PRECISION,
    skills_summary TEXT,
    current_ctc DOUBLE PRECISION,
    expected_ctc DOUBLE PRECISION,
    ctc_negotiable BOOLEAN,
    notice_period VARCHAR(100),
    notice_period_days INTEGER,
    highest_education VARCHAR(255),
    specialization VARCHAR(255),
    location VARCHAR(200),
    linkedin_url VARCHAR(500),
    portfolio_url VARCHAR(500),
    previous_company VARCHAR(200),
    employment_type VARCHAR(50),
    source VARCHAR(100) NOT NULL DEFAULT 'MANUAL',
    status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
    assigned_recruiter_id UUID,
    summary TEXT,
    custom_fields_json TEXT,
    created_by UUID,
    updated_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_candidates_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_candidates_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_candidates_recruiter FOREIGN KEY (assigned_recruiter_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_candidates_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_candidates_updater FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uk_candidates_company_email UNIQUE (company_id, email)
);

CREATE INDEX idx_candidates_company ON candidates (company_id);
CREATE INDEX idx_candidates_status ON candidates (company_id, status);

-- Link job_applications to centralized candidate record (optional/backward compatible)
ALTER TABLE job_applications ADD COLUMN candidate_record_id UUID;
ALTER TABLE job_applications ADD CONSTRAINT fk_applications_candidate_record FOREIGN KEY (candidate_record_id) REFERENCES candidates (id) ON DELETE SET NULL;

-- 2. Supporting Candidate Entities
CREATE TABLE candidate_experiences (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    company_name VARCHAR(200) NOT NULL,
    designation VARCHAR(200) NOT NULL,
    start_date DATE,
    end_date DATE,
    is_current BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_cand_exp_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_exp_candidate FOREIGN KEY (candidate_id) REFERENCES candidates (id) ON DELETE CASCADE
);

CREATE TABLE candidate_educations (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    degree VARCHAR(200) NOT NULL,
    institution VARCHAR(255),
    specialization VARCHAR(200),
    graduation_year INTEGER,
    grade VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_cand_edu_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_edu_candidate FOREIGN KEY (candidate_id) REFERENCES candidates (id) ON DELETE CASCADE
);

CREATE TABLE candidate_skills (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    skill_name VARCHAR(120) NOT NULL,
    proficiency VARCHAR(50),
    years_of_experience DOUBLE PRECISION,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_cand_skill_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_skill_candidate FOREIGN KEY (candidate_id) REFERENCES candidates (id) ON DELETE CASCADE
);

CREATE TABLE candidate_resumes (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(150),
    file_size_bytes BIGINT,
    file_data BYTEA,
    extracted_text TEXT,
    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
    uploaded_by UUID,
    uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_cand_res_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_res_candidate FOREIGN KEY (candidate_id) REFERENCES candidates (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_res_uploader FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE candidate_notes (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    note_text TEXT NOT NULL,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_cand_note_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_note_candidate FOREIGN KEY (candidate_id) REFERENCES candidates (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_note_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE candidate_tags (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    tag_name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_cand_tag_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_tag_candidate FOREIGN KEY (candidate_id) REFERENCES candidates (id) ON DELETE CASCADE,
    CONSTRAINT uk_cand_tag UNIQUE (candidate_id, tag_name)
);

-- 3. Talent Pools
CREATE TABLE talent_pools (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    name VARCHAR(180) NOT NULL,
    description TEXT,
    specialization VARCHAR(150),
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_tp_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_tp_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE talent_pool_candidates (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    talent_pool_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    added_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_tpc_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_tpc_pool FOREIGN KEY (talent_pool_id) REFERENCES talent_pools (id) ON DELETE CASCADE,
    CONSTRAINT fk_tpc_candidate FOREIGN KEY (candidate_id) REFERENCES candidates (id) ON DELETE CASCADE,
    CONSTRAINT fk_tpc_added_by FOREIGN KEY (added_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uk_tpc_pool_candidate UNIQUE (talent_pool_id, candidate_id)
);

-- 4. Activity Logs & Bulk Import Jobs
CREATE TABLE candidate_activity_logs (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    actor_user_id UUID,
    actor_email VARCHAR(255),
    action VARCHAR(100) NOT NULL,
    details TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_cand_act_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_act_candidate FOREIGN KEY (candidate_id) REFERENCES candidates (id) ON DELETE CASCADE
);

CREATE INDEX idx_cand_act_candidate ON candidate_activity_logs (candidate_id);

CREATE TABLE candidate_import_jobs (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(20) NOT NULL,
    status VARCHAR(40) NOT NULL,
    total_rows INTEGER NOT NULL DEFAULT 0,
    valid_rows INTEGER NOT NULL DEFAULT 0,
    invalid_rows INTEGER NOT NULL DEFAULT 0,
    duplicate_rows INTEGER NOT NULL DEFAULT 0,
    imported_rows INTEGER NOT NULL DEFAULT 0,
    column_mapping_json TEXT,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_imp_job_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_imp_job_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE candidate_import_rows (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    import_job_id UUID NOT NULL,
    row_number INTEGER NOT NULL,
    raw_data_json TEXT NOT NULL,
    mapped_data_json TEXT,
    row_status VARCHAR(40) NOT NULL,
    error_message TEXT,
    created_candidate_id UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_imp_row_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_imp_row_job FOREIGN KEY (import_job_id) REFERENCES candidate_import_jobs (id) ON DELETE CASCADE
);

CREATE INDEX idx_imp_rows_job ON candidate_import_rows (import_job_id);
