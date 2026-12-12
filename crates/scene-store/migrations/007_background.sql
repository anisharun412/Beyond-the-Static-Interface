CREATE TABLE background_question (
    task_id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES session,
    project_id TEXT REFERENCES project,
    revision INTEGER NOT NULL,
    prompt TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('running','cancelled','failed','completed','interrupted')),
    result TEXT,
    created_wall INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX question_by_chat ON background_question(session_id,created_wall DESC);
CREATE UNIQUE INDEX active_question ON background_question(session_id) WHERE status='running';
