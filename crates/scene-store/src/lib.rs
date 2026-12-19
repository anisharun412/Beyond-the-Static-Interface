//! Native persistence boundary owned by P1a.
//! Keep one store per profile behind the host's serialized writer queue.
//! No SQL, database path or admission capability belongs on the webview IPC surface.

mod csv;
mod explorations;
pub use explorations::Exploration;
mod familiarity;
mod profile;
mod questions;
mod sessions;
mod writer;
pub use csv::{CsvDataRef, CsvOrigin, CsvSnapshot, StoredCsv};
pub use profile::Profile;
pub use writer::*;
pub fn canonical_hash(value: &serde_json::Value) -> Result<String, Error> {
    writer::hash(value)
}

use rusqlite::{params, Connection, TransactionBehavior};
use std::path::Path;

const APPLICATION_ID: i64 = i32::from_be_bytes(*b"DyUI") as i64;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error(transparent)]
    Sql(#[from] rusqlite::Error),
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    #[error("profile requires WAL support")]
    WalUnavailable,
    #[error("unsupported or unrecognized profile schema (user_version {0})")]
    Schema(i64),
    #[error("batch key reused with a different request")]
    KeyConflict,
    #[error("invalid agent beat or candidate")]
    InvalidBeat,
    #[error("expected beat {0}")]
    Ordinal(i64),
    #[error("session head is now {0}")]
    Stale(i64),
    #[error("turn closed or candidate no longer authorized")]
    NotAdmitted,
    #[error("number outside the interoperable JSON range")]
    NumberRange,
    #[error("profile catalog or committed history failed verification")]
    Integrity,
}

pub struct SceneStore {
    db: Connection,
}

impl SceneStore {
    /// Open a host-selected local file. Never adopt an unversioned legacy database.
    pub fn open(path: impl AsRef<Path>) -> Result<Self, Error> {
        let mut db = Connection::open_with_flags(
            path,
            rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE | rusqlite::OpenFlags::SQLITE_OPEN_CREATE,
        )?;
        // Inspect before changing the file's persistent journal mode. Recheck
        // under the write lock in case another process initialized it meanwhile.
        let inspection = db.transaction()?;
        check_schema(&inspection)?;
        inspection.commit()?;
        let mode: String = db.query_row("PRAGMA journal_mode=WAL", [], |r| r.get(0))?;
        if mode != "wal" {
            return Err(Error::WalUnavailable);
        }
        db.execute_batch(
            "PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON;",
        )?;
        let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let version = check_schema(&tx)?;
        if version == 0 {
            tx.execute_batch(include_str!("../migrations/001_initial.sql"))?;
            tx.pragma_update(None, "application_id", APPLICATION_ID)?;
        }
        if version < 2 {
            tx.execute_batch(include_str!("../migrations/002_conversations.sql"))?;
            tx.pragma_update(None, "user_version", 2)?;
        }
        if version < 3 {
            tx.execute_batch(include_str!("../migrations/003_playback.sql"))?;
            tx.pragma_update(None, "user_version", 3)?;
        }
        if version < 4 {
            tx.execute_batch(include_str!("../migrations/004_playback_selection.sql"))?;
            tx.pragma_update(None, "user_version", 4)?;
        }
        if version < 5 {
            tx.execute_batch(include_str!("../migrations/005_csv_origin.sql"))?;
            tx.pragma_update(None, "user_version", 5)?;
        }
        if version < 6 {
            tx.execute_batch(include_str!("../migrations/006_projects.sql"))?;
            tx.pragma_update(None, "user_version", 6)?;
        }
        if version < 7 {
            tx.execute_batch(include_str!("../migrations/007_background.sql"))?;
            tx.pragma_update(None, "user_version", 7)?;
        }
        if version < 8 {
            tx.execute_batch(include_str!("../migrations/008_familiarity.sql"))?;
            tx.pragma_update(None, "user_version", 8)?;
        }
        if version < 9 {
            tx.execute_batch(include_str!("../migrations/009_work_draft.sql"))?;
            tx.pragma_update(None, "user_version", 9)?;
        }
        if version < 10 {
            tx.execute_batch(include_str!("../migrations/010_explorations.sql"))?;
            tx.pragma_update(None, "user_version", 10)?;
        }
        tx.commit()?;
        Ok(Self { db })
    }

    /// Creating a chat and moving the previous active one into history are atomic.
    pub fn create_session(&mut self, id: &str, wall_ms: i64) -> Result<(), Error> {
        let tx = self
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        tx.execute(
            "UPDATE session SET status='history', last_active_wall=?1 WHERE status='active'",
            [wall_ms],
        )?;
        tx.execute(
            "INSERT INTO session(session_id,status,created_wall,last_active_wall,schema_version)
                    VALUES (?1,'active',?2,?2,1)",
            params![id, wall_ms],
        )?;
        tx.commit()?;
        Ok(())
    }
}

fn check_schema(db: &Connection) -> Result<i64, Error> {
    let version = db.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    let app_id: i64 = db.query_row("PRAGMA application_id", [], |r| r.get(0))?;
    let recognized: bool = match (version, app_id) {
        (0, 0) => db.query_row("SELECT NOT EXISTS(SELECT 1 FROM sqlite_schema)", [], |r| {
            r.get(0)
        })?,
        (1, APPLICATION_ID) => db.query_row(
            "SELECT EXISTS(SELECT 1 FROM pragma_table_info('batch_receipt') WHERE name='beat_no')",
            [],
            |r| r.get(0),
        )?,
        (2..=10, APPLICATION_ID) => db.query_row(
            "SELECT EXISTS(SELECT 1 FROM pragma_table_info('session') WHERE name='draft')
             AND EXISTS(SELECT 1 FROM pragma_table_info('chat_message') WHERE name='revision')
             AND EXISTS(SELECT 1 FROM pragma_table_info('batch_receipt') WHERE name='beat_no')
             AND (?1=2 OR EXISTS(SELECT 1 FROM pragma_table_info('playback_cursor') WHERE name='focus_id'))
             AND (?1<4 OR EXISTS(SELECT 1 FROM pragma_table_info('playback_cursor') WHERE name='selection_json'))
             AND (?1<5 OR EXISTS(SELECT 1 FROM pragma_table_info('csv_origin') WHERE name='source_name'))
             AND (?1<6 OR (EXISTS(SELECT 1 FROM pragma_table_info('project') WHERE name='provider_allowed')
             AND EXISTS(SELECT 1 FROM pragma_table_info('session') WHERE name='project_id')))
             AND (?1<7 OR EXISTS(SELECT 1 FROM pragma_table_info('background_question') WHERE name='task_id'))
             AND (?1<8 OR EXISTS(SELECT 1 FROM pragma_index_list('familiarity') WHERE name='familiarity_recent'))
             AND (?1<9 OR EXISTS(SELECT 1 FROM pragma_table_info('session') WHERE name='work_draft'))
             AND (?1<10 OR (EXISTS(SELECT 1 FROM pragma_table_info('exploration') WHERE name='anchor_json')
             AND EXISTS(SELECT 1 FROM pragma_table_info('exploration_position') WHERE name='sample_json')))",
            [version],
            |r| r.get(0),
        )?,
        _ => false,
    };
    if !recognized {
        return Err(Error::Schema(version));
    }
    Ok(version)
}

#[cfg(test)]
mod tests;
