-- ============================================================================
-- V22: ERP Improvements Schema
--   - Bank Details Verification, Encryption, Change Requests & Audit History
--   - Attendance Policy daily limits & below-threshold behavior
--   - Employee Compensation CTC, Allowances & Project-Based fields
--   - Payroll Record Gross/CTC/Allowances/Payment & Verified Bank tracking
-- ============================================================================

-- 1. Bank Details & Change Requests
ALTER TABLE payroll_onboarding_details ADD COLUMN branch_name VARCHAR(150);
ALTER TABLE payroll_onboarding_details ADD COLUMN change_request_status VARCHAR(40);

CREATE TABLE bank_change_requests (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    onboarding_id UUID NOT NULL,
    payroll_details_id UUID NOT NULL,
    requested_by UUID NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    reviewed_by UUID,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    review_remarks TEXT,
    previous_bank_snapshot_json TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_bcr_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_bcr_onboarding FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_bcr_payroll FOREIGN KEY (payroll_details_id) REFERENCES payroll_onboarding_details (id) ON DELETE CASCADE,
    CONSTRAINT fk_bcr_requester FOREIGN KEY (requested_by) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_bcr_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_bcr_onboarding ON bank_change_requests (company_id, onboarding_id, status);

CREATE TABLE bank_verification_history (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL,
    onboarding_id UUID NOT NULL,
    payroll_details_id UUID NOT NULL,
    action VARCHAR(60) NOT NULL,
    status VARCHAR(50) NOT NULL,
    bank_name VARCHAR(150),
    account_holder_name VARCHAR(200),
    account_number_masked VARCHAR(100),
    ifsc_or_routing_code VARCHAR(50),
    branch_name VARCHAR(150),
    actor_user_id UUID,
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_bvh_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
    CONSTRAINT fk_bvh_onboarding FOREIGN KEY (onboarding_id) REFERENCES onboarding_records (id) ON DELETE CASCADE,
    CONSTRAINT fk_bvh_payroll FOREIGN KEY (payroll_details_id) REFERENCES payroll_onboarding_details (id) ON DELETE CASCADE,
    CONSTRAINT fk_bvh_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_bvh_onboarding ON bank_verification_history (company_id, onboarding_id, created_at);

-- 2. Attendance Policy Enhancements
ALTER TABLE wf_attendance_policies ADD COLUMN below_threshold_policy VARCHAR(40) NOT NULL DEFAULT 'ABSENT';
ALTER TABLE wf_attendance_policies ADD COLUMN max_daily_report_hours NUMERIC(5,2) NOT NULL DEFAULT 16.00;

-- 3. Employee Compensation Enhancements
ALTER TABLE wf_employee_compensations ADD COLUMN annual_ctc NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN allowances NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN project_id UUID;
ALTER TABLE wf_employee_compensations ADD COLUMN milestone_payment_type VARCHAR(40);
ALTER TABLE wf_employee_compensations ADD COLUMN project_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN completion_criteria TEXT;
ALTER TABLE wf_employee_compensations ADD COLUMN notes TEXT;

-- 4. Payroll Record Enhancements
ALTER TABLE wf_payroll_records ADD COLUMN annual_ctc NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_payroll_records ADD COLUMN monthly_ctc NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_payroll_records ADD COLUMN gross_salary NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_payroll_records ADD COLUMN allowances NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_payroll_records ADD COLUMN payment_date DATE;
ALTER TABLE wf_payroll_records ADD COLUMN payment_reference VARCHAR(120);
ALTER TABLE wf_payroll_records ADD COLUMN bank_account_masked VARCHAR(100);
ALTER TABLE wf_payroll_records ADD COLUMN bank_verified BOOLEAN NOT NULL DEFAULT FALSE;
