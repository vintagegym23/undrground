CREATE TABLE IF NOT EXISTS matches (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id            UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    applicant_id        UUID NOT NULL REFERENCES applicants(id) ON DELETE CASCADE,
    match_score         NUMERIC(5,2),
    match_rationale     TEXT,
    notification_status VARCHAR(20) NOT NULL DEFAULT 'pending'
                        CHECK (notification_status IN ('pending','sent','failed')),
    notified_at         TIMESTAMPTZ,
    added_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (event_id, applicant_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_event     ON matches(event_id);
CREATE INDEX IF NOT EXISTS idx_matches_applicant ON matches(applicant_id);
CREATE INDEX IF NOT EXISTS idx_matches_notify    ON matches(notification_status);
