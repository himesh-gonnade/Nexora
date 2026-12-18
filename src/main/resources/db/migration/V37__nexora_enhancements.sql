-- ============================================================================
-- V37: Nexora Enhancements
--   1. Editable candidate application_date
--   2. Asset allocation return request workflow fields
--   3. Orientation & Training Sessions for HR and Employees
-- ============================================================================

-- 1. Candidate Application Date
ALTER TABLE candidates
    ADD COLUMN IF NOT EXISTS application_date TIMESTAMP WITH TIME ZONE;

-- 2. Asset Allocation Return Request Fields
ALTER TABLE am_asset_allocations ADD COLUMN IF NOT EXISTS return_requested_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE am_asset_allocations ADD COLUMN IF NOT EXISTS return_requested_by UUID;
ALTER TABLE am_asset_allocations ADD COLUMN IF NOT EXISTS return_request_condition VARCHAR(40);
ALTER TABLE am_asset_allocations ADD COLUMN IF NOT EXISTS return_request_notes TEXT;

-- 3. Orientation & Training Sessions
CREATE TABLE IF NOT EXISTS orientation_training_sessions (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    title VARCHAR(200) NOT NULL,
    session_type VARCHAR(30) NOT NULL DEFAULT 'ORIENTATION',
    description TEXT,
    trainer_name VARCHAR(150) NOT NULL,
    session_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    meeting_location VARCHAR(255),
    meeting_link VARCHAR(500),
    additional_instructions TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'UPCOMING',
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_ots_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ots_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ots_company_date ON orientation_training_sessions (company_id, session_date, status);

CREATE TABLE IF NOT EXISTS orientation_training_assignments (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    session_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_ota_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_ota_session FOREIGN KEY (session_id) REFERENCES orientation_training_sessions (id) ON DELETE CASCADE,
    CONSTRAINT fk_ota_membership FOREIGN KEY (membership_id) REFERENCES company_memberships (id) ON DELETE CASCADE,
    CONSTRAINT uk_ota_session_member UNIQUE (session_id, membership_id)
);

CREATE INDEX IF NOT EXISTS idx_ota_member ON orientation_training_assignments (company_id, membership_id);
