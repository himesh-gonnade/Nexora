-- ============================================================================
-- V16: Expand Interview Rating Range to 1-10
-- ============================================================================
-- Existing historical ratings (1-5) remain valid and intact under 1-10.

ALTER TABLE interviews
    DROP CONSTRAINT IF EXISTS chk_interviews_rating_range;

ALTER TABLE interviews
    ADD CONSTRAINT chk_interviews_rating_range
        CHECK (rating IS NULL OR (rating >= 1 AND rating <= 10));
