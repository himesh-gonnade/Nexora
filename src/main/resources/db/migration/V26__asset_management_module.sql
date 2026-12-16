-- ============================================================================
-- V26: Asset Management Module
--   - Register ASSET_MANAGEMENT module & RBAC permissions
--   - Asset Inventory (am_assets)
--   - Employee Asset Allocations (am_asset_allocations) with active uniqueness
--   - Maintenance & Repairs (am_asset_maintenance)
--   - Asset Lifecycle History (am_asset_history)
-- ============================================================================

INSERT INTO modules (id, code, name, description, active_by_default, created_at, updated_at)
SELECT '10000000-0000-0000-0000-000000000006', 'ASSET_MANAGEMENT', 'Asset Management',
       'Company asset inventory, employee allocations, automatic availability tracking, maintenance, and lifecycle history.',
       TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM modules WHERE code = 'ASSET_MANAGEMENT');

INSERT INTO company_modules (id, company_id, module_id, enabled, assigned_at, created_at, updated_at)
SELECT gen_random_uuid(), c.id, '10000000-0000-0000-0000-000000000006', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM companies c
WHERE NOT EXISTS (
    SELECT 1 FROM company_modules cm
    WHERE cm.company_id = c.id AND cm.module_id = '10000000-0000-0000-0000-000000000006'
);

INSERT INTO permissions (id, module_id, code, name, category, scope, description, created_at, updated_at) VALUES
('20000000-0000-0000-0000-000000000501', '10000000-0000-0000-0000-000000000006', 'assets.view', 'View Assets', 'ASSET_MANAGEMENT', 'COMPANY', 'View company asset inventory, allocations, and history', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000502', '10000000-0000-0000-0000-000000000006', 'assets.manage', 'Manage Asset Inventory', 'ASSET_MANAGEMENT', 'COMPANY', 'Add, edit, retire, and manage company assets', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000503', '10000000-0000-0000-0000-000000000006', 'assets.allocate', 'Allocate & Return Assets', 'ASSET_MANAGEMENT', 'COMPANY', 'Allocate, transfer, and process asset returns for employees', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('20000000-0000-0000-0000-000000000504', '10000000-0000-0000-0000-000000000006', 'assets.maintenance', 'Manage Asset Maintenance', 'ASSET_MANAGEMENT', 'COMPANY', 'Log and resolve asset maintenance and repair records', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('COMPANY_ADMIN', 'HR_MANAGER')
  AND p.code LIKE 'assets.%'
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code IN ('MANAGER', 'TEAM_LEAD', 'EMPLOYEE')
  AND p.code = 'assets.view'
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

CREATE TABLE IF NOT EXISTS am_assets (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    asset_code VARCHAR(40) NOT NULL,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(80) NOT NULL,
    brand VARCHAR(120),
    model VARCHAR(120),
    serial_number VARCHAR(150),
    purchase_date DATE,
    purchase_cost NUMERIC(14,2) DEFAULT 0.00,
    warranty_expiry_date DATE,
    vendor VARCHAR(200),
    condition VARCHAR(40) NOT NULL DEFAULT 'GOOD',
    status VARCHAR(40) NOT NULL DEFAULT 'AVAILABLE',
    description TEXT,
    invoice_filename VARCHAR(255),
    invoice_content_type VARCHAR(150),
    invoice_data BYTEA,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_ama_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ama_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uq_ama_company_code UNIQUE (company_id, asset_code)
);
CREATE INDEX IF NOT EXISTS idx_ama_company_status ON am_assets (company_id, status, category);

CREATE TABLE IF NOT EXISTS am_asset_allocations (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    asset_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    allocation_date DATE NOT NULL,
    expected_return_date DATE,
    actual_return_date DATE,
    status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
    condition_at_allocation VARCHAR(40),
    condition_at_return VARCHAR(40),
    allocation_notes TEXT,
    return_notes TEXT,
    allocated_by UUID,
    returned_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_amaa_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_amaa_asset FOREIGN KEY (asset_id) REFERENCES am_assets (id) ON DELETE CASCADE,
    CONSTRAINT fk_amaa_member FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT fk_amaa_alloc_by FOREIGN KEY (allocated_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_amaa_ret_by FOREIGN KEY (returned_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_am_asset_status ON am_asset_allocations (asset_id, status);
CREATE INDEX IF NOT EXISTS idx_amaa_company_member ON am_asset_allocations (company_id, membership_id, status);

CREATE TABLE IF NOT EXISTS am_asset_maintenance (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    asset_id UUID NOT NULL,
    issue_description TEXT NOT NULL,
    maintenance_type VARCHAR(50) NOT NULL DEFAULT 'REPAIR',
    vendor VARCHAR(200),
    cost NUMERIC(14,2) DEFAULT 0.00,
    reported_date DATE NOT NULL,
    completed_date DATE,
    status VARCHAR(40) NOT NULL DEFAULT 'OPEN',
    resolution_notes TEXT,
    reported_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_amam_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_amam_asset FOREIGN KEY (asset_id) REFERENCES am_assets (id) ON DELETE CASCADE,
    CONSTRAINT fk_amam_rep_by FOREIGN KEY (reported_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_amam_company_asset ON am_asset_maintenance (company_id, asset_id, status);

CREATE TABLE IF NOT EXISTS am_asset_history (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    asset_id UUID NOT NULL,
    membership_id UUID,
    action VARCHAR(80) NOT NULL,
    details TEXT,
    actor_user_id UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_amah_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_amah_asset FOREIGN KEY (asset_id) REFERENCES am_assets (id) ON DELETE CASCADE,
    CONSTRAINT fk_amah_member FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE SET NULL,
    CONSTRAINT fk_amah_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_amah_asset ON am_asset_history (company_id, asset_id, created_at DESC);
