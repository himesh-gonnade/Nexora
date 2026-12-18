ALTER TABLE candidates
    ADD COLUMN IF NOT EXISTS native_location VARCHAR(200),
    ADD COLUMN IF NOT EXISTS screening_remarks TEXT;
