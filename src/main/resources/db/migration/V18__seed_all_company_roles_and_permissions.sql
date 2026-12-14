-- ============================================================================
-- V18: Seed Complete Set of Company Role Templates & Suitable Permissions
-- ============================================================================

-- 1. Add RECRUITER, FINANCE_MANAGER, and IT_ADMIN system role templates
INSERT INTO roles (id, company_id, name, code, scope, is_system, description, created_at, updated_at) VALUES
('30000000-0000-0000-0000-000000000007', NULL, 'Recruiter', 'RECRUITER', 'COMPANY', TRUE, 'Recruitment specialist for jobs, candidates, interviews, and AI matching', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('30000000-0000-0000-0000-000000000008', NULL, 'Finance Manager', 'FINANCE_MANAGER', 'COMPANY', TRUE, 'Finance and payroll setup manager', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('30000000-0000-0000-0000-000000000009', NULL, 'IT Admin', 'IT_ADMIN', 'COMPANY', TRUE, 'IT provisioning and hardware asset administrator', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- 2. COMPANY_ADMIN: All COMPANY-scoped permissions
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'COMPANY_ADMIN'
  AND p.scope = 'COMPANY'
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 3. HR_MANAGER: All HIRING + ONBOARDING (non-payroll) + Manager + User/Dept view
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'HR_MANAGER'
  AND (
    p.category = 'HIRING'
    OR (p.category = 'ONBOARDING' AND p.code NOT LIKE 'onboarding.payroll.%')
    OR p.code IN ('company.users.view', 'company.departments.manage', 'manager.team.view', 'manager.approvals.manage')
  )
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 4. RECRUITER: Hiring & Candidate pipeline + self-service onboarding
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'RECRUITER'
  AND p.code IN (
    'hiring.jobs.view', 'hiring.jobs.create', 'hiring.jobs.update',
    'hiring.applications.view', 'hiring.applications.manage',
    'hiring.interviews.manage',
    'hiring.candidates.view', 'hiring.candidates.create', 'hiring.candidates.edit',
    'hiring.candidates.upload_resume', 'hiring.candidates.import', 'hiring.candidates.export',
    'hiring.candidates.assign', 'hiring.candidates.talent_pools', 'hiring.candidates.associate_job',
    'hiring.matching.view', 'hiring.matching.run', 'hiring.matching.manage',
    'onboarding.self.view'
  )
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 5. MANAGER: Team oversight, onboarding approvals, interview participation, self-service onboarding
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'MANAGER'
  AND p.code IN (
    'onboarding.self.view', 'manager.team.view', 'manager.approvals.manage',
    'onboarding.dashboard.view', 'onboarding.hires.view', 'onboarding.tasks.view',
    'hiring.applications.view', 'hiring.interviews.manage'
  )
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 6. TEAM_LEAD: Team visibility, approvals, self-service onboarding, interview participation
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'TEAM_LEAD'
  AND p.code IN (
    'onboarding.self.view', 'manager.team.view', 'manager.approvals.manage',
    'onboarding.tasks.view', 'hiring.interviews.manage'
  )
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 7. EMPLOYEE: Self-service onboarding
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'EMPLOYEE'
  AND p.code IN ('onboarding.self.view')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 8. FINANCE_MANAGER: Finance module + Onboarding Payroll & Bank setup
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'FINANCE_MANAGER'
  AND p.code IN (
    'finance.records.view', 'finance.records.manage',
    'onboarding.payroll.view', 'onboarding.payroll.create', 'onboarding.payroll.edit',
    'onboarding.payroll.approve', 'onboarding.payroll.reject',
    'onboarding.dashboard.view', 'onboarding.hires.view', 'onboarding.self.view'
  )
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 9. IT_ADMIN: Hardware module + Onboarding IT & Asset Allocation
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'IT_ADMIN'
  AND p.code IN (
    'hardware.assets.view', 'hardware.assets.manage',
    'onboarding.it.view', 'onboarding.it.create', 'onboarding.it.edit', 'onboarding.it.assign',
    'onboarding.dashboard.view', 'onboarding.hires.view', 'onboarding.self.view'
  )
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
