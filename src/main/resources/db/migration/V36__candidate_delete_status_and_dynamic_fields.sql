ALTER TABLE candidates
    ADD COLUMN IF NOT EXISTS recruitment_status VARCHAR(100);

CREATE TABLE IF NOT EXISTS candidate_field_definitions (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES companies(id),
    field_name VARCHAR(120) NOT NULL,
    display_label VARCHAR(160) NOT NULL,
    field_type VARCHAR(40) NOT NULL DEFAULT 'TEXT',
    required BOOLEAN NOT NULL DEFAULT FALSE,
    default_value TEXT,
    options_json TEXT,
    visible BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cand_field_def_company
    ON candidate_field_definitions(company_id, deleted, display_order);

CREATE TABLE IF NOT EXISTS candidate_table_configs (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES companies(id),
    user_id UUID NOT NULL REFERENCES users(id),
    columns_json TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_cand_table_config_company_user UNIQUE (company_id, user_id)
);
