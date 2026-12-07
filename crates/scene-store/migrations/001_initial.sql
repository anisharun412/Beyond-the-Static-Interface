CREATE TABLE session (
 session_id TEXT PRIMARY KEY NOT NULL, title TEXT,
 status TEXT NOT NULL CHECK(status IN ('active','history','archived')),
 created_wall INTEGER NOT NULL, last_active_wall INTEGER NOT NULL,
 head_seq INTEGER NOT NULL DEFAULT 0 CHECK(head_seq>=0),
 schema_version INTEGER NOT NULL
);
-- One database per profile.
CREATE UNIQUE INDEX one_active_session ON session(status) WHERE status='active';
CREATE TRIGGER session_starts_empty BEFORE INSERT ON session WHEN NEW.head_seq<>0
BEGIN SELECT RAISE(ABORT,'session must start empty'); END;
CREATE TABLE event (
 session_id TEXT NOT NULL REFERENCES session, seq INTEGER NOT NULL CHECK(seq>0),
 event_id TEXT NOT NULL UNIQUE, txn_id TEXT NOT NULL, correlation_id TEXT NOT NULL,
 causation_id TEXT, author TEXT NOT NULL CHECK(author IN ('agent','user','system')),
 type TEXT NOT NULL, schema_version INTEGER NOT NULL, payload BLOB NOT NULL,
 active_ms INTEGER NOT NULL, wall_ms INTEGER NOT NULL,
 prev_hash TEXT NOT NULL CHECK(length(prev_hash)=64), hash TEXT NOT NULL CHECK(length(hash)=64),
 PRIMARY KEY(session_id,seq)
) WITHOUT ROWID;
CREATE TRIGGER contiguous_event BEFORE INSERT ON event
WHEN NEW.seq<>(SELECT head_seq+1 FROM session WHERE session_id=NEW.session_id)
 OR NEW.prev_hash<>COALESCE((SELECT hash FROM event WHERE session_id=NEW.session_id AND seq=NEW.seq-1),printf('%064d',0))
