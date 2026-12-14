-- ============================================================================
-- V21: Workforce Management Module
--   - WORKFORCE module registration & RBAC permissions
--   - Projects, Members, Tasks/Subtasks & Milestones
--   - Daily Work Reports, Multi-Entry Logs & Amendment Audit
--   - Attendance Policies, Holidays, Leaves, Attendance Records & Corrections
--   - Salary Structures, Formula Versions, Employee Compensations,
--     Payroll Periods, Payroll Records & Audited Adjustments
-- ============================================================================

-- 1. Register WORKFORCE Module (active by default)
INSERT INTO modules (id, code, name, description, active_by_default, created_at, updated_at) VALUES
('10000000-0000-0000-0000-000000000005', 'WORKFORCE', 'Workforce Management', 'Project assignments, daily work reporting, attendance derived from approved work, and configurable payroll.', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Enable WORKFORCE for all existing companies
INSERT INTO company_modules (id, company_id, module_id, enabled, assigned_at, created_at, updated_at)
SELECT gen_random_uuid(), c.id, '10000000-0000-0000-0000-000000000005', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM companies c
WHERE NOT EXISTS (
    SELECT 1 FROM company_modules cm
    WHERE cm.company_id = c.id AND cm.module_id = '10000000-0000-0000-0000-000000000005'
);

-- 2. Workforce RBAC Permissions
INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at) VALUES
('20000000-0000-0000-0000-000000000401', '10000000-0000-0000-0000-000000000005', 'workforce.projects.view', 'View All Projects', 'WORKFORCE', 'COMPANY', 'View all company projects, members, tasks, and milestones', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000402', '10000000-0000-0000-0000-000000000005', 'workforce.projects.manage', 'Manage Projects & Tasks', 'WORKFORCE', 'COMPANY', 'Create, edit, archive projects, assign members, tasks, and milestones', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000403', '10000000-0000-0000-0000-000000000005', 'workforce.reports.review', 'Review Daily Work Reports', 'WORKFORCE', 'COMPANY', 'Review, approve, reject, and amend submitted employee work reports', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000404', '10000000-0000-0000-0000-000000000005', 'workforce.attendance.view', 'View Company Attendance', 'WORKFORCE', 'COMPANY', 'View daily and monthly attendance records for all employees', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000405', '10000000-0000-0000-0000-000000000005', 'workforce.attendance.manage', 'Manage Attendance & Policies', 'WORKFORCE', 'COMPANY', 'Configure attendance policies, holidays, leaves, and manual corrections', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000406', '10000000-0000-0000-0000-000000000005', 'workforce.payroll.view', 'View Company Payroll', 'WORKFORCE', 'COMPANY', 'View payroll periods, salary structures, and employee payroll records', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000407', '10000000-0000-0000-0000-000000000005', 'workforce.payroll.manage', 'Manage Payroll & Formulas', 'WORKFORCE', 'COMPANY', 'Configure salary structures, formula builder, compensations, process and finalize payroll', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000408', '10000000-0000-0000-0000-000000000005', 'workforce.self.access', 'Employee Workforce Self-Service', 'WORKFORCE', 'COMPANY', 'Access own projects, daily work reports, attendance calendar, and payslips', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Grant full workforce permissions to COMPANY_ADMIN & HR_MANAGER
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('COMPANY_ADMIN', 'HR_MANAGER')
  AND p.code LIKE 'workforce.%'
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Grant manager/lead permissions to MANAGER & TEAM_LEAD
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('MANAGER', 'TEAM_LEAD')
  AND p.code IN ('workforce.projects.view', 'workforce.projects.manage', 'workforce.reports.review', 'workforce.attendance.view', 'workforce.self.access')
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Grant self-service to EMPLOYEE
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'EMPLOYEE'
  AND p.code = 'workforce.self.access'
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- ============================================================================
-- 3. Projects & Work Assignment
-- ============================================================================
CREATE TABLE wf_projects (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    objectives TEXT,
    start_date DATE,
    deadline DATE,
    priority VARCHAR(30) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(40) NOT NULL DEFAULT 'NOT_STARTED',
    manager_user_id UUID,
    budget_amount NUMERIC(14,2) DEFAULT 0.00,
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfp_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfp_manager FOREIGN KEY (manager_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfp_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfp_company ON wf_projects (company_id, archived, status);

CREATE TABLE wf_project_members (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    project_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    role_on_project VARCHAR(100) DEFAULT 'MEMBER',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_wfpm_project_member UNIQUE (project_id, membership_id),
    CONSTRAINT fk_wfpm_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpm_project FOREIGN KEY (project_id) REFERENCES wf_projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpm_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE
);
CREATE INDEX idx_wfpm_membership ON wf_project_members (company_id, membership_id);

CREATE TABLE wf_project_tasks (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    project_id UUID NOT NULL,
    parent_task_id UUID,
    title VARCHAR(250) NOT NULL,
    description TEXT,
    assignee_membership_id UUID,
    due_date DATE,
    estimated_hours NUMERIC(7,2) DEFAULT 0.00,
    priority VARCHAR(30) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    progress_percent INT NOT NULL DEFAULT 0,
    feedback TEXT,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfpt_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpt_project FOREIGN KEY (project_id) REFERENCES wf_projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpt_parent FOREIGN KEY (parent_task_id) REFERENCES wf_project_tasks (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfpt_assignee FOREIGN KEY (assignee_membership_id) REFERENCES company_memberships (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfpt_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfpt_project ON wf_project_tasks (project_id, status);
CREATE INDEX idx_wfpt_assignee ON wf_project_tasks (company_id, assignee_membership_id);

CREATE TABLE wf_project_milestones (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    project_id UUID NOT NULL,
    membership_id UUID,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    due_date DATE,
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    deliverable_notes TEXT,
    approved_by UUID,
    approved_at TIMESTAMP WITH TIME ZONE,
    payroll_record_id UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfpmil_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpmil_project FOREIGN KEY (project_id) REFERENCES wf_projects (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpmil_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfpmil_approver FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfpmil_project ON wf_project_milestones (project_id, status);
CREATE INDEX idx_wfpmil_membership ON wf_project_milestones (company_id, membership_id, status);

-- ============================================================================
-- 4. Daily Work Reporting & Manager Approvals
-- ============================================================================
CREATE TABLE wf_daily_work_reports (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    work_date DATE NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'DRAFT',
    total_minutes INT NOT NULL DEFAULT 0,
    approved_minutes INT NOT NULL DEFAULT 0,
    submitted_at TIMESTAMP WITH TIME ZONE,
    reviewed_by UUID,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    manager_feedback TEXT,
    amendment_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_wfdwr_company_member_date UNIQUE (company_id, membership_id, work_date),
    CONSTRAINT fk_wfdwr_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfdwr_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfdwr_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfdwr_company_date ON wf_daily_work_reports (company_id, work_date, status);

CREATE TABLE wf_work_report_entries (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    report_id UUID NOT NULL,
    project_id UUID,
    task_id UUID,
    activity_type VARCHAR(40) NOT NULL DEFAULT 'PROJECT',
    description TEXT NOT NULL,
    duration_minutes INT NOT NULL,
    progress_percent INT,
    deliverable_notes TEXT,
    attachment_url VARCHAR(500),
    remarks TEXT,
    approver_user_id UUID,
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    feedback TEXT,
    reviewed_by UUID,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfwre_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfwre_report FOREIGN KEY (report_id) REFERENCES wf_daily_work_reports (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfwre_project FOREIGN KEY (project_id) REFERENCES wf_projects (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfwre_task FOREIGN KEY (task_id) REFERENCES wf_project_tasks (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfwre_approver FOREIGN KEY (approver_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfwre_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfwre_report ON wf_work_report_entries (report_id);
CREATE INDEX idx_wfwre_approver ON wf_work_report_entries (company_id, approver_user_id, status);

CREATE TABLE wf_work_report_amendments (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    report_id UUID NOT NULL,
    previous_approved_minutes INT NOT NULL,
    new_approved_minutes INT NOT NULL,
    reason TEXT NOT NULL,
    amended_by UUID,
    amended_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfwra_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfwra_report FOREIGN KEY (report_id) REFERENCES wf_daily_work_reports (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfwra_user FOREIGN KEY (amended_by) REFERENCES users (id) ON DELETE SET NULL
);

-- ============================================================================
-- 5. Attendance Management (Derived from Approved Work Reports)
-- ============================================================================
CREATE TABLE wf_attendance_policies (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL UNIQUE,
    full_day_hours NUMERIC(5,2) NOT NULL DEFAULT 8.00,
    half_day_hours NUMERIC(5,2) NOT NULL DEFAULT 4.00,
    daily_working_hours NUMERIC(5,2) NOT NULL DEFAULT 8.00,
    weekly_off_days VARCHAR(60) NOT NULL DEFAULT 'SATURDAY,SUNDAY',
    min_report_required BOOLEAN NOT NULL DEFAULT TRUE,
    review_deadline_days INT NOT NULL DEFAULT 3,
    default_internal_approver_id UUID,
    timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfap_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfap_internal_approver FOREIGN KEY (default_internal_approver_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE wf_holidays (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    holiday_date DATE NOT NULL,
    name VARCHAR(150) NOT NULL,
    optional BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_wfh_company_date UNIQUE (company_id, holiday_date),
    CONSTRAINT fk_wfh_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
);

CREATE TABLE wf_employee_leaves (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    leave_type VARCHAR(50) NOT NULL DEFAULT 'PAID',
    status VARCHAR(30) NOT NULL DEFAULT 'APPROVED',
    reason TEXT,
    approved_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfel_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfel_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfel_approver FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfel_member_dates ON wf_employee_leaves (company_id, membership_id, start_date, end_date);

CREATE TABLE wf_attendance_records (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    attendance_date DATE NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING_VERIFICATION',
    approved_minutes INT NOT NULL DEFAULT 0,
    payable_day_fraction NUMERIC(4,2) NOT NULL DEFAULT 0.00,
    source VARCHAR(40) NOT NULL DEFAULT 'AUTO_WORK_REPORT',
    manual_override BOOLEAN NOT NULL DEFAULT FALSE,
    correction_reason TEXT,
    corrected_by UUID,
    corrected_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_wfar_company_member_date UNIQUE (company_id, membership_id, attendance_date),
    CONSTRAINT fk_wfar_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfar_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfar_corrector FOREIGN KEY (corrected_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfar_company_date ON wf_attendance_records (company_id, attendance_date, status);

CREATE TABLE wf_attendance_corrections (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    attendance_id UUID NOT NULL,
    previous_status VARCHAR(40),
    new_status VARCHAR(40) NOT NULL,
    previous_minutes INT NOT NULL DEFAULT 0,
    new_minutes INT NOT NULL DEFAULT 0,
    reason TEXT NOT NULL,
    corrected_by UUID,
    corrected_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfac_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfac_attendance FOREIGN KEY (attendance_id) REFERENCES wf_attendance_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfac_user FOREIGN KEY (corrected_by) REFERENCES users (id) ON DELETE SET NULL
);

-- ============================================================================
-- 6. Payroll, Compensation Models & Salary Formula Builder
-- ============================================================================
CREATE TABLE wf_salary_structures (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    compensation_model VARCHAR(40) NOT NULL,
    formula_expression TEXT NOT NULL,
    rounding_rule VARCHAR(30) NOT NULL DEFAULT 'ROUND_HALF_UP_2',
    current_version INT NOT NULL DEFAULT 1,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfss_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfss_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfss_company ON wf_salary_structures (company_id, active);

CREATE TABLE wf_salary_structure_versions (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    structure_id UUID NOT NULL,
    version_number INT NOT NULL,
    formula_expression TEXT NOT NULL,
    notes TEXT,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_wfssv_struct_ver UNIQUE (structure_id, version_number),
    CONSTRAINT fk_wfssv_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfssv_structure FOREIGN KEY (structure_id) REFERENCES wf_salary_structures (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfssv_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE wf_employee_compensations (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    salary_structure_id UUID,
    compensation_model VARCHAR(40) NOT NULL,
    monthly_salary NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    daily_rate NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    hourly_rate NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    default_incentives NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    default_bonus NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    default_deductions NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    payroll_frequency VARCHAR(30) NOT NULL DEFAULT 'MONTHLY',
    effective_from DATE NOT NULL,
    effective_to DATE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfec_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfec_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfec_structure FOREIGN KEY (salary_structure_id) REFERENCES wf_salary_structures (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfec_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfec_member ON wf_employee_compensations (company_id, membership_id, active);

CREATE TABLE wf_payroll_periods (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    name VARCHAR(120) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    scheduled_working_days INT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    finalized_by UUID,
    finalized_at TIMESTAMP WITH TIME ZONE,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_wfpp_company_dates UNIQUE (company_id, start_date, end_date),
    CONSTRAINT fk_wfpp_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpp_finalizer FOREIGN KEY (finalized_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfpp_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE wf_payroll_records (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    period_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    compensation_model VARCHAR(40) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ESTIMATED',
    scheduled_days NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    approved_present_days NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    approved_half_days NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    payable_days NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    approved_hours NUMERIC(8,2) NOT NULL DEFAULT 0.00,
    basic_salary NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    project_earnings NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    incentives NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    bonus NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    deductions NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    leave_deductions NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    adjustments_total NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    net_salary NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    formula_snapshot TEXT,
    inputs_snapshot_json TEXT,
    salary_structure_id UUID,
    salary_structure_version INT,
    approved_by UUID,
    approved_at TIMESTAMP WITH TIME ZONE,
    finalized_by UUID,
    finalized_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_wfpr_period_member UNIQUE (period_id, membership_id),
    CONSTRAINT fk_wfpr_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpr_period FOREIGN KEY (period_id) REFERENCES wf_payroll_periods (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpr_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpr_approver FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_wfpr_finalizer FOREIGN KEY (finalized_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_wfpr_member ON wf_payroll_records (company_id, membership_id, status);

CREATE TABLE wf_payroll_adjustments (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    payroll_record_id UUID NOT NULL,
    adjustment_type VARCHAR(30) NOT NULL,
    amount NUMERIC(14,2) NOT NULL,
    reason TEXT NOT NULL,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_wfpadj_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpadj_record FOREIGN KEY (payroll_record_id) REFERENCES wf_payroll_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_wfpadj_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);
