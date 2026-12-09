-- ============================================================================
-- V2: Seed Core Modules, Permissions, and System Role Templates
-- ============================================================================

INSERT INTO modules (id, code, name, description, active_by_default, created_at, updated_at) VALUES
('10000000-0000-0000-0000-000000000001', 'HIRING', 'Hiring & Recruitment', 'Job postings, candidate applications, screening, interviews, and offer management.', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('10000000-0000-0000-0000-000000000002', 'ONBOARDING', 'Employee Onboarding', 'New hire onboarding checklists, document collection, and orientation workflows.', FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('10000000-0000-0000-0000-000000000003', 'FINANCE', 'Finance Management', 'Expense approvals, budgeting, payroll integration, and invoicing.', FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('10000000-0000-0000-0000-000000000004', 'HARDWARE', 'Hardware & Asset Management', 'IT asset inventory, device assignment, maintenance, and return tracking.', FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Platform-level permissions
INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at) VALUES
('20000000-0000-0000-0000-000000000001', NULL, 'platform.companies.view', 'View Companies', 'PLATFORM', 'PLATFORM', 'View all registered companies on the platform', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000002', NULL, 'platform.companies.manage', 'Manage Companies', 'PLATFORM', 'PLATFORM', 'Create, activate, suspend, and deactivate companies', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000003', NULL, 'platform.modules.manage', 'Manage Platform Modules', 'PLATFORM', 'PLATFORM', 'Assign and manage modules for companies', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000004', NULL, 'platform.audit.view', 'View Platform Audit Logs', 'PLATFORM', 'PLATFORM', 'View platform-wide audit logs', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

-- Company core permissions
('20000000-0000-0000-0000-000000000010', NULL, 'company.users.view', 'View Company Users', 'COMPANY', 'COMPANY', 'View users belonging to the company', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000011', NULL, 'company.users.create', 'Invite Company Users', 'COMPANY', 'COMPANY', 'Invite and create HR or employee accounts in the company', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000012', NULL, 'company.users.manage', 'Manage Company Users', 'COMPANY', 'COMPANY', 'Update, activate, and deactivate company users', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000013', NULL, 'company.roles.manage', 'Manage Company Roles', 'COMPANY', 'COMPANY', 'Create custom roles and assign permissions', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000014', NULL, 'company.modules.manage', 'Manage Company Modules', 'COMPANY', 'COMPANY', 'Enable or disable assigned modules within the company', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000015', NULL, 'company.departments.manage', 'Manage Departments', 'COMPANY', 'COMPANY', 'Create and manage company departments', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000016', NULL, 'company.audit.view', 'View Company Audit Logs', 'COMPANY', 'COMPANY', 'View audit logs scoped to the company', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

-- Hiring module permissions
('20000000-0000-0000-0000-000000000020', '10000000-0000-0000-0000-000000000001', 'hiring.jobs.view', 'View Jobs', 'HIRING', 'COMPANY', 'View company job openings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000021', '10000000-0000-0000-0000-000000000001', 'hiring.jobs.create', 'Create Jobs', 'HIRING', 'COMPANY', 'Create new job openings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000022', '10000000-0000-0000-0000-000000000001', 'hiring.jobs.update', 'Update Jobs', 'HIRING', 'COMPANY', 'Edit, publish, and close job openings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000023', '10000000-0000-0000-0000-000000000001', 'hiring.jobs.delete', 'Delete Jobs', 'HIRING', 'COMPANY', 'Delete job openings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000024', '10000000-0000-0000-0000-000000000001', 'hiring.applications.view', 'View Applications', 'HIRING', 'COMPANY', 'View candidate applications and resumes', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000025', '10000000-0000-0000-0000-000000000001', 'hiring.applications.manage', 'Manage Applications', 'HIRING', 'COMPANY', 'Shortlist, reject, and move candidates across stages', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000026', '10000000-0000-0000-0000-000000000001', 'hiring.interviews.manage', 'Manage Interviews', 'HIRING', 'COMPANY', 'Schedule interviews and record feedback', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000027', '10000000-0000-0000-0000-000000000001', 'hiring.offers.send', 'Send Offers', 'HIRING', 'COMPANY', 'Generate and send offer letters to selected candidates', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

-- Onboarding, Finance, Hardware base permissions
('20000000-0000-0000-0000-000000000030', '10000000-0000-0000-0000-000000000002', 'onboarding.tasks.view', 'View Onboarding', 'ONBOARDING', 'COMPANY', 'View onboarding workflows and checklists', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000031', '10000000-0000-0000-0000-000000000002', 'onboarding.tasks.manage', 'Manage Onboarding', 'ONBOARDING', 'COMPANY', 'Manage employee onboarding tasks', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000040', '10000000-0000-0000-0000-000000000003', 'finance.records.view', 'View Finance', 'FINANCE', 'COMPANY', 'View company financial records', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000041', '10000000-0000-0000-0000-000000000003', 'finance.records.manage', 'Manage Finance', 'FINANCE', 'COMPANY', 'Manage budgets, expenses, and invoices', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000050', '10000000-0000-0000-0000-000000000004', 'hardware.assets.view', 'View Hardware Assets', 'HARDWARE', 'COMPANY', 'View IT assets and assignments', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000051', '10000000-0000-0000-0000-000000000004', 'hardware.assets.manage', 'Manage Hardware Assets', 'HARDWARE', 'COMPANY', 'Assign and manage hardware inventory', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- System role templates (company_id IS NULL)
INSERT INTO roles (id, company_id, name, code, scope, is_system, description, created_at, updated_at) VALUES
('30000000-0000-0000-0000-000000000001', NULL, 'Super Admin', 'SUPER_ADMIN', 'PLATFORM', TRUE, 'Platform-level administrator with full access', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('30000000-0000-0000-0000-000000000002', NULL, 'Company Admin', 'COMPANY_ADMIN', 'COMPANY', TRUE, 'Default administrator template for a tenant company', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('30000000-0000-0000-0000-000000000003', NULL, 'HR Manager', 'HR_MANAGER', 'COMPANY', TRUE, 'Default HR template for Hiring & Recruitment', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Grant platform permissions to SUPER_ADMIN
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT '30000000-0000-0000-0000-000000000001', id, CURRENT_TIMESTAMP
FROM permissions WHERE scope = 'PLATFORM';

-- Grant all COMPANY permissions to COMPANY_ADMIN template
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT '30000000-0000-0000-0000-000000000002', id, CURRENT_TIMESTAMP
FROM permissions WHERE scope = 'COMPANY';

-- Grant HIRING permissions to HR_MANAGER template
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT '30000000-0000-0000-0000-000000000003', id, CURRENT_TIMESTAMP
FROM permissions WHERE category = 'HIRING';
