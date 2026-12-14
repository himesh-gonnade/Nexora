-- ============================================================================
-- V19: Configurable Onboarding Stages, Tasks, Document Rules & Form Fields
-- ============================================================================

-- 1. Configurable Onboarding Stages (per company)
CREATE TABLE onboarding_stages (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    code VARCHAR(80) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    sort_order INTEGER NOT NULL DEFAULT 1,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_stage_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT uk_onb_stage_company_code UNIQUE (company_id, code)
);

CREATE INDEX idx_onb_stages_company_order ON onboarding_stages (company_id, sort_order);

-- 2. Configurable Onboarding Stage Tasks (blueprint tasks inside each stage)
CREATE TABLE onboarding_stage_tasks (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    stage_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    assigned_to_type VARCHAR(50) NOT NULL DEFAULT 'HR', -- EMPLOYEE, HR, REPORTING_MANAGER, IT_ADMIN, OTHER
    assigned_user_id UUID,
    due_days_offset INTEGER NOT NULL DEFAULT 0,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_st_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_st_stage FOREIGN KEY (stage_id) REFERENCES onboarding_stages (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_st_user FOREIGN KEY (assigned_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_onb_st_stage ON onboarding_stage_tasks (stage_id, sort_order);

-- 3. Extend onboarding_document_configs with stage assignment, uploader, and active/sort
ALTER TABLE onboarding_document_configs ADD COLUMN stage_id UUID;
ALTER TABLE onboarding_document_configs ADD COLUMN stage_code VARCHAR(80);
ALTER TABLE onboarding_document_configs ADD COLUMN uploaded_by_role VARCHAR(50) NOT NULL DEFAULT 'EMPLOYEE';
ALTER TABLE onboarding_document_configs ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 1;
ALTER TABLE onboarding_document_configs ADD CONSTRAINT fk_onb_doc_cfg_stage FOREIGN KEY (stage_id) REFERENCES onboarding_stages (id) ON DELETE SET NULL;

-- 4. Extend onboarding_documents with stage link & remarks (preserving existing documents safely)
ALTER TABLE onboarding_documents ADD COLUMN stage_id UUID;
ALTER TABLE onboarding_documents ADD COLUMN stage_code VARCHAR(80);
ALTER TABLE onboarding_documents ADD COLUMN remarks TEXT;
ALTER TABLE onboarding_documents ADD CONSTRAINT fk_onb_doc_stage FOREIGN KEY (stage_id) REFERENCES onboarding_stages (id) ON DELETE SET NULL;

-- 5. Extend onboarding_records with current_stage_id (links to configurable stage)
ALTER TABLE onboarding_records ADD COLUMN current_stage_id UUID;
ALTER TABLE onboarding_records ADD CONSTRAINT fk_onb_rec_stage FOREIGN KEY (current_stage_id) REFERENCES onboarding_stages (id) ON DELETE SET NULL;

-- 6. Extend onboarding_tasks with configurable stage reference, mandatory, assigned_to_type, sort_order
ALTER TABLE onboarding_tasks ADD COLUMN stage_id UUID;
ALTER TABLE onboarding_tasks ADD COLUMN stage_code VARCHAR(80);
ALTER TABLE onboarding_tasks ADD COLUMN assigned_to_type VARCHAR(50) NOT NULL DEFAULT 'HR';
ALTER TABLE onboarding_tasks ADD COLUMN mandatory BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE onboarding_tasks ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 1;
ALTER TABLE onboarding_tasks ADD COLUMN remarks TEXT;
ALTER TABLE onboarding_tasks ADD CONSTRAINT fk_onb_task_stage FOREIGN KEY (stage_id) REFERENCES onboarding_stages (id) ON DELETE SET NULL;

-- 7. Configurable Employee Information Form Fields
CREATE TABLE onboarding_form_fields (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    section_name VARCHAR(120) NOT NULL, -- e.g. Personal Information, Emergency Contact, Bank Details, Education, Previous Employment, Address
    field_key VARCHAR(100) NOT NULL,
    field_label VARCHAR(200) NOT NULL,
    field_type VARCHAR(40) NOT NULL DEFAULT 'TEXT', -- TEXT, NUMBER, DATE, DROPDOWN, EMAIL, PHONE, FILE_UPLOAD, TEXTAREA
    options_json TEXT,
    placeholder VARCHAR(255),
    mandatory BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    stage_id UUID,
    stage_code VARCHAR(80),
    sort_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_ff_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_ff_stage FOREIGN KEY (stage_id) REFERENCES onboarding_stages (id) ON DELETE SET NULL,
    CONSTRAINT uk_onb_ff_company_key UNIQUE (company_id, field_key)
);

CREATE INDEX idx_onb_ff_company ON onboarding_form_fields (company_id, sort_order);

-- 8. Employee Form Responses per Onboarding Record
CREATE TABLE onboarding_form_responses (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    onboarding_id UUID NOT NULL,
    field_id UUID,
    field_key VARCHAR(100) NOT NULL,
    field_value TEXT,
    submitted_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_fr_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_fr_onb FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_fr_field FOREIGN KEY (field_id) REFERENCES onboarding_form_fields (id) ON DELETE SET NULL,
    CONSTRAINT fk_onb_fr_user FOREIGN KEY (submitted_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uk_onb_fr_onb_key UNIQUE (onboarding_id, field_key)
);
