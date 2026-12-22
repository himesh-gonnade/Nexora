-- ============================================================================
-- V40: Nexora ERP Enhancements & Employee Off-Boarding Module
--   1. Many-to-many employee assignments for Project Tasks & Milestones
--   2. OFFBOARDING module registration, RBAC permissions, and tables
-- ============================================================================

-- 1. Project Task Assignees (Many-to-Many)
CREATE TABLE IF NOT EXISTS wf_project_task_assignees (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    task_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_wfta_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfta_task FOREIGN KEY (task_id) REFERENCES wf_project_tasks (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfta_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT uk_wfta_task_membership UNIQUE (task_id, membership_id)
);

CREATE INDEX IF NOT EXISTS idx_wfta_company_membership ON wf_project_task_assignees (company_id, membership_id);
CREATE INDEX IF NOT EXISTS idx_wfta_task ON wf_project_task_assignees (task_id);

-- Backfill existing single-assignee tasks
INSERT INTO wf_project_task_assignees (id, company_id, task_id, membership_id, assigned_at, created_at, updated_at)
SELECT gen_random_uuid(), t.company_id, t.id, t.assignee_membership_id, COALESCE(t.created_at, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM wf_project_tasks t
WHERE t.assignee_membership_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM wf_project_task_assignees a
      WHERE a.task_id = t.id AND a.membership_id = t.assignee_membership_id
  );

-- 2. Project Milestone Assignees (Many-to-Many)
CREATE TABLE IF NOT EXISTS wf_project_milestone_assignees (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    milestone_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_wfma_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfma_milestone FOREIGN KEY (milestone_id) REFERENCES wf_project_milestones (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfma_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT uk_wfma_milestone_membership UNIQUE (milestone_id, membership_id)
);

CREATE INDEX IF NOT EXISTS idx_wfma_company_membership ON wf_project_milestone_assignees (company_id, membership_id);
CREATE INDEX IF NOT EXISTS idx_wfma_milestone ON wf_project_milestone_assignees (milestone_id);

-- Backfill existing single-assignee milestones
INSERT INTO wf_project_milestone_assignees (id, company_id, milestone_id, membership_id, assigned_at, created_at, updated_at)
SELECT gen_random_uuid(), m.company_id, m.id, m.membership_id, COALESCE(m.created_at, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM wf_project_milestones m
WHERE m.membership_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM wf_project_milestone_assignees a
      WHERE a.milestone_id = m.id AND a.membership_id = m.membership_id
  );

-- ============================================================================
-- 3. OFFBOARDING Module Registration & RBAC Permissions
-- ============================================================================
INSERT INTO modules (id, code, name, description, active_by_default, created_at, updated_at)
SELECT '10000000-0000-0000-0000-000000000007', 'OFFBOARDING', 'Employee Off-Boarding',
       'Structured employee exit management, configurable clearance checklists, asset return tracking, and final settlement clearance.',
       TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM modules WHERE code = 'OFFBOARDING');

INSERT INTO company_modules (id, company_id, module_id, enabled, assigned_at, created_at, updated_at)
SELECT gen_random_uuid(), c.id, m.id, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM companies c
JOIN modules m ON m.code = 'OFFBOARDING'
WHERE NOT EXISTS (
    SELECT 1 FROM company_modules cm
    WHERE cm.company_id = c.id AND cm.module_id = m.id
);

INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at)
SELECT CAST(v.id AS UUID), m.id, v.code, v.name, 'OFFBOARDING', 'COMPANY', v.description, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM modules m
CROSS JOIN (
    VALUES
        ('20000000-0000-0000-0000-000000000601', 'offboarding.dashboard.view', 'View Off-Boarding Dashboard', 'View off-boarding KPIs, pending clearances, and exit summaries'),
        ('20000000-0000-0000-0000-000000000602', 'offboarding.cases.view', 'View Off-Boarding Cases', 'View employee off-boarding cases and clearance progress'),
        ('20000000-0000-0000-0000-000000000603', 'offboarding.cases.manage', 'Manage Off-Boarding Cases', 'Initiate, edit, complete, and cancel employee off-boarding cases'),
        ('20000000-0000-0000-0000-000000000604', 'offboarding.tasks.view', 'View Off-Boarding Tasks', 'View assigned off-boarding clearance tasks'),
        ('20000000-0000-0000-0000-000000000605', 'offboarding.tasks.manage', 'Update Off-Boarding Tasks', 'Update task status, remarks, and supporting documents'),
        ('20000000-0000-0000-0000-000000000606', 'offboarding.tasks.approve', 'Approve Off-Boarding Clearances', 'Approve or reject off-boarding clearance tasks'),
        ('20000000-0000-0000-0000-000000000607', 'offboarding.assets.manage', 'Manage Off-Boarding Asset Returns', 'Confirm returned, damaged, or lost company assets during off-boarding'),
        ('20000000-0000-0000-0000-000000000608', 'offboarding.settings.view', 'View Off-Boarding Checklist Settings', 'View configurable off-boarding checklist templates'),
        ('20000000-0000-0000-0000-000000000609', 'offboarding.settings.manage', 'Manage Off-Boarding Checklist Settings', 'Create, edit, enable/disable, and delete off-boarding checklist items'),
        ('20000000-0000-0000-0000-000000000610', 'offboarding.self.view', 'View Own Exit Tasks', 'Allow employees to view their own off-boarding status and exit tasks')
) AS v(id, code, name, description)
WHERE m.code = 'OFFBOARDING'
  AND NOT EXISTS (SELECT 1 FROM permissions p WHERE p.code = v.code);

