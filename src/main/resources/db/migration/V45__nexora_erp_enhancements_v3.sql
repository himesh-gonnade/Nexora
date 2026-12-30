-- ============================================================================
-- V45: Nexora ERP Enhancements
--   1. Dynamic Document Upload in Offboarding
--   2. Asset Recovery Integration in Full & Final Settlement
--   3. Recurring & One-Time Holiday Management
--   4. Flexible Leave Quota Configuration & Credit Ledger
--   5. Separate Asset Damages & Repair/Vendor Management
-- ============================================================================

-- 1. Dynamic Document Upload in Offboarding
ALTER TABLE offboarding_documents ALTER COLUMN content_text DROP NOT NULL;
ALTER TABLE offboarding_documents ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE offboarding_documents ADD COLUMN IF NOT EXISTS category VARCHAR(100);
ALTER TABLE offboarding_documents ADD COLUMN IF NOT EXISTS upload_date DATE;
ALTER TABLE offboarding_documents ADD COLUMN IF NOT EXISTS file_data BYTEA;
ALTER TABLE offboarding_documents ADD COLUMN IF NOT EXISTS file_size BIGINT;
ALTER TABLE offboarding_documents ADD COLUMN IF NOT EXISTS is_uploaded BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE offboarding_documents ADD COLUMN IF NOT EXISTS replaced_by UUID;
ALTER TABLE offboarding_documents ADD COLUMN IF NOT EXISTS replaced_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE offboarding_documents ADD COLUMN IF NOT EXISTS updated_by UUID;

-- 2. Offboarding Asset Recovery linkage to Asset Damages
ALTER TABLE offboarding_asset_recoveries ALTER COLUMN asset_return_id DROP NOT NULL;
ALTER TABLE offboarding_asset_recoveries ADD COLUMN IF NOT EXISTS damage_id UUID;
CREATE INDEX IF NOT EXISTS idx_ob_rec_damage ON offboarding_asset_recoveries (damage_id);

-- 3. Recurring & One-Time Holiday Management
ALTER TABLE wf_holidays ADD COLUMN IF NOT EXISTS recurrence_type VARCHAR(20) NOT NULL DEFAULT 'ONE_TIME';
ALTER TABLE wf_holidays ADD COLUMN IF NOT EXISTS parent_holiday_id UUID;
ALTER TABLE wf_holidays ADD COLUMN IF NOT EXISTS is_override BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE wf_holidays ADD COLUMN IF NOT EXISTS recurrence_month INT;
ALTER TABLE wf_holidays ADD COLUMN IF NOT EXISTS recurrence_day INT;
CREATE INDEX IF NOT EXISTS idx_wfh_company_recurrence ON wf_holidays (company_id, recurrence_type);
CREATE INDEX IF NOT EXISTS idx_wfh_parent ON wf_holidays (parent_holiday_id);

