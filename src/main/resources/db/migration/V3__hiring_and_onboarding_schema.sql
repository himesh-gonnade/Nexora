-- ============================================================================
-- V3: Hiring & Recruitment + Employee Onboarding Schema
-- ============================================================================

CREATE TABLE job_openings (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    department_id UUID,
    created_by UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    requirements TEXT,
    location VARCHAR(150),
    employment_type VARCHAR(50) NOT NULL,
    salary_range VARCHAR(100),
    status VARCHAR(50) NOT NULL,
    published_at TIMESTAMP WITH TIME ZONE,
    closed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_jobs_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_jobs_department FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL,
    CONSTRAINT fk_jobs_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX idx_jobs_company_id ON job_openings (company_id);
CREATE INDEX idx_jobs_status ON job_openings (status);

CREATE TABLE candidate_profiles (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    headline VARCHAR(255),
    summary TEXT,
    skills TEXT,
    experience_years INTEGER,
    location VARCHAR(150),
    resume_filename VARCHAR(255),
    resume_url VARCHAR(500),
    linkedin_url VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_candidate_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uk_candidate_profiles_user UNIQUE (user_id)
);

CREATE TABLE job_applications (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    job_id UUID NOT NULL,
    candidate_id UUID NOT NULL,
    stage VARCHAR(50) NOT NULL,
    cover_letter TEXT,
    resume_snapshot_url VARCHAR(500),
    hr_notes TEXT,
    applied_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_applications_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_applications_job FOREIGN KEY (job_id) REFERENCES job_openings (id) ON DELETE CASCADE,
    CONSTRAINT fk_applications_candidate FOREIGN KEY (candidate_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uk_applications_job_candidate UNIQUE (job_id, candidate_id)
);

CREATE INDEX idx_applications_company_id ON job_applications (company_id);
CREATE INDEX idx_applications_candidate_id ON job_applications (candidate_id);
CREATE INDEX idx_applications_job_id ON job_applications (job_id);
CREATE INDEX idx_applications_stage ON job_applications (stage);

CREATE TABLE interviews (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    application_id UUID NOT NULL,
    scheduled_by UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    interview_type VARCHAR(50) NOT NULL,
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 45,
    meeting_link VARCHAR(500),
    interviewer_name VARCHAR(150),
    status VARCHAR(50) NOT NULL,
    feedback TEXT,
    rating INTEGER,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_interviews_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_interviews_application FOREIGN KEY (application_id) REFERENCES job_applications (id) ON DELETE CASCADE,
    CONSTRAINT fk_interviews_scheduler FOREIGN KEY (scheduled_by) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX idx_interviews_company_id ON interviews (company_id);
CREATE INDEX idx_interviews_application_id ON interviews (application_id);

CREATE TABLE offer_letters (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    application_id UUID NOT NULL,
    issued_by UUID NOT NULL,
    position_title VARCHAR(200) NOT NULL,
    salary_offered VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    terms TEXT,
    status VARCHAR(50) NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE NOT NULL,
    responded_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_offers_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_offers_application FOREIGN KEY (application_id) REFERENCES job_applications (id) ON DELETE CASCADE,
    CONSTRAINT fk_offers_issuer FOREIGN KEY (issued_by) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT uk_offers_application UNIQUE (application_id)
);

CREATE INDEX idx_offers_company_id ON offer_letters (company_id);

CREATE TABLE onboarding_records (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    candidate_user_id UUID NOT NULL,
    application_id UUID NOT NULL,
    offer_id UUID NOT NULL,
    position_title VARCHAR(200) NOT NULL,
    start_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onboarding_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_onboarding_user FOREIGN KEY (candidate_user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_onboarding_application FOREIGN KEY (application_id) REFERENCES job_applications (id) ON DELETE CASCADE,
    CONSTRAINT fk_onboarding_offer FOREIGN KEY (offer_id) REFERENCES offer_letters (id) ON DELETE CASCADE,
    CONSTRAINT uk_onboarding_offer UNIQUE (offer_id)
);

CREATE INDEX idx_onboarding_company_id ON onboarding_records (company_id);

CREATE TABLE onboarding_tasks (
    id UUID PRIMARY KEY,
    onboarding_id UUID NOT NULL,
    company_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    status VARCHAR(50) NOT NULL,
    due_date DATE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onboarding_tasks_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_onboarding_tasks_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
);

CREATE INDEX idx_onboarding_tasks_company_id ON onboarding_tasks (company_id);
CREATE INDEX idx_onboarding_tasks_onboarding_id ON onboarding_tasks (onboarding_id);