-- Grant full off-boarding permissions to COMPANY_ADMIN & HR_MANAGER
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('COMPANY_ADMIN', 'HR_MANAGER')
  AND p.code LIKE 'offboarding.%'
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Grant task/clearance permissions to MANAGER & TEAM_LEAD
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('MANAGER', 'TEAM_LEAD')
  AND p.code IN ('offboarding.dashboard.view', 'offboarding.cases.view', 'offboarding.tasks.view', 'offboarding.tasks.manage', 'offboarding.tasks.approve', 'offboarding.self.view')
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Grant self-service exit view to EMPLOYEE
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'EMPLOYEE'
  AND p.code IN ('offboarding.self.view', 'offboarding.tasks.view', 'offboarding.tasks.manage')
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- ============================================================================
-- 4. Off-Boarding Core Tables
-- ============================================================================
CREATE TABLE IF NOT EXISTS offboarding_cases (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    employee_user_id UUID NOT NULL,
    employee_id_code VARCHAR(50),
    employee_name VARCHAR(200) NOT NULL,
    employee_email VARCHAR(255),
    department_name VARCHAR(200),
    designation VARCHAR(200),
    reporting_manager_id UUID,
    reporting_manager_name VARCHAR(200),
    exit_type VARCHAR(40) NOT NULL,
    exit_reason TEXT,
    resignation_date DATE,
    proposed_last_working_day DATE,
    actual_last_working_day DATE,
    notice_period_days INTEGER,
    notice_period_notes TEXT,
    hr_remarks TEXT,
    status VARCHAR(40) NOT NULL DEFAULT 'INITIATED',
    initiated_by UUID,
    initiated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_by UUID,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_case_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_case_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_case_emp_user FOREIGN KEY (employee_user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_case_mgr_user FOREIGN KEY (reporting_manager_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_case_init_user FOREIGN KEY (initiated_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_case_comp_user FOREIGN KEY (completed_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ob_cases_company_status ON offboarding_cases (company_id, status);
CREATE INDEX IF NOT EXISTS idx_ob_cases_membership ON offboarding_cases (company_id, membership_id);
CREATE INDEX IF NOT EXISTS idx_ob_cases_lwd ON offboarding_cases (company_id, proposed_last_working_day);

CREATE TABLE IF NOT EXISTS offboarding_checklist_templates (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    category VARCHAR(60) NOT NULL,
    title VARCHAR(250) NOT NULL,
    description TEXT,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    approval_required BOOLEAN NOT NULL DEFAULT FALSE,
    assigned_department VARCHAR(60) NOT NULL DEFAULT 'HR',
    default_assignee_user_id UUID,
    due_days_before_lwd INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_tpl_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_tpl_assignee FOREIGN KEY (default_assignee_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ob_tpl_company ON offboarding_checklist_templates (company_id, category, sort_order);

CREATE TABLE IF NOT EXISTS offboarding_tasks (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    offboarding_case_id UUID NOT NULL,
    template_item_id UUID,
    category VARCHAR(60) NOT NULL,
    title VARCHAR(250) NOT NULL,
    description TEXT,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    approval_required BOOLEAN NOT NULL DEFAULT FALSE,
    assigned_department VARCHAR(60) NOT NULL DEFAULT 'HR',
    assigned_to_user_id UUID,
    assigned_to_membership_id UUID,
    due_date DATE,
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    remarks TEXT,
    supporting_document_name VARCHAR(255),
    supporting_document_url VARCHAR(500),
    completed_by UUID,
    completed_at TIMESTAMP WITH TIME ZONE,
    approved_by UUID,
    approved_at TIMESTAMP WITH TIME ZONE,
    approval_notes TEXT,
    rejected_reason TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_task_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_task_case FOREIGN KEY (offboarding_case_id) REFERENCES offboarding_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_task_tpl FOREIGN KEY (template_item_id) REFERENCES offboarding_checklist_templates (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_task_assignee_user FOREIGN KEY (assigned_to_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_task_assignee_mem FOREIGN KEY (assigned_to_membership_id) REFERENCES company_memberships (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_task_comp_user FOREIGN KEY (completed_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_task_app_user FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ob_tasks_case ON offboarding_tasks (offboarding_case_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_ob_tasks_assignee ON offboarding_tasks (company_id, assigned_to_user_id, status);

CREATE TABLE IF NOT EXISTS offboarding_asset_returns (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    offboarding_case_id UUID NOT NULL,
    allocation_id UUID NOT NULL,
    asset_id UUID NOT NULL,
    return_status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    return_date DATE,
    remarks TEXT,
    confirmed_by UUID,
    confirmed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_ar_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_ar_case FOREIGN KEY (offboarding_case_id) REFERENCES offboarding_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_ar_alloc FOREIGN KEY (allocation_id) REFERENCES am_asset_allocations (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_ar_asset FOREIGN KEY (asset_id) REFERENCES am_assets (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_ar_user FOREIGN KEY (confirmed_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uk_ob_ar_case_alloc UNIQUE (offboarding_case_id, allocation_id)
);

CREATE INDEX IF NOT EXISTS idx_ob_ar_case ON offboarding_asset_returns (offboarding_case_id);
CREATE INDEX IF NOT EXISTS idx_ob_ar_company_status ON offboarding_asset_returns (company_id, return_status);
