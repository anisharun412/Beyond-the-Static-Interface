CREATE TABLE csv_origin (
 session_id TEXT NOT NULL REFERENCES session,
 snapshot_id TEXT NOT NULL REFERENCES data_snapshot,
 source_name TEXT NOT NULL,
 imported_wall INTEGER NOT NULL CHECK (imported_wall >= 0),
 PRIMARY KEY(session_id,snapshot_id)
) WITHOUT ROWID;
CREATE TRIGGER immutable_csv_origin BEFORE UPDATE ON csv_origin
BEGIN SELECT RAISE(ABORT,'immutable CSV origin'); END;
CREATE TRIGGER retained_csv_origin BEFORE DELETE ON csv_origin
BEGIN SELECT RAISE(ABORT,'retained CSV origin'); END;
