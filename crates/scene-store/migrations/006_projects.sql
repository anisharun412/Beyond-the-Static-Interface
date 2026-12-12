CREATE TABLE project (
  project_id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(name) BETWEEN 1 AND 100),
  provider_allowed INTEGER NOT NULL DEFAULT 0 CHECK(provider_allowed IN (0,1))
) WITHOUT ROWID;
ALTER TABLE session ADD COLUMN project_id TEXT REFERENCES project(project_id);
CREATE INDEX session_project ON session(project_id,status,last_active_wall DESC);
