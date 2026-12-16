-- ============================================================================
-- V25: Projects & Work Assignment Enhancements + Independent Tasks
--   - Allow wf_project_tasks.project_id to be NULL for Independent Tasks
--   - Add start_date and optional attachment columns on wf_project_tasks
--   - Add responsibilities on wf_project_members
--   - Add wf_project_documents and wf_project_activities tables
-- ============================================================================

ALTER TABLE wf_project_tasks ALTER COLUMN project_id DROP NOT NULL;
ALTER TABLE wf_project_tasks ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE wf_project_tasks ADD COLUMN IF NOT EXISTS attachment_name VARCHAR(255);
ALTER TABLE wf_project_tasks ADD COLUMN IF NOT EXISTS attachment_content_type VARCHAR(150);
ALTER TABLE wf_project_tasks ADD COLUMN IF NOT EXISTS attachment_data BYTEA;

CREATE INDEX IF NOT EXISTS idx_wfpt_independent ON wf_project_tasks (company_id, project_id, assignee_membership_id, status);

ALTER TABLE wf_project_members ADD COLUMN IF NOT EXISTS responsibilities TEXT;

CREATE TABLE IF NOT EXISTS wf_project_documents (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    project_id UUID NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(150),
    file_size_bytes BIGINT,
    file_data BYTEA NOT NULL,
    uploaded_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfpd_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpd_project FOREIGN KEY (project_id) REFERENCES wf_projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpd_uploader FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_wfpd_project ON wf_project_documents (company_id, project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS wf_project_activities (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    project_id UUID NOT NULL,
    action VARCHAR(80) NOT NULL,
    details TEXT,
    actor_user_id UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfpa_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpa_project FOREIGN KEY (project_id) REFERENCES wf_projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpa_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_wfpa_project ON wf_project_activities (company_id, project_id, created_at DESC);
