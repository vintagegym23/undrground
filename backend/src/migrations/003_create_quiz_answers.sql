CREATE TABLE IF NOT EXISTS quiz_answers (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id            UUID NOT NULL REFERENCES applicants(id) ON DELETE CASCADE,
    q1_room_behavior        VARCHAR(60),
    q2_party_energy         VARCHAR(60),
    q3_easy_to_talk         TEXT[],
    q4_introvert_score      SMALLINT CHECK (q4_introvert_score BETWEEN 1 AND 100),
    q5_conversation_starter VARCHAR(60),
    q6_red_flags            TEXT[],
    q7_green_flags          TEXT[],
    q8_hopes                VARCHAR(80),
    q9_has_boundaries       BOOLEAN,
    q9_boundaries           TEXT[],
    raw_answers             JSONB NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_quiz_answers_applicant ON quiz_answers(applicant_id);