-- 4. Flexible Leave Quota Configuration & Credit Ledger
CREATE TABLE IF NOT EXISTS wf_leave_policies (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    leave_type VARCHAR(50) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    allocation_period VARCHAR(30) NOT NULL DEFAULT 'ANNUAL',
    quota_amount NUMERIC(6, 2) NOT NULL DEFAULT 0,
    custom_period_months INT,
    prorate_on_join_exit BOOLEAN NOT NULL DEFAULT TRUE,
    carry_forward_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    max_carry_forward NUMERIC(6, 2) NOT NULL DEFAULT 0,
    max_accumulation NUMERIC(6, 2),
    expiry_months INT,
    encashment_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    max_encashment_days NUMERIC(6, 2) NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_wflp_company_type UNIQUE (company_id, leave_type),
    CONSTRAINT fk_wflp_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS wf_leave_credits (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    leave_type VARCHAR(50) NOT NULL,
    period_key VARCHAR(30) NOT NULL,
    credit_year INT NOT NULL,
    credit_month INT,
    credited_days NUMERIC(6, 2) NOT NULL DEFAULT 0,
    expired_days NUMERIC(6, 2) NOT NULL DEFAULT 0,
    encashed_days NUMERIC(6, 2) NOT NULL DEFAULT 0,
    prorated BOOLEAN NOT NULL DEFAULT FALSE,
    expires_on DATE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_wflc_member_type_period UNIQUE (company_id, membership_id, leave_type, period_key),
    CONSTRAINT fk_wflc_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_wflc_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_wflc_member_year ON wf_leave_credits (company_id, membership_id, credit_year);

-- Seed default leave policies for existing companies from wf_attendance_policies
INSERT INTO wf_leave_policies (id, company_id, leave_type, display_name, allocation_period, quota_amount, prorate_on_join_exit, carry_forward_enabled, max_carry_forward, encashment_enabled, max_encashment_days, active, created_at, updated_at)
SELECT gen_random_uuid(), p.company_id, 'PAID', 'Paid Leave', 'ANNUAL', p.annual_paid_leaves, TRUE, FALSE, 0, FALSE, 0, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM wf_attendance_policies p
WHERE NOT EXISTS (SELECT 1 FROM wf_leave_policies lp WHERE lp.company_id = p.company_id AND lp.leave_type = 'PAID');

INSERT INTO wf_leave_policies (id, company_id, leave_type, display_name, allocation_period, quota_amount, prorate_on_join_exit, carry_forward_enabled, max_carry_forward, encashment_enabled, max_encashment_days, active, created_at, updated_at)
SELECT gen_random_uuid(), p.company_id, 'SICK', 'Sick Leave', 'ANNUAL', p.annual_sick_leaves, TRUE, FALSE, 0, FALSE, 0, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM wf_attendance_policies p
WHERE NOT EXISTS (SELECT 1 FROM wf_leave_policies lp WHERE lp.company_id = p.company_id AND lp.leave_type = 'SICK');

INSERT INTO wf_leave_policies (id, company_id, leave_type, display_name, allocation_period, quota_amount, prorate_on_join_exit, carry_forward_enabled, max_carry_forward, encashment_enabled, max_encashment_days, active, created_at, updated_at)
SELECT gen_random_uuid(), p.company_id, 'CASUAL', 'Casual Leave', 'ANNUAL', p.annual_casual_leaves, TRUE, FALSE, 0, FALSE, 0, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM wf_attendance_policies p
WHERE NOT EXISTS (SELECT 1 FROM wf_leave_policies lp WHERE lp.company_id = p.company_id AND lp.leave_type = 'CASUAL');

-- 5. Separate Asset Damages & Repair/Vendor Management
CREATE TABLE IF NOT EXISTS am_asset_damages (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    damage_code VARCHAR(40) NOT NULL,
    asset_id UUID NOT NULL,
    allocation_id UUID,
    membership_id UUID,
    offboarding_case_id UUID,
    offboarding_asset_return_id UUID,
    damage_description TEXT NOT NULL,
    inspection_date DATE NOT NULL,
    severity VARCHAR(30) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(40) NOT NULL DEFAULT 'REPORTED',
    employee_liable BOOLEAN NOT NULL DEFAULT FALSE,
    estimated_recovery_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    approved_recovery_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    recovery_status VARCHAR(40) NOT NULL DEFAULT 'NONE',
    recovery_payment_method VARCHAR(40),
    recovery_payment_ref VARCHAR(150),
    recovery_paid_at TIMESTAMP WITH TIME ZONE,
    liability_notes TEXT,
    evidence_filename VARCHAR(255),
    evidence_content_type VARCHAR(150),
    evidence_data BYTEA,
    reported_by UUID,
    reviewed_by UUID,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_amad_company_code UNIQUE (company_id, damage_code),
    CONSTRAINT fk_amad_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_amad_asset FOREIGN KEY (asset_id) REFERENCES am_assets (id) ON DELETE CASCADE,
    CONSTRAINT fk_amad_alloc FOREIGN KEY (allocation_id) REFERENCES am_asset_allocations (id) ON DELETE SET NULL,
    CONSTRAINT fk_amad_member FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE SET NULL,
    CONSTRAINT fk_amad_reported_by FOREIGN KEY (reported_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_amad_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_amad_company_status ON am_asset_damages (company_id, status);
CREATE INDEX IF NOT EXISTS idx_amad_asset ON am_asset_damages (company_id, asset_id);
CREATE INDEX IF NOT EXISTS idx_amad_member ON am_asset_damages (company_id, membership_id, recovery_status);

ALTER TABLE am_asset_maintenance ADD COLUMN IF NOT EXISTS damage_id UUID;
ALTER TABLE am_asset_maintenance ADD COLUMN IF NOT EXISTS vendor_contact VARCHAR(200);
ALTER TABLE am_asset_maintenance ADD COLUMN IF NOT EXISTS expected_completion_date DATE;
ALTER TABLE am_asset_maintenance ADD COLUMN IF NOT EXISTS final_cost NUMERIC(14, 2) DEFAULT 0.00;
CREATE INDEX IF NOT EXISTS idx_amam_damage ON am_asset_maintenance (damage_id);

CREATE TABLE IF NOT EXISTS am_maintenance_documents (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    maintenance_id UUID NOT NULL,
    document_type VARCHAR(40) NOT NULL DEFAULT 'OTHER',
    title VARCHAR(200) NOT NULL,
    filename VARCHAR(255) NOT NULL,
    content_type VARCHAR(150) NOT NULL,
    file_size BIGINT,
    file_data BYTEA NOT NULL,
    uploaded_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ammd_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ammd_maint FOREIGN KEY (maintenance_id) REFERENCES am_asset_maintenance (id) ON DELETE CASCADE,
    CONSTRAINT fk_ammd_user FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ammd_maint ON am_maintenance_documents (company_id, maintenance_id);
