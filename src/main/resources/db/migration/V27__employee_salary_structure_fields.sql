-- ============================================================================
-- V27: Detailed Employee Salary Structure Breakdown
--   - Adds explicit CTC, Gross, Basic, HRA, Allowances, PF, PT, and
--     Other Deductions fields to wf_employee_compensations while preserving
--     revision history via active/effective_to records.
-- ============================================================================

ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS monthly_ctc NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS monthly_gross_salary NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS basic_salary NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS hra NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS special_allowances NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS other_allowances NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS provident_fund NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS professional_tax NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS other_deductions NUMERIC(14,2) NOT NULL DEFAULT 0.00;
ALTER TABLE wf_employee_compensations ADD COLUMN IF NOT EXISTS revision_reason TEXT;
