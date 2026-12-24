-- ============================================================================
-- V44: Corporate Resignation & Complete Employee Offboarding Workflow
--   1. New RBAC permissions for Resignation, Manager Review, Settlement, Interview
--   2. Extend company_memberships with contractual notice_period_days
--   3. Extend offboarding_cases with resignation link, notice period & exception exit fields
--   4. Create offboarding_resignation_requests & offboarding_resignation_history
--   5. Create offboarding_exit_interviews
--   6. Create offboarding_final_settlements
--   7. Create offboarding_documents
-- ============================================================================

-- 1. RBAC Permissions
INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at)
SELECT CAST(v.id AS UUID), m.id, v.code, v.name, 'OFFBOARDING', 'COMPANY', v.description, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM modules m
CROSS JOIN (
    VALUES
        ('20000000-0000-0000-0000-000000000613', 'offboarding.resignation.self', 'Submit & Track Own Resignation', 'Submit resignation request, upload letter, respond to clarifications, and request withdrawal'),
        ('20000000-0000-0000-0000-000000000614', 'offboarding.resignation.manage', 'Manage Employee Resignations', 'Review, accept, decline, request clarification, amend LWD, and approve resignation withdrawals'),
        ('20000000-0000-0000-0000-000000000615', 'offboarding.resignation.manager', 'Manager Resignation Recommendation', 'Submit reporting manager recommendation and retention comments on team resignations'),
        ('20000000-0000-0000-0000-000000000616', 'offboarding.settlement.manage', 'Manage Final Off-Boarding Settlement', 'Compute, approve, and settle employee full and final settlement'),
        ('20000000-0000-0000-0000-000000000617', 'offboarding.interview.manage', 'Manage Exit Interviews & Confidential Notes', 'Schedule exit interviews, record feedback, and access confidential HR exit notes')
) AS v(id, code, name, description)
WHERE m.code = 'OFFBOARDING'
  AND NOT EXISTS (SELECT 1 FROM permissions p WHERE p.code = v.code);

-- Grant full resignation/settlement/interview permissions to COMPANY_ADMIN & HR_MANAGER
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('COMPANY_ADMIN', 'HR_MANAGER')
  AND p.code IN (
      'offboarding.resignation.self',
      'offboarding.resignation.manage',
      'offboarding.resignation.manager',
      'offboarding.settlement.manage',
      'offboarding.interview.manage'
  )
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Grant self resignation & manager recommendation to MANAGER & TEAM_LEAD
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('MANAGER', 'TEAM_LEAD')
  AND p.code IN ('offboarding.resignation.self', 'offboarding.resignation.manager')
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Grant self resignation to EMPLOYEE, IT_ADMIN, FINANCE_MANAGER, RECRUITER
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('EMPLOYEE', 'IT_ADMIN', 'FINANCE_MANAGER', 'RECRUITER')
  AND p.code = 'offboarding.resignation.self'
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Grant settlement management to FINANCE_MANAGER
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'FINANCE_MANAGER'
  AND p.code = 'offboarding.settlement.manage'
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 2. Extend company_memberships with contractual notice_period_days
ALTER TABLE company_memberships ADD COLUMN IF NOT EXISTS notice_period_days INTEGER DEFAULT 30;