BEGIN SELECT RAISE(ABORT,'broken event prefix'); END;
CREATE TRIGGER advance_head AFTER INSERT ON event
BEGIN UPDATE session SET head_seq=NEW.seq WHERE session_id=NEW.session_id; END;
CREATE TRIGGER valid_head BEFORE UPDATE OF head_seq ON session
WHEN NEW.head_seq<>COALESCE((SELECT max(seq) FROM event WHERE session_id=OLD.session_id),0)
BEGIN SELECT RAISE(ABORT,'head must match log'); END;
CREATE TRIGGER event_no_update BEFORE UPDATE ON event BEGIN SELECT RAISE(ABORT,'append-only'); END;
CREATE TRIGGER event_no_delete BEFORE DELETE ON event BEGIN SELECT RAISE(ABORT,'append-only'); END;
-- Sequence zero is the implicit empty fold. Stored checkpoints always anchor to an event.
CREATE TABLE snapshot (
 session_id TEXT NOT NULL, seq INTEGER NOT NULL, state BLOB NOT NULL, state_hash TEXT NOT NULL,
 PRIMARY KEY(session_id,seq), FOREIGN KEY(session_id,seq) REFERENCES event(session_id,seq)
) WITHOUT ROWID;
CREATE TABLE batch_receipt (
 session_id TEXT NOT NULL, turn_id TEXT NOT NULL, batch_id TEXT NOT NULL,
 beat_no INTEGER NOT NULL CHECK(beat_no>=1), request_hash TEXT NOT NULL, first_seq INTEGER NOT NULL, last_seq INTEGER NOT NULL,
 receipt_json BLOB NOT NULL, CHECK(last_seq>=first_seq),
 PRIMARY KEY(session_id,turn_id,batch_id), UNIQUE(session_id,turn_id,beat_no),
 FOREIGN KEY(session_id,first_seq) REFERENCES event(session_id,seq),
 FOREIGN KEY(session_id,last_seq) REFERENCES event(session_id,seq)
) WITHOUT ROWID;
CREATE TABLE component_version (
 content_hash TEXT PRIMARY KEY NOT NULL, component_id TEXT NOT NULL, version INTEGER NOT NULL,
 kind TEXT NOT NULL, definition BLOB NOT NULL, status TEXT NOT NULL
 CHECK(status IN ('registered','deprecated','retired')), registered_wall INTEGER NOT NULL,
 UNIQUE(component_id,version)
);
CREATE TABLE theme_version (
 content_hash TEXT PRIMARY KEY NOT NULL, theme_id TEXT NOT NULL, version INTEGER NOT NULL,
 definition BLOB NOT NULL, status TEXT NOT NULL CHECK(status IN ('registered','deprecated','retired')),
 registered_wall INTEGER NOT NULL, UNIQUE(theme_id,version)
);
CREATE TABLE data_snapshot (
 snapshot_id TEXT PRIMARY KEY NOT NULL, content_hash TEXT NOT NULL, locator_hash TEXT NOT NULL,
 encoding TEXT NOT NULL, bytes BLOB NOT NULL, created_wall INTEGER NOT NULL
);
CREATE TABLE component_ref (
 session_id TEXT NOT NULL, first_seq INTEGER NOT NULL, content_hash TEXT NOT NULL REFERENCES component_version,
 PRIMARY KEY(session_id,content_hash), FOREIGN KEY(session_id,first_seq) REFERENCES event(session_id,seq)
) WITHOUT ROWID;
CREATE TABLE theme_ref (
 session_id TEXT NOT NULL, at_seq INTEGER NOT NULL, theme_hash TEXT NOT NULL REFERENCES theme_version,
 PRIMARY KEY(session_id,at_seq,theme_hash), FOREIGN KEY(session_id,at_seq) REFERENCES event(session_id,seq)
) WITHOUT ROWID;
CREATE TABLE data_ref (
 session_id TEXT NOT NULL, at_seq INTEGER NOT NULL, snapshot_id TEXT NOT NULL REFERENCES data_snapshot,
 PRIMARY KEY(session_id,at_seq,snapshot_id), FOREIGN KEY(session_id,at_seq) REFERENCES event(session_id,seq)
) WITHOUT ROWID;
CREATE TRIGGER immutable_component BEFORE UPDATE OF content_hash,component_id,version,kind,definition,registered_wall ON component_version
BEGIN SELECT RAISE(ABORT,'immutable component'); END;
CREATE TRIGGER immutable_theme BEFORE UPDATE OF content_hash,theme_id,version,definition,registered_wall ON theme_version
BEGIN SELECT RAISE(ABORT,'immutable theme'); END;
CREATE TRIGGER immutable_data BEFORE UPDATE ON data_snapshot BEGIN SELECT RAISE(ABORT,'immutable snapshot'); END;
CREATE TRIGGER immutable_receipt BEFORE UPDATE ON batch_receipt BEGIN SELECT RAISE(ABORT,'immutable receipt'); END;
CREATE TRIGGER receipt_no_delete BEFORE DELETE ON batch_receipt BEGIN SELECT RAISE(ABORT,'retained receipt'); END;
CREATE TABLE action_request (
 request_id TEXT PRIMARY KEY NOT NULL, session_id TEXT NOT NULL REFERENCES session,
 proposal_id TEXT NOT NULL UNIQUE, client_proposal_key TEXT NOT NULL, canonical_spec BLOB NOT NULL,
 spec_hash TEXT NOT NULL, idempotency_key TEXT NOT NULL UNIQUE, state TEXT NOT NULL
 CHECK(state IN ('Proposed','Armed','Confirming','Confirmed','Authorized','Executing','Succeeded','Failed','Cancelled','Expired','UnknownOutcome')),
 nonce_hash TEXT NOT NULL, nonce_used INTEGER NOT NULL DEFAULT 0 CHECK(nonce_used IN (0,1)),
 created_wall_ms INTEGER NOT NULL, expires_wall_ms INTEGER NOT NULL CHECK(expires_wall_ms>created_wall_ms),
 UNIQUE(session_id,client_proposal_key)
);
CREATE TABLE action_audit (
 audit_id INTEGER PRIMARY KEY, request_id TEXT NOT NULL REFERENCES action_request,
 at_wall INTEGER NOT NULL, event TEXT NOT NULL, detail BLOB
);
CREATE TRIGGER action_audit_no_update BEFORE UPDATE ON action_audit BEGIN SELECT RAISE(ABORT,'append-only'); END;
CREATE TRIGGER action_audit_no_delete BEFORE DELETE ON action_audit BEGIN SELECT RAISE(ABORT,'append-only'); END;
CREATE TABLE familiarity (
 signature TEXT PRIMARY KEY NOT NULL, exposure REAL NOT NULL CHECK(exposure>=0), last_wall INTEGER NOT NULL
);
CREATE TABLE familiarity_delivery (
 delivery_id TEXT PRIMARY KEY NOT NULL, signature TEXT NOT NULL REFERENCES familiarity
);
