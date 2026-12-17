-- ============================================================================
-- V28: Asset Management & Onboarding Integration
--   - Allow pre-joining onboarding asset reservations/allocations in am_asset_allocations
--     (nullable membership_id + onboarding_id FK)
--   - Link asset_allocation_references to am_assets and am_asset_allocations
-- ============================================================================

ALTER TABLE am_asset_allocations
    ALTER COLUMN membership_id DROP NOT NULL;

ALTER TABLE am_asset_allocations
    ADD COLUMN IF NOT EXISTS onboarding_id UUID;

ALTER TABLE am_asset_allocations
    ADD CONSTRAINT fk_amaa_onboarding
    FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_amaa_onboarding
    ON am_asset_allocations (company_id, onboarding_id, status);

CREATE INDEX IF NOT EXISTS idx_amaa_asset_status
    ON am_asset_allocations (asset_id, status);

ALTER TABLE asset_allocation_references
    ADD COLUMN IF NOT EXISTS asset_allocation_id UUID;

ALTER TABLE asset_allocation_references
    ADD CONSTRAINT fk_aar_asset
    FOREIGN KEY (external_asset_id) REFERENCES am_assets (id) ON DELETE SET NULL;

ALTER TABLE asset_allocation_references
    ADD CONSTRAINT fk_aar_allocation
    FOREIGN KEY (asset_allocation_id) REFERENCES am_asset_allocations (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_aar_asset_alloc
    ON asset_allocation_references (asset_allocation_id);

CREATE INDEX IF NOT EXISTS idx_aar_ext_asset
    ON asset_allocation_references (external_asset_id);
