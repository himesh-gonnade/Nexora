-- ============================================================================
-- V43: Complete Integration of Asset Management & Employee Off-Boarding
--   1. Asset Clearance & Recovery RBAC permissions
--   2. Off-Boarding Case asset clearance approval fields
--   3. Off-Boarding Asset Return inspection & evidence fields
--   4. Off-Boarding Asset Inspections table
--   5. Off-Boarding Asset Recoveries & Recovery Transactions tables
--   6. Off-Boarding Notifications table
-- ============================================================================

-- 1. New RBAC Permissions for Asset Inspection & Recovery Settlement
INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at)
SELECT CAST(v.id AS UUID), m.id, v.code, v.name, 'OFFBOARDING', 'COMPANY', v.description, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM modules m
CROSS JOIN (
    VALUES
        ('20000000-0000-0000-0000-000000000611', 'offboarding.assets.inspect', 'Inspect Off-Boarding Assets', 'Inspect returned assets, record condition/damage, and approve asset clearance'),
        ('20000000-0000-0000-0000-000000000612', 'offboarding.recovery.manage', 'Manage Off-Boarding Asset Recoveries', 'Approve, adjust, and settle damaged or missing asset recovery charges')
) AS v(id, code, name, description)
WHERE m.code = 'OFFBOARDING'
  AND NOT EXISTS (SELECT 1 FROM permissions p WHERE p.code = v.code);

-- Grant full offboarding permissions to COMPANY_ADMIN & HR_MANAGER
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('COMPANY_ADMIN', 'HR_MANAGER')
  AND p.code IN ('offboarding.assets.inspect', 'offboarding.recovery.manage')
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Grant Asset Manager (IT_ADMIN) asset inspection, return management, and case view
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'IT_ADMIN'
  AND p.code IN (
      'offboarding.dashboard.view',
      'offboarding.cases.view',
      'offboarding.tasks.view',
      'offboarding.tasks.manage',
      'offboarding.tasks.approve',
      'offboarding.assets.manage',
      'offboarding.assets.inspect'
  )
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Grant Finance Manager recovery management & case view
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'FINANCE_MANAGER'
  AND p.code IN (
      'offboarding.dashboard.view',
      'offboarding.cases.view',
      'offboarding.tasks.view',
      'offboarding.tasks.manage',
      'offboarding.tasks.approve',
      'offboarding.recovery.manage'
  )
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- 2. Extend offboarding_cases with Asset Clearance Approval metadata
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS asset_clearance_status VARCHAR(40) NOT NULL DEFAULT 'PENDING';
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS asset_clearance_approved_by UUID;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS asset_clearance_approved_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE offboarding_cases ADD COLUMN IF NOT EXISTS asset_clearance_remarks TEXT;

ALTER TABLE offboarding_cases
    ADD CONSTRAINT fk_ob_case_asset_clr_user FOREIGN KEY (asset_clearance_approved_by) REFERENCES users (id) ON DELETE SET NULL;

-- 3. Extend offboarding_asset_returns with inspection & handover metadata
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS condition_at_allocation VARCHAR(40);
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS inspection_status VARCHAR(40) NOT NULL DEFAULT 'PENDING';
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS inspected_condition VARCHAR(40);
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS inspection_notes TEXT;
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS damage_description TEXT;
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS estimated_repair_cost NUMERIC(14, 2) DEFAULT 0;
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS employee_handover_notes TEXT;
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS employee_submitted_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS inspected_by UUID;
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS inspected_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS evidence_filename VARCHAR(255);
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS evidence_content_type VARCHAR(150);
ALTER TABLE offboarding_asset_returns ADD COLUMN IF NOT EXISTS evidence_data BYTEA;

ALTER TABLE offboarding_asset_returns
    ADD CONSTRAINT fk_ob_ar_inspected_by FOREIGN KEY (inspected_by) REFERENCES users (id) ON DELETE SET NULL;