-- 3. Extend offboarding_cases with resignation & notice period fields
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS resignation_request_id UUID;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS resignation_accepted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS notice_period_start_date DATE;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS approved_last_working_day DATE;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS early_release_requested BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS early_release_approved BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS notice_waived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS notice_waiver_reason TEXT;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS notice_buyout_amount NUMERIC(14, 2) NOT NULL DEFAULT 0;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS hr_owner_id UUID;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS is_non_resignation_exit BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS exception_authorization_reason TEXT;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS cancelled_by UUID;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE offboarding_cases
    ADD CONSTRAINT fk_ob_case_hr_owner FOREIGN KEY (hr_owner_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE offboarding_cases
    ADD CONSTRAINT fk_ob_case_cancelled_by FOREIGN KEY (cancelled_by) REFERENCES users (id) ON DELETE SET NULL;

-- 4. Resignation Requests Table
CREATE TABLE IF NOT EXISTS offboarding_resignation_requests (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    request_code VARCHAR(40) NOT NULL,
    membership_id UUID NOT NULL,
    employee_user_id UUID NOT NULL,
    employee_id_code VARCHAR(50),
    employee_name VARCHAR(200) NOT NULL,
    employee_email VARCHAR(255),
    department_name VARCHAR(200),
    designation VARCHAR(200),
    reporting_manager_id UUID,
    reporting_manager_name VARCHAR(200),
    submission_date DATE NOT NULL,
    proposed_last_working_day DATE NOT NULL,
    approved_last_working_day DATE,
    contractual_notice_days INTEGER NOT NULL DEFAULT 30,
    reason VARCHAR(200) NOT NULL,
    detailed_explanation TEXT NOT NULL,
    letter_filename VARCHAR(255) NOT NULL,
    letter_content_type VARCHAR(150) NOT NULL,
    letter_data BYTEA NOT NULL,
    support_doc_filename VARCHAR(255),
    support_doc_content_type VARCHAR(150),
    support_doc_data BYTEA,
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING_HR_REVIEW',
    hr_reviewer_id UUID,
    hr_reviewed_at TIMESTAMP WITH TIME ZONE,
    hr_decision_remarks TEXT,
    lwd_change_reason TEXT,
    manager_recommendation VARCHAR(40),
    manager_comments TEXT,
    manager_reviewed_by UUID,
    manager_reviewed_at TIMESTAMP WITH TIME ZONE,
    withdrawal_reason TEXT,
    withdrawal_requested_at TIMESTAMP WITH TIME ZONE,
    withdrawal_reviewed_by UUID,
    withdrawal_reviewed_at TIMESTAMP WITH TIME ZONE,
    withdrawal_decision_remarks TEXT,
    offboarding_case_id UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_ob_res_code UNIQUE (company_id, request_code),
    CONSTRAINT fk_ob_res_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_res_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_res_emp_user FOREIGN KEY (employee_user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_res_mgr_user FOREIGN KEY (reporting_manager_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_res_hr_user FOREIGN KEY (hr_reviewer_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_res_mgr_rev FOREIGN KEY (manager_reviewed_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_res_wd_rev FOREIGN KEY (withdrawal_reviewed_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_res_ob_case FOREIGN KEY (offboarding_case_id) REFERENCES offboarding_cases (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ob_res_company_status ON offboarding_resignation_requests (company_id, status);
CREATE INDEX IF NOT EXISTS idx_ob_res_membership ON offboarding_resignation_requests (company_id, membership_id);

-- 5. Resignation Review & Clarification History Table
CREATE TABLE IF NOT EXISTS offboarding_resignation_history (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    resignation_request_id UUID NOT NULL,
    action_type VARCHAR(50) NOT NULL,
    previous_status VARCHAR(40),
    new_status VARCHAR(40),
    actor_user_id UUID,
    actor_name VARCHAR(200),
    actor_role VARCHAR(80),
    remarks TEXT,
    attachment_filename VARCHAR(255),
    attachment_content_type VARCHAR(150),
    attachment_data BYTEA,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_rh_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_rh_req FOREIGN KEY (resignation_request_id) REFERENCES offboarding_resignation_requests (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_rh_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ob_rh_req ON offboarding_resignation_history (resignation_request_id, created_at);

-- 6. Exit Interviews Table
CREATE TABLE IF NOT EXISTS offboarding_exit_interviews (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    offboarding_case_id UUID NOT NULL,
    scheduled_at TIMESTAMP WITH TIME ZONE,
    conducted_at TIMESTAMP WITH TIME ZONE,
    interviewer_user_id UUID,
    interviewer_name VARCHAR(200),
    reason_for_leaving VARCHAR(250),
    satisfaction_rating INTEGER,
    would_recommend BOOLEAN,
    employee_feedback TEXT,
    confidential_hr_comments TEXT,
    status VARCHAR(40) NOT NULL DEFAULT 'SCHEDULED',
    created_by UUID,
    updated_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_ob_ei_case UNIQUE (offboarding_case_id),
    CONSTRAINT fk_ob_ei_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_ei_case FOREIGN KEY (offboarding_case_id) REFERENCES offboarding_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_ei_interviewer FOREIGN KEY (interviewer_user_id) REFERENCES users (id) ON DELETE SET NULL
);

-- 7. Final Settlements Table
CREATE TABLE IF NOT EXISTS offboarding_final_settlements (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    offboarding_case_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    payroll_record_id UUID,
    outstanding_salary NUMERIC(14, 2) NOT NULL DEFAULT 0,
    unpaid_salary NUMERIC(14, 2) NOT NULL DEFAULT 0,
    leave_encashment NUMERIC(14, 2) NOT NULL DEFAULT 0,
    approved_reimbursements NUMERIC(14, 2) NOT NULL DEFAULT 0,
    notice_period_recovery NUMERIC(14, 2) NOT NULL DEFAULT 0,
    asset_recovery_charges NUMERIC(14, 2) NOT NULL DEFAULT 0,
    other_recoveries NUMERIC(14, 2) NOT NULL DEFAULT 0,
    applicable_deductions NUMERIC(14, 2) NOT NULL DEFAULT 0,
    pending_unverified_charges NUMERIC(14, 2) NOT NULL DEFAULT 0,
    net_final_settlement NUMERIC(14, 2) NOT NULL DEFAULT 0,
    status VARCHAR(40) NOT NULL DEFAULT 'DRAFT',
    remarks TEXT,
    approved_by UUID,
    approved_at TIMESTAMP WITH TIME ZONE,
    paid_by UUID,
    payment_date DATE,
    transaction_reference VARCHAR(150),
    created_by UUID,
    updated_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_ob_fs_case UNIQUE (offboarding_case_id),
    CONSTRAINT fk_ob_fs_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_fs_case FOREIGN KEY (offboarding_case_id) REFERENCES offboarding_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_fs_mem FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_fs_app_user FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_fs_paid_user FOREIGN KEY (paid_by) REFERENCES users (id) ON DELETE SET NULL
);

-- 8. Off-Boarding Exit Documents Table
CREATE TABLE IF NOT EXISTS offboarding_documents (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    offboarding_case_id UUID,
    resignation_request_id UUID,
    document_type VARCHAR(60) NOT NULL,
    title VARCHAR(200) NOT NULL,
    filename VARCHAR(255) NOT NULL,
    content_type VARCHAR(150) NOT NULL,
    content_text TEXT NOT NULL,
    generated_by UUID,
    generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_doc_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_doc_case FOREIGN KEY (offboarding_case_id) REFERENCES offboarding_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_doc_res FOREIGN KEY (resignation_request_id) REFERENCES offboarding_resignation_requests (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_doc_user FOREIGN KEY (generated_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ob_doc_case ON offboarding_documents (company_id, offboarding_case_id);
CREATE INDEX IF NOT EXISTS idx_ob_doc_res ON offboarding_documents (company_id, resignation_request_id);
