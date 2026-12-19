-- Branches have independent event chains. Only the host chooses new child IDs.
CREATE TABLE exploration (
    child TEXT PRIMARY KEY REFERENCES session(session_id),
    parent TEXT NOT NULL REFERENCES session(session_id),
    parent_seq INTEGER NOT NULL CHECK(parent_seq>0),
    anchor_json TEXT NOT NULL,
    CHECK(child<>parent),
    FOREIGN KEY(parent,parent_seq) REFERENCES event(session_id,seq)
);
CREATE INDEX exploration_children ON exploration(parent,child);
CREATE TABLE exploration_position (
    session_id TEXT PRIMARY KEY REFERENCES session(session_id),
    revision INTEGER NOT NULL CHECK(revision>=0),
    focus_id TEXT,
    selection_json TEXT,
    sample_json TEXT
);