-- 4. Asset Inspection Records (audit-grade inspection history)
CREATE TABLE IF NOT EXISTS offboarding_asset_inspections (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    offboarding_case_id UUID NOT NULL,
    asset_return_id UUID NOT NULL,
    asset_id UUID NOT NULL,
    allocation_id UUID NOT NULL,
    inspection_result VARCHAR(40) NOT NULL,
    inspected_condition VARCHAR(40),
    damage_description TEXT,
    estimated_repair_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    recommended_recovery_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    inspection_notes TEXT,
    evidence_filename VARCHAR(255),
    evidence_content_type VARCHAR(150),
    evidence_data BYTEA,
    inspected_by UUID,
    inspected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID,
    updated_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_insp_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_insp_case FOREIGN KEY (offboarding_case_id) REFERENCES offboarding_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_insp_ar FOREIGN KEY (asset_return_id) REFERENCES offboarding_asset_returns (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_insp_asset FOREIGN KEY (asset_id) REFERENCES am_assets (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_insp_alloc FOREIGN KEY (allocation_id) REFERENCES am_asset_allocations (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_insp_user FOREIGN KEY (inspected_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ob_insp_case ON offboarding_asset_inspections (company_id, offboarding_case_id);
CREATE INDEX IF NOT EXISTS idx_ob_insp_ar ON offboarding_asset_inspections (asset_return_id);

-- 5. Asset Recovery / Charges Table
CREATE TABLE IF NOT EXISTS offboarding_asset_recoveries (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    offboarding_case_id UUID NOT NULL,
    asset_return_id UUID NOT NULL,
    asset_id UUID NOT NULL,
    allocation_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    reason VARCHAR(40) NOT NULL,
    description TEXT,
    original_asset_value NUMERIC(14, 2) NOT NULL DEFAULT 0,
    estimated_repair_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    recovery_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    recovery_method VARCHAR(40),
    charge_status VARCHAR(40) NOT NULL DEFAULT 'PENDING_APPROVAL',
    payment_status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    amount_approved_by UUID,
    amount_approved_at TIMESTAMP WITH TIME ZONE,
    approval_remarks TEXT,
    settled_by UUID,
    settled_at TIMESTAMP WITH TIME ZONE,
    recovery_date DATE,
    settlement_reference VARCHAR(150),
    payroll_record_id UUID,
    payroll_adjustment_id UUID,
    created_by UUID,
    updated_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_ob_rec_asset_return UNIQUE (asset_return_id),
    CONSTRAINT fk_ob_rec_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_rec_case FOREIGN KEY (offboarding_case_id) REFERENCES offboarding_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_rec_ar FOREIGN KEY (asset_return_id) REFERENCES offboarding_asset_returns (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_rec_asset FOREIGN KEY (asset_id) REFERENCES am_assets (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_rec_alloc FOREIGN KEY (allocation_id) REFERENCES am_asset_allocations (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_rec_mem FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE RESTRICT,
    CONSTRAINT fk_ob_rec_app_user FOREIGN KEY (amount_approved_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_ob_rec_set_user FOREIGN KEY (settled_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ob_rec_case ON offboarding_asset_recoveries (company_id, offboarding_case_id, charge_status);

-- 6. Recovery Settlement Transactions Table
CREATE TABLE IF NOT EXISTS offboarding_recovery_transactions (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    recovery_id UUID NOT NULL,
    recovery_method VARCHAR(40) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    transaction_reference VARCHAR(150),
    payroll_record_id UUID,
    payroll_adjustment_id UUID,
    notes TEXT,
    recorded_by UUID,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_rtx_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_rtx_recovery FOREIGN KEY (recovery_id) REFERENCES offboarding_asset_recoveries (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_rtx_user FOREIGN KEY (recorded_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ob_rtx_recovery ON offboarding_recovery_transactions (company_id, recovery_id);

-- 7. Off-Boarding Notifications Table
CREATE TABLE IF NOT EXISTS offboarding_notifications (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    offboarding_case_id UUID,
    recipient_user_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_notif_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_notif_case FOREIGN KEY (offboarding_case_id) REFERENCES offboarding_cases (id) ON DELETE CASCADE,
    CONSTRAINT fk_ob_notif_user FOREIGN KEY (recipient_user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_ob_notif_user ON offboarding_notifications (company_id, recipient_user_id, is_read, created_at);
