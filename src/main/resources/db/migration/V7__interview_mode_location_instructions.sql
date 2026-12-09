-- ============================================================================
-- V7: Interview Mode (Online/Offline), Location, Interviewer Email, Instructions
-- ============================================================================

ALTER TABLE interviews ADD COLUMN IF NOT EXISTS interview_mode VARCHAR(30) DEFAULT 'ONLINE';
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS location VARCHAR(255);
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS interviewer_email VARCHAR(255);
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS instructions TEXT;
