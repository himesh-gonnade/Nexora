-- ============================================================================
-- V11: Full Multi-Tenant Onboarding Module Schema & Granular Permissions
-- ============================================================================

-- 1. Granular Onboarding Submodule & Action Permissions
INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at) VALUES
('20000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000002', 'onboarding.dashboard.view', 'View Onboarding Dashboard', 'ONBOARDING', 'COMPANY', 'View onboarding overview dashboard and metrics', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000102', '10000000-0000-0000-0000-000000000002', 'onboarding.hires.view', 'View New Hires', 'ONBOARDING', 'COMPANY', 'View new hires in onboarding', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000103', '10000000-0000-0000-0000-000000000002', 'onboarding.hires.create', 'Create New Hire Onboarding', 'ONBOARDING', 'COMPANY', 'Create or import new hire onboarding records', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000104', '10000000-0000-0000-0000-000000000002', 'onboarding.hires.edit', 'Edit New Hire Onboarding', 'ONBOARDING', 'COMPANY', 'Modify joining dates, templates, and onboarding status', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000105', '10000000-0000-0000-0000-000000000002', 'onboarding.hires.delete', 'Cancel/Delete Onboarding', 'ONBOARDING', 'COMPANY', 'Cancel or delete onboarding records', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000106', '10000000-0000-0000-0000-000000000002', 'onboarding.hires.approve', 'Activate New Hire Employee', 'ONBOARDING', 'COMPANY', 'Confirm joining and activate employee in Core HR', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000107', '10000000-0000-0000-0000-000000000002', 'onboarding.hires.assign', 'Assign Onboarding Coordinator', 'ONBOARDING', 'COMPANY', 'Assign coordinator and reporting manager to new hires', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('20000000-0000-0000-0000-000000000110', '10000000-0000-0000-0000-000000000002', 'onboarding.documents.view', 'View Onboarding Documents', 'ONBOARDING', 'COMPANY', 'View and download uploaded employee verification documents', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000111', '10000000-0000-0000-0000-000000000002', 'onboarding.documents.create', 'Upload Onboarding Documents', 'ONBOARDING', 'COMPANY', 'Upload documents on behalf of new hires', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000112', '10000000-0000-0000-0000-000000000002', 'onboarding.documents.approve', 'Approve Onboarding Documents', 'ONBOARDING', 'COMPANY', 'Verify and approve employee documents', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000113', '10000000-0000-0000-0000-000000000002', 'onboarding.documents.reject', 'Reject Onboarding Documents', 'ONBOARDING', 'COMPANY', 'Reject documents and request re-upload', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000114', '10000000-0000-0000-0000-000000000002', 'onboarding.documents.delete', 'Delete Onboarding Documents', 'ONBOARDING', 'COMPANY', 'Remove onboarding document records', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('20000000-0000-0000-0000-000000000120', '10000000-0000-0000-0000-000000000002', 'onboarding.agreements.view', 'View Agreements', 'ONBOARDING', 'COMPANY', 'View employment agreements and signature status', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000121', '10000000-0000-0000-0000-000000000002', 'onboarding.agreements.create', 'Create Agreement Templates', 'ONBOARDING', 'COMPANY', 'Create and upload agreement templates', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000122', '10000000-0000-0000-0000-000000000002', 'onboarding.agreements.edit', 'Edit Agreements', 'ONBOARDING', 'COMPANY', 'Update agreement templates and e-signature status', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000123', '10000000-0000-0000-0000-000000000002', 'onboarding.agreements.delete', 'Delete Agreements', 'ONBOARDING', 'COMPANY', 'Delete agreement templates', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000124', '10000000-0000-0000-0000-000000000002', 'onboarding.agreements.assign', 'Assign Agreements', 'ONBOARDING', 'COMPANY', 'Assign agreements to new hires for signature', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('20000000-0000-0000-0000-000000000130', '10000000-0000-0000-0000-000000000002', 'onboarding.tasks.create', 'Create Onboarding Tasks', 'ONBOARDING', 'COMPANY', 'Create new onboarding tasks', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000131', '10000000-0000-0000-0000-000000000002', 'onboarding.tasks.edit', 'Edit Onboarding Tasks', 'ONBOARDING', 'COMPANY', 'Edit onboarding task details and status', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000132', '10000000-0000-0000-0000-000000000002', 'onboarding.tasks.delete', 'Delete Onboarding Tasks', 'ONBOARDING', 'COMPANY', 'Delete onboarding tasks', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000133', '10000000-0000-0000-0000-000000000002', 'onboarding.tasks.approve', 'Approve Onboarding Tasks', 'ONBOARDING', 'COMPANY', 'Approve tasks requiring sign-off', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000134', '10000000-0000-0000-0000-000000000002', 'onboarding.tasks.assign', 'Assign Onboarding Tasks', 'ONBOARDING', 'COMPANY', 'Reassign onboarding tasks to team members', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('20000000-0000-0000-0000-000000000140', '10000000-0000-0000-0000-000000000002', 'onboarding.it.view', 'View IT & Asset Allocation', 'ONBOARDING', 'COMPANY', 'View IT provisioning and hardware asset allocations', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000141', '10000000-0000-0000-0000-000000000002', 'onboarding.it.create', 'Create IT Provisioning', 'ONBOARDING', 'COMPANY', 'Provision corporate email, SSO, and request assets', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000142', '10000000-0000-0000-0000-000000000002', 'onboarding.it.edit', 'Edit IT & Asset Allocation', 'ONBOARDING', 'COMPANY', 'Update IT provisioning and asset allocation status', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000143', '10000000-0000-0000-0000-000000000002', 'onboarding.it.assign', 'Assign IT Assets', 'ONBOARDING', 'COMPANY', 'Allocate laptops, ID cards, and software licenses', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('20000000-0000-0000-0000-000000000150', '10000000-0000-0000-0000-000000000002', 'onboarding.payroll.view', 'View Payroll & Bank Setup', 'ONBOARDING', 'COMPANY', 'View sensitive employee bank, PAN, and salary setup', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000151', '10000000-0000-0000-0000-000000000002', 'onboarding.payroll.create', 'Create Payroll Setup', 'ONBOARDING', 'COMPANY', 'Initialize payroll and bank details for new hires', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000152', '10000000-0000-0000-0000-000000000002', 'onboarding.payroll.edit', 'Edit Payroll Setup', 'ONBOARDING', 'COMPANY', 'Update employee bank, tax, and CTC setup', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000153', '10000000-0000-0000-0000-000000000002', 'onboarding.payroll.approve', 'Approve Payroll Setup', 'ONBOARDING', 'COMPANY', 'Verify and approve employee payroll setup', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000154', '10000000-0000-0000-0000-000000000002', 'onboarding.payroll.reject', 'Reject Payroll Setup', 'ONBOARDING', 'COMPANY', 'Reject payroll details and request correction', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('20000000-0000-0000-0000-000000000160', '10000000-0000-0000-0000-000000000002', 'onboarding.orientation.view', 'View Orientation & Training', 'ONBOARDING', 'COMPANY', 'View orientation schedules and training assignments', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000161', '10000000-0000-0000-0000-000000000002', 'onboarding.orientation.create', 'Schedule Orientation & Training', 'ONBOARDING', 'COMPANY', 'Schedule orientation sessions and assign training', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000162', '10000000-0000-0000-0000-000000000002', 'onboarding.orientation.edit', 'Edit Orientation & Training', 'ONBOARDING', 'COMPANY', 'Update orientation attendance, status, and templates', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000163', '10000000-0000-0000-0000-000000000002', 'onboarding.orientation.delete', 'Delete Orientation & Training', 'ONBOARDING', 'COMPANY', 'Cancel or delete orientation sessions', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000164', '10000000-0000-0000-0000-000000000002', 'onboarding.orientation.assign', 'Assign Orientation Coordinator', 'ONBOARDING', 'COMPANY', 'Assign orientation coordinators and templates', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('20000000-0000-0000-0000-000000000170', '10000000-0000-0000-0000-000000000002', 'onboarding.settings.view', 'View Onboarding Settings', 'ONBOARDING', 'COMPANY', 'View onboarding templates, document rules, and workflow settings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000171', '10000000-0000-0000-0000-000000000002', 'onboarding.settings.create', 'Create Onboarding Settings', 'ONBOARDING', 'COMPANY', 'Create onboarding templates and document configurations', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000172', '10000000-0000-0000-0000-000000000002', 'onboarding.settings.edit', 'Edit Onboarding Settings', 'ONBOARDING', 'COMPANY', 'Update onboarding templates and workflow rules', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000173', '10000000-0000-0000-0000-000000000002', 'onboarding.settings.delete', 'Delete Onboarding Settings', 'ONBOARDING', 'COMPANY', 'Delete onboarding templates and document configurations', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

('20000000-0000-0000-0000-000000000180', '10000000-0000-0000-0000-000000000002', 'onboarding.reports.view', 'View Onboarding Reports', 'ONBOARDING', 'COMPANY', 'View onboarding analytics and compliance reports', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000181', '10000000-0000-0000-0000-000000000002', 'onboarding.reports.export', 'Export Onboarding Reports', 'ONBOARDING', 'COMPANY', 'Export onboarding reports as CSV', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Grant all new ONBOARDING permissions to system COMPANY_ADMIN template and existing COMPANY_ADMIN company roles
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'COMPANY_ADMIN'
  AND p.category = 'ONBOARDING'
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 2. Onboarding Templates & Template Tasks
CREATE TABLE onboarding_templates (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    department_id UUID,
    designation VARCHAR(200),
    employment_type VARCHAR(50),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_templates_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_templates_dept FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL,
    CONSTRAINT fk_onb_templates_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_onb_templates_company_id ON onboarding_templates (company_id);

CREATE TABLE onboarding_template_tasks (
    id UUID PRIMARY KEY,
    template_id UUID NOT NULL,
    company_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    assigned_department VARCHAR(50) NOT NULL DEFAULT 'HR',
    default_owner_role VARCHAR(100),
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    due_days_offset INTEGER NOT NULL DEFAULT 0,
    approval_required BOOLEAN NOT NULL DEFAULT FALSE,
    dependency_order INTEGER,
    stage VARCHAR(50) NOT NULL DEFAULT 'PRE_JOINING',
    condition_expression VARCHAR(255),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_tpl_tasks_template FOREIGN KEY (template_id) REFERENCES onboarding_templates (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_tpl_tasks_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
);

CREATE INDEX idx_onb_tpl_tasks_template_id ON onboarding_template_tasks (template_id);

-- 3. Enhance onboarding_records
ALTER TABLE onboarding_records ADD COLUMN template_id UUID;
ALTER TABLE onboarding_records ADD COLUMN department_id UUID;
ALTER TABLE onboarding_records ADD COLUMN coordinator_user_id UUID;
ALTER TABLE onboarding_records ADD COLUMN reporting_manager_id UUID;
ALTER TABLE onboarding_records ADD COLUMN offered_ctc VARCHAR(100);
ALTER TABLE onboarding_records ADD COLUMN recruitment_source VARCHAR(150);
ALTER TABLE onboarding_records ADD COLUMN lifecycle_stage VARCHAR(50) NOT NULL DEFAULT 'OFFER_ACCEPTED';
ALTER TABLE onboarding_records ADD COLUMN activation_status VARCHAR(50) NOT NULL DEFAULT 'NOT_ACTIVATED';
ALTER TABLE onboarding_records ADD COLUMN activated_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE onboarding_records ADD COLUMN activated_membership_id UUID;
ALTER TABLE onboarding_records ADD COLUMN joining_confirmed BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE onboarding_records ADD COLUMN joining_confirmed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE onboarding_records ADD COLUMN hold_reason TEXT;
ALTER TABLE onboarding_records ADD COLUMN cancellation_reason TEXT;
ALTER TABLE onboarding_records ADD COLUMN completed_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE onboarding_records ADD CONSTRAINT fk_onb_records_template FOREIGN KEY (template_id) REFERENCES onboarding_templates (id) ON DELETE SET NULL;
ALTER TABLE onboarding_records ADD CONSTRAINT fk_onb_records_dept FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL;
ALTER TABLE onboarding_records ADD CONSTRAINT fk_onb_records_coord FOREIGN KEY (coordinator_user_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE onboarding_records ADD CONSTRAINT fk_onb_records_mgr FOREIGN KEY (reporting_manager_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE onboarding_records ADD CONSTRAINT fk_onb_records_membership FOREIGN KEY (activated_membership_id) REFERENCES company_memberships (id) ON DELETE SET NULL;

-- 4. Employee Onboarding Profile
CREATE TABLE employee_onboarding_profiles (
    id UUID PRIMARY KEY,
    onboarding_id UUID NOT NULL,
    company_id UUID NOT NULL,
    user_id UUID NOT NULL,
    phone VARCHAR(50),
    personal_email VARCHAR(255),
    date_of_birth DATE,
    address TEXT,
    emergency_contact_name VARCHAR(150),
    emergency_contact_phone VARCHAR(50),
    blood_group VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_emp_onb_prof_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_emp_onb_prof_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_emp_onb_prof_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uk_emp_onb_prof_onboarding UNIQUE (onboarding_id)
);

-- 5. Enhance onboarding_tasks
ALTER TABLE onboarding_tasks ADD COLUMN assigned_department VARCHAR(50) NOT NULL DEFAULT 'HR';
ALTER TABLE onboarding_tasks ADD COLUMN assigned_to_user_id UUID;
ALTER TABLE onboarding_tasks ADD COLUMN priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM';
ALTER TABLE onboarding_tasks ADD COLUMN stage VARCHAR(50) NOT NULL DEFAULT 'PRE_JOINING';
ALTER TABLE onboarding_tasks ADD COLUMN approval_required BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE onboarding_tasks ADD COLUMN approved_by UUID;
ALTER TABLE onboarding_tasks ADD COLUMN approved_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE onboarding_tasks ADD COLUMN depends_on_task_id UUID;
ALTER TABLE onboarding_tasks ADD COLUMN attachment_name VARCHAR(255);
ALTER TABLE onboarding_tasks ADD COLUMN comments TEXT;
ALTER TABLE onboarding_tasks ADD COLUMN reminder_sent_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE onboarding_tasks ADD CONSTRAINT fk_onb_tasks_assignee FOREIGN KEY (assigned_to_user_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE onboarding_tasks ADD CONSTRAINT fk_onb_tasks_approver FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE onboarding_tasks ADD CONSTRAINT fk_onb_tasks_dep FOREIGN KEY (depends_on_task_id) REFERENCES onboarding_tasks (id) ON DELETE SET NULL;

-- 6. Document Configuration & Verification
CREATE TABLE onboarding_document_configs (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    category VARCHAR(80) NOT NULL,
    document_name VARCHAR(200) NOT NULL,
    description TEXT,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    verification_required BOOLEAN NOT NULL DEFAULT TRUE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_doc_cfg_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
);

CREATE INDEX idx_onb_doc_cfg_company ON onboarding_document_configs (company_id);

CREATE TABLE onboarding_documents (
    id UUID PRIMARY KEY,
    onboarding_id UUID NOT NULL,
    company_id UUID NOT NULL,
    config_id UUID,
    category VARCHAR(80) NOT NULL,
    document_name VARCHAR(200) NOT NULL,
    file_name VARCHAR(255),
    content_type VARCHAR(150),
    file_size_bytes BIGINT,
    file_data BYTEA,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING_UPLOAD',
    rejection_reason TEXT,
    uploaded_by UUID,
    uploaded_at TIMESTAMP WITH TIME ZONE,
    verified_by UUID,
    verified_at TIMESTAMP WITH TIME ZONE,
    version_number INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_docs_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_docs_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_docs_config FOREIGN KEY (config_id) REFERENCES onboarding_document_configs (id) ON DELETE SET NULL,
    CONSTRAINT fk_onb_docs_uploader FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_onb_docs_verifier FOREIGN KEY (verified_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_onb_docs_company ON onboarding_documents (company_id);
CREATE INDEX idx_onb_docs_onboarding ON onboarding_documents (onboarding_id);

CREATE TABLE document_verifications (
    id UUID PRIMARY KEY,
    document_id UUID NOT NULL,
    company_id UUID NOT NULL,
    action VARCHAR(50) NOT NULL,
    remarks TEXT,
    acted_by UUID,
    acted_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_doc_ver_doc FOREIGN KEY (document_id) REFERENCES onboarding_documents (id) ON DELETE CASCADE,
    CONSTRAINT fk_doc_ver_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_doc_ver_actor FOREIGN KEY (acted_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_doc_ver_document ON document_verifications (document_id);

-- 7. Agreements & E-Signatures
CREATE TABLE agreements (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    agreement_type VARCHAR(60) NOT NULL,
    version VARCHAR(50) NOT NULL DEFAULT '1.0',
    content_text TEXT,
    file_name VARCHAR(255),
    content_type VARCHAR(150),
    file_data BYTEA,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    expiry_days INTEGER,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_agreements_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_agreements_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_agreements_company ON agreements (company_id);

CREATE TABLE agreement_signatures (
    id UUID PRIMARY KEY,
    onboarding_id UUID NOT NULL,
    agreement_id UUID NOT NULL,
    company_id UUID NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    provider_name VARCHAR(100) NOT NULL DEFAULT 'INTERNAL_ESIGN_READY',
    external_envelope_id VARCHAR(255),
    provider_status VARCHAR(100),
    signed_by_user_id UUID,
    signed_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    signature_metadata TEXT,
    signed_file_name VARCHAR(255),
    signed_file_data BYTEA,
    version_number INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_agr_sig_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_agr_sig_agreement FOREIGN KEY (agreement_id) REFERENCES agreements (id) ON DELETE CASCADE,
    CONSTRAINT fk_agr_sig_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_agr_sig_signer FOREIGN KEY (signed_by_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_agr_sig_company ON agreement_signatures (company_id);
CREATE INDEX idx_agr_sig_onboarding ON agreement_signatures (onboarding_id);

-- 8. IT Provisioning & Asset Allocation References
CREATE TABLE it_provisionings (
    id UUID PRIMARY KEY,
    onboarding_id UUID NOT NULL,
    company_id UUID NOT NULL,
    corporate_email VARCHAR(255),
    email_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    sso_account_id VARCHAR(255),
    sso_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    application_access TEXT,
    id_card_number VARCHAR(100),
    id_card_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    software_licenses TEXT,
    notes TEXT,
    provisioned_by UUID,
    provisioned_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_it_prov_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_it_prov_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_it_prov_actor FOREIGN KEY (provisioned_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uk_it_prov_onboarding UNIQUE (onboarding_id)
);

CREATE TABLE asset_allocation_references (
    id UUID PRIMARY KEY,
    onboarding_id UUID NOT NULL,
    company_id UUID NOT NULL,
    asset_type VARCHAR(50) NOT NULL,
    asset_tag VARCHAR(100),
    asset_name VARCHAR(200) NOT NULL,
    external_asset_id UUID,
    serial_number VARCHAR(150),
    status VARCHAR(50) NOT NULL DEFAULT 'REQUESTED',
    allocated_by UUID,
    allocated_at TIMESTAMP WITH TIME ZONE,
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_asset_alloc_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_asset_alloc_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_asset_alloc_actor FOREIGN KEY (allocated_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_asset_alloc_company ON asset_allocation_references (company_id);
CREATE INDEX idx_asset_alloc_onboarding ON asset_allocation_references (onboarding_id);

-- 9. Payroll & Bank Setup
CREATE TABLE payroll_onboarding_details (
    id UUID PRIMARY KEY,
    onboarding_id UUID NOT NULL,
    company_id UUID NOT NULL,
    offered_ctc VARCHAR(100),
    bank_name VARCHAR(150),
    account_holder_name VARCHAR(200),
    account_number_masked VARCHAR(100),
    account_number_encrypted VARCHAR(500),
    ifsc_or_routing_code VARCHAR(50),
    pan_number VARCHAR(50),
    pf_uan_number VARCHAR(50),
    tax_regime VARCHAR(50),
    tax_declarations TEXT,
    salary_structure_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    rejection_reason TEXT,
    verified_by UUID,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_payroll_onb_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_payroll_onb_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_payroll_onb_verifier FOREIGN KEY (verified_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uk_payroll_onb_onboarding UNIQUE (onboarding_id)
);

-- 10. Orientation & Training
CREATE TABLE orientation_templates (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    default_duration_minutes INTEGER NOT NULL DEFAULT 60,
    agenda TEXT,
    materials_info TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_orient_tpl_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
);

CREATE INDEX idx_orient_tpl_company ON orientation_templates (company_id);

CREATE TABLE orientation_sessions (
    id UUID PRIMARY KEY,
    onboarding_id UUID NOT NULL,
    company_id UUID NOT NULL,
    template_id UUID,
    session_type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    coordinator_user_id UUID,
    scheduled_at TIMESTAMP WITH TIME ZONE,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    meeting_link VARCHAR(500),
    location VARCHAR(255),
    materials_url VARCHAR(500),
    status VARCHAR(50) NOT NULL DEFAULT 'SCHEDULED',
    attendance_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    feedback TEXT,
    feedback_rating INTEGER,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_orient_sess_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_orient_sess_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_orient_sess_tpl FOREIGN KEY (template_id) REFERENCES orientation_templates (id) ON DELETE SET NULL,
    CONSTRAINT fk_orient_sess_coord FOREIGN KEY (coordinator_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX idx_orient_sess_company ON orientation_sessions (company_id);
CREATE INDEX idx_orient_sess_onboarding ON orientation_sessions (onboarding_id);

CREATE TABLE training_assignments (
    id UUID PRIMARY KEY,
    onboarding_id UUID NOT NULL,
    company_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    material_url VARCHAR(500),
    due_date DATE,
    status VARCHAR(50) NOT NULL DEFAULT 'ASSIGNED',
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_training_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_training_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
);

CREATE INDEX idx_training_company ON training_assignments (company_id);
CREATE INDEX idx_training_onboarding ON training_assignments (onboarding_id);

-- 11. Tenant Onboarding Settings, Activity Logs & Notifications
CREATE TABLE onboarding_settings (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    auto_start_on_offer_accept BOOLEAN NOT NULL DEFAULT TRUE,
    allow_activation_with_non_critical_tasks BOOLEAN NOT NULL DEFAULT TRUE,
    default_due_days_offset INTEGER NOT NULL DEFAULT 7,
    email_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    in_app_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    task_assignment_alerts BOOLEAN NOT NULL DEFAULT TRUE,
    due_date_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    overdue_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    reminder_days_before_due INTEGER NOT NULL DEFAULT 2,
    default_hr_owner_id UUID,
    default_it_owner_id UUID,
    default_finance_owner_id UUID,
    e_signature_provider VARCHAR(100) NOT NULL DEFAULT 'INTERNAL_ESIGN_READY',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_settings_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_settings_hr FOREIGN KEY (default_hr_owner_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_onb_settings_it FOREIGN KEY (default_it_owner_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_onb_settings_fin FOREIGN KEY (default_finance_owner_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uk_onb_settings_company UNIQUE (company_id)
);

CREATE TABLE onboarding_activity_logs (
    id UUID PRIMARY KEY,
    onboarding_id UUID,
    company_id UUID NOT NULL,
    actor_user_id UUID,
    actor_email VARCHAR(255),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100),
    details TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_act_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_act_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
);

CREATE INDEX idx_onb_act_company ON onboarding_activity_logs (company_id);
CREATE INDEX idx_onb_act_onboarding ON onboarding_activity_logs (onboarding_id);

CREATE TABLE onboarding_notifications (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    onboarding_id UUID,
    recipient_user_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_notif_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_notif_record FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_notif_recipient FOREIGN KEY (recipient_user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX idx_onb_notif_recipient ON onboarding_notifications (recipient_user_id, is_read);
