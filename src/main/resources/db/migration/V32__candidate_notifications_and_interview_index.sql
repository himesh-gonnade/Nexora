CREATE TABLE IF NOT EXISTS candidate_notifications (
    id UUID PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    interview_id UUID REFERENCES interviews(id) ON DELETE SET NULL,
    application_id UUID REFERENCES job_applications(id) ON DELETE SET NULL,
    notification_type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    job_title VARCHAR(200),
    company_name VARCHAR(200),
    scheduled_at TIMESTAMP WITH TIME ZONE,
    duration_minutes INTEGER,
    interview_mode VARCHAR(30),
    interview_type VARCHAR(50),
    meeting_link VARCHAR(500),
    location VARCHAR(255),
    interviewer_name VARCHAR(150),
    instructions TEXT,
    contact_info VARCHAR(255),
    dedup_key VARCHAR(160) UNIQUE,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_candidate_notifications_candidate_created
    ON candidate_notifications (candidate_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_interviews_company_scheduled_status
    ON interviews (company_id, scheduled_at, status);

ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS graduation_year INTEGER;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS portfolio_url VARCHAR(500);
