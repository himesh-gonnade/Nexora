-- ============================================================================
-- V29: Payroll Period Working Days Breakdown
--   - Persist calendar days, weekly off days, company holidays, and policy
--     snapshot on wf_payroll_periods so finalized records remain immutable.
-- ============================================================================

ALTER TABLE wf_payroll_periods
    ADD COLUMN IF NOT EXISTS total_calendar_days INT NOT NULL DEFAULT 0;

ALTER TABLE wf_payroll_periods
    ADD COLUMN IF NOT EXISTS weekly_off_days INT NOT NULL DEFAULT 0;

ALTER TABLE wf_payroll_periods
    ADD COLUMN IF NOT EXISTS company_holidays INT NOT NULL DEFAULT 0;

ALTER TABLE wf_payroll_periods
    ADD COLUMN IF NOT EXISTS weekly_off_policy_snapshot VARCHAR(60);
