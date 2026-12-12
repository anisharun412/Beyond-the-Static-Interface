CREATE TABLE playback_cursor (
 session_id TEXT PRIMARY KEY REFERENCES session(session_id),
 turn_id TEXT NOT NULL,
 beat_no INTEGER NOT NULL,
 focus_id TEXT,
 FOREIGN KEY(session_id,turn_id,beat_no) REFERENCES batch_receipt(session_id,turn_id,beat_no)
);
