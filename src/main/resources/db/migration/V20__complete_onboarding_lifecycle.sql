-- ============================================================================
-- V20: Complete Onboarding Lifecycle: Templates, Stage Progression,
--      Parallel/Sequential Tasks, Due Date Rules, Separate Statuses & Readiness
-- ============================================================================

-- 1. Support template-specific stages, tasks, document configs, and form fields
ALTER TABLE onboarding_stages ADD COLUMN template_id UUID;
ALTER TABLE onboarding_stages ADD CONSTRAINT fk_onb_stage_template FOREIGN KEY (template_id) REFERENCES onboarding_templates (id) ON DELETE CASCADE;
ALTER TABLE onboarding_stages DROP CONSTRAINT IF EXISTS uk_onb_stage_company_code;
CREATE INDEX idx_onb_stages_template ON onboarding_stages (company_id, template_id, sort_order);

ALTER TABLE onboarding_stage_tasks ADD COLUMN template_id UUID;
ALTER TABLE onboarding_stage_tasks ADD COLUMN execution_mode VARCHAR(20) NOT NULL DEFAULT 'PARALLEL';
ALTER TABLE onboarding_stage_tasks ADD COLUMN prerequisite_task_id UUID;
ALTER TABLE onboarding_stage_tasks ADD COLUMN due_date_rule VARCHAR(30) NOT NULL DEFAULT 'ON_JOINING';
ALTER TABLE onboarding_stage_tasks ADD COLUMN custom_due_date DATE;
ALTER TABLE onboarding_stage_tasks ADD CONSTRAINT fk_onb_st_template FOREIGN KEY (template_id) REFERENCES onboarding_templates (id) ON DELETE CASCADE;
ALTER TABLE onboarding_stage_tasks ADD CONSTRAINT fk_onb_st_prereq FOREIGN KEY (prerequisite_task_id) REFERENCES onboarding_stage_tasks (id) ON DELETE SET NULL;

ALTER TABLE onboarding_document_configs ADD COLUMN template_id UUID;
ALTER TABLE onboarding_document_configs ADD CONSTRAINT fk_onb_doc_cfg_template FOREIGN KEY (template_id) REFERENCES onboarding_templates (id) ON DELETE CASCADE;

ALTER TABLE onboarding_form_fields ADD COLUMN template_id UUID;
ALTER TABLE onboarding_form_fields ADD CONSTRAINT fk_onb_ff_template FOREIGN KEY (template_id) REFERENCES onboarding_templates (id) ON DELETE CASCADE;
ALTER TABLE onboarding_form_fields DROP CONSTRAINT IF EXISTS uk_onb_ff_company_key;
CREATE INDEX idx_onb_ff_template ON onboarding_form_fields (company_id, template_id, sort_order);

-- 2. Extend onboarding_tasks with execution mode, due date rule, and approaching reminder tracking
ALTER TABLE onboarding_tasks ADD COLUMN execution_mode VARCHAR(20) NOT NULL DEFAULT 'PARALLEL';
ALTER TABLE onboarding_tasks ADD COLUMN due_date_rule VARCHAR(30) NOT NULL DEFAULT 'ON_JOINING';
ALTER TABLE onboarding_tasks ADD COLUMN approaching_reminder_sent_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE onboarding_tasks ADD COLUMN source_stage_task_id UUID;

-- 3. Per-record, per-stage progression tracking (timestamps, reopen reason, audit)
CREATE TABLE onboarding_stage_progress (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    onboarding_id UUID NOT NULL,
    stage_id UUID NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- PENDING, IN_PROGRESS, COMPLETED, REOPENED
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    reopened_at TIMESTAMP WITH TIME ZONE,
    reopened_by UUID,
    reopen_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_onb_sp_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_sp_onb FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_sp_stage FOREIGN KEY (stage_id) REFERENCES onboarding_stages (id) ON DELETE CASCADE,
    CONSTRAINT fk_onb_sp_user FOREIGN KEY (reopened_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT uk_onb_sp_rec_stage UNIQUE (onboarding_id, stage_id)
);

CREATE INDEX idx_onb_sp_onb ON onboarding_stage_progress (onboarding_id);

-- 4. Separate business statuses & employee readiness indicator on onboarding_records
ALTER TABLE onboarding_records ADD COLUMN recruitment_status VARCHAR(40) NOT NULL DEFAULT 'OFFER_ACCEPTED';
ALTER TABLE onboarding_records ADD COLUMN account_status VARCHAR(40) NOT NULL DEFAULT 'PENDING_ACTIVATION';
ALTER TABLE onboarding_records ADD COLUMN employment_status VARCHAR(40) NOT NULL DEFAULT 'PRE_JOINING';
ALTER TABLE onboarding_records ADD COLUMN probation_status VARCHAR(40) NOT NULL DEFAULT 'NOT_APPLICABLE';
ALTER TABLE onboarding_records ADD COLUMN ready_to_start BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE onboarding_records ADD COLUMN readiness_updated_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE onboarding_records ADD COLUMN readiness_notes TEXT;
