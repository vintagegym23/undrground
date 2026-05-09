CREATE TABLE IF NOT EXISTS notifications (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id   UUID NOT NULL REFERENCES applicants(id) ON DELETE CASCADE,
    channel        VARCHAR(20) NOT NULL CHECK (channel IN ('email','whatsapp')),
    type           VARCHAR(40) NOT NULL,
    payload        JSONB NOT NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'queued'
                   CHECK (status IN ('queued','sent','failed','retrying')),
    attempts       SMALLINT NOT NULL DEFAULT 0,
    last_attempted TIMESTAMPTZ,
    sent_at        TIMESTAMPTZ,
    error_message  TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_status    ON notifications(status);
CREATE INDEX IF NOT EXISTS idx_notifications_applicant ON notifications(applicant_id);
