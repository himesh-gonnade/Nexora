-- ============================================================================
-- V17: Candidate-to-Employee Conversion, Account Activation & Manager Hierarchy
-- ============================================================================

-- 1. New Permissions for Employee Conversion, Self-Service Employee Onboarding, and Manager Approvals
INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at) VALUES
('20000000-0000-0000-0000-000000000220', '10000000-0000-0000-0000-000000000001', 'hiring.conversion.view', 'View Employee Conversion', 'HIRING', 'COMPANY', 'View accepted candidates ready for employee conversion', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000221', '10000000-0000-0000-0000-000000000001', 'hiring.conversion.manage', 'Convert Candidate to Employee', 'HIRING', 'COMPANY', 'Create official employee accounts from accepted offers', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000222', '10000000-0000-0000-0000-000000000002', 'onboarding.self.view', 'Employee Self-Service Onboarding', 'ONBOARDING', 'COMPANY', 'Access own onboarding checklist, documents, and profile', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000223', NULL, 'manager.team.view', 'View Assigned Team', 'COMPANY', 'COMPANY', 'View direct reports and monitor their onboarding progress', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000224', NULL, 'manager.approvals.manage', 'Manage Team Approvals', 'COMPANY', 'COMPANY', 'Review and approve onboarding tasks assigned for manager approval', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Grant conversion & manager permissions to COMPANY_ADMIN and HR_MANAGER
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('COMPANY_ADMIN', 'HR_MANAGER')
  AND p.code IN ('hiring.conversion.view', 'hiring.conversion.manage', 'onboarding.self.view', 'manager.team.view', 'manager.approvals.manage')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 2. System Role Templates for Employee, Team Lead, and Manager
INSERT INTO roles (id, company_id, name, code, scope, is_system, description, created_at, updated_at) VALUES
('30000000-0000-0000-0000-000000000004', NULL, 'Employee', 'EMPLOYEE', 'COMPANY', TRUE, 'Standard employee role with self-service onboarding access', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('30000000-0000-0000-0000-000000000005', NULL, 'Team Lead', 'TEAM_LEAD', 'COMPANY', TRUE, 'Team Lead with self-service onboarding and team visibility', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('30000000-0000-0000-0000-000000000006', NULL, 'Manager', 'MANAGER', 'COMPANY', TRUE, 'Reporting Manager with team oversight and onboarding approvals', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Grant EMPLOYEE permissions
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT '30000000-0000-0000-0000-000000000004', p.id, CURRENT_TIMESTAMP
FROM permissions p
WHERE p.code IN ('onboarding.self.view')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = '30000000-0000-0000-0000-000000000004' AND rp.permission_id = p.id
  );

-- Grant TEAM_LEAD permissions
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT '30000000-0000-0000-0000-000000000005', p.id, CURRENT_TIMESTAMP
FROM permissions p
WHERE p.code IN ('onboarding.self.view', 'manager.team.view', 'manager.approvals.manage')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = '30000000-0000-0000-0000-000000000005' AND rp.permission_id = p.id
  );

-- Grant MANAGER permissions
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT '30000000-0000-0000-0000-000000000006', p.id, CURRENT_TIMESTAMP
FROM permissions p
WHERE p.code IN ('onboarding.self.view', 'manager.team.view', 'manager.approvals.manage', 'onboarding.hires.view', 'onboarding.tasks.view')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = '30000000-0000-0000-0000-000000000006' AND rp.permission_id = p.id
  );

-- 3. Extend company_memberships with employee profile, hierarchy, conversion links & separate status fields
ALTER TABLE company_memberships ADD COLUMN employee_id VARCHAR(50);
ALTER TABLE company_memberships ADD COLUMN designation VARCHAR(200);
ALTER TABLE company_memberships ADD COLUMN employment_type VARCHAR(50);
ALTER TABLE company_memberships ADD COLUMN work_location VARCHAR(200);
ALTER TABLE company_memberships ADD COLUMN joining_date DATE;
ALTER TABLE company_memberships ADD COLUMN personal_email VARCHAR(255);
ALTER TABLE company_memberships ADD COLUMN address TEXT;
ALTER TABLE company_memberships ADD COLUMN reporting_manager_id UUID;
ALTER TABLE company_memberships ADD COLUMN source_candidate_user_id UUID;
ALTER TABLE company_memberships ADD COLUMN source_candidate_record_id UUID;
ALTER TABLE company_memberships ADD COLUMN source_application_id UUID;
ALTER TABLE company_memberships ADD COLUMN source_offer_id UUID;
ALTER TABLE company_memberships ADD COLUMN account_activation_status VARCHAR(50) NOT NULL DEFAULT 'ACTIVATED';
ALTER TABLE company_memberships ADD COLUMN employment_status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE';

ALTER TABLE company_memberships ADD CONSTRAINT fk_cm_reporting_manager FOREIGN KEY (reporting_manager_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE company_memberships ADD CONSTRAINT fk_cm_source_cand_user FOREIGN KEY (source_candidate_user_id) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE company_memberships ADD CONSTRAINT fk_cm_source_cand_rec FOREIGN KEY (source_candidate_record_id) REFERENCES candidates (id) ON DELETE SET NULL;
ALTER TABLE company_memberships ADD CONSTRAINT fk_cm_source_app FOREIGN KEY (source_application_id) REFERENCES job_applications (id) ON DELETE SET NULL;
ALTER TABLE company_memberships ADD CONSTRAINT fk_cm_source_offer FOREIGN KEY (source_offer_id) REFERENCES offer_letters (id) ON DELETE SET NULL;
ALTER TABLE company_memberships ADD CONSTRAINT uk_cm_company_employee_id UNIQUE (company_id, employee_id);

CREATE INDEX idx_cm_reporting_manager ON company_memberships (company_id, reporting_manager_id);
CREATE INDEX idx_cm_source_offer ON company_memberships (source_offer_id);

-- 4. Membership-level extra permissions (for per-employee permission customization)
CREATE TABLE membership_permissions (
    membership_id UUID NOT NULL,
    permission_id UUID NOT NULL,
    PRIMARY KEY (membership_id, permission_id),
    CONSTRAINT fk_mp_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT fk_mp_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
);

-- 5. Secure, time-limited employee account activation tokens
CREATE TABLE employee_activation_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    company_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_eat_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_eat_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_eat_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE
);

CREATE INDEX idx_eat_user_id ON employee_activation_tokens (user_id);

-- 6. Link onboarding_records to official employee User & Employee ID
ALTER TABLE onboarding_records ADD COLUMN employee_user_id UUID;
ALTER TABLE onboarding_records ADD COLUMN employee_id_code VARCHAR(50);
ALTER TABLE onboarding_records ADD CONSTRAINT fk_onb_employee_user FOREIGN KEY (employee_user_id) REFERENCES users (id) ON DELETE SET NULL;
CREATE INDEX idx_onb_employee_user ON onboarding_records (employee_user_id);

-- 7. Support managerial approval on onboarding_tasks
ALTER TABLE onboarding_tasks ADD COLUMN requires_manager_approval BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE onboarding_tasks ADD COLUMN manager_approved BOOLEAN;
ALTER TABLE onboarding_tasks ADD COLUMN manager_approved_by UUID;
ALTER TABLE onboarding_tasks ADD COLUMN manager_approved_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE onboarding_tasks ADD COLUMN manager_approval_notes TEXT;
ALTER TABLE onboarding_tasks ADD CONSTRAINT fk_onb_task_mgr_approver FOREIGN KEY (manager_approved_by) REFERENCES users (id) ON DELETE SET NULL;
