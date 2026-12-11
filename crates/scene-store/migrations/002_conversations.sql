ALTER TABLE session ADD COLUMN draft TEXT NOT NULL DEFAULT '';
ALTER TABLE session ADD COLUMN draft_mode TEXT NOT NULL DEFAULT 'prompt';
CREATE TABLE chat_message (
 message_id INTEGER PRIMARY KEY,
 session_id TEXT NOT NULL REFERENCES session(session_id),
 turn_id TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('user','assistant','tool')),
 body TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision >= 0),
 UNIQUE(session_id,turn_id,role)
);
CREATE INDEX chat_message_order ON chat_message(session_id,message_id);
