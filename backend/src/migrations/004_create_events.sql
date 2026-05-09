CREATE TABLE IF NOT EXISTS events (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title        VARCHAR(200) NOT NULL,
    description  TEXT,
    event_date   DATE NOT NULL,
    location     VARCHAR(255),
    max_capacity SMALLINT NOT NULL DEFAULT 22,
    status       VARCHAR(20) NOT NULL DEFAULT 'planning'
                 CHECK (status IN ('planning','open','closed','completed')),
    created_by   UUID REFERENCES admins(id),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_events_date   ON events(event_date);
