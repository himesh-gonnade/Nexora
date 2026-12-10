-- ============================================================================
-- V15: Candidate Projects Table
-- ============================================================================

CREATE TABLE candidate_projects (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    title VARCHAR(255) NOT NULL,
    role VARCHAR(200),
    tech_stack VARCHAR(500),
    duration VARCHAR(120),
    project_url VARCHAR(500),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_cand_proj_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_cand_proj_candidate FOREIGN KEY (candidate_id) REFERENCES candidates (id) ON DELETE CASCADE
);

CREATE INDEX idx_cand_proj_candidate ON candidate_projects (company_id, candidate_id);
