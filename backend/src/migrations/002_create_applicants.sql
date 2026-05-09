CREATE TABLE IF NOT EXISTS applicants (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name          VARCHAR(120) NOT NULL,
    age                SMALLINT NOT NULL CHECK (age BETWEEN 18 AND 100),
    gender             VARCHAR(20) NOT NULL CHECK (gender IN ('Male','Female','Non-binary')),
    email              VARCHAR(255) NOT NULL UNIQUE,
    profession         VARCHAR(120) NOT NULL,
    phone              VARCHAR(20) NOT NULL,
    social_profile     TEXT NOT NULL,
    status             VARCHAR(30) NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending','matched','waitlisted','rejected')),
    status_token       VARCHAR(512) NOT NULL UNIQUE,
    personality_vector JSONB,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applicants_status  ON applicants(status);
CREATE INDEX IF NOT EXISTS idx_applicants_created ON applicants(created_at);
CREATE INDEX IF NOT EXISTS idx_applicants_email   ON applicants(email);
