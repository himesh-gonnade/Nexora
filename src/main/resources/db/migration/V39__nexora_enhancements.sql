-- ============================================================================
-- V39: Nexora Enhancements
--   1. Task reported vs approved progress tracking
--   2. Dynamic tenant-specific Asset Categories (am_asset_categories)
-- ============================================================================

ALTER TABLE wf_project_tasks
    ADD COLUMN IF NOT EXISTS reported_progress_percent INTEGER,
    ADD COLUMN IF NOT EXISTS last_progress_at TIMESTAMP WITH TIME ZONE;

CREATE TABLE IF NOT EXISTS am_asset_categories (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(80) NOT NULL,
    system_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_am_cat_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT uk_am_cat_company_code UNIQUE (company_id, code)
);

CREATE INDEX IF NOT EXISTS idx_am_cat_company ON am_asset_categories (company_id);
