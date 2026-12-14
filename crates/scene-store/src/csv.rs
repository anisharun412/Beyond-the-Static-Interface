use crate::{canonical_hash, Error, SceneStore};
use rusqlite::{params, OptionalExtension, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::json;

const ENCODING: &str = "text/csv;charset=utf-8";
const MAX_BYTES: usize = 128 * 1024;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CsvDataRef {
    pub source: String,
    pub locator: String,
    pub schema_id: String,
    pub snapshot_id: String,
}

pub struct CsvSnapshot {
    reference: CsvDataRef,
    name: String,
    content_hash: String,
    bytes: Vec<u8>,
}

#[derive(Debug)]
pub struct StoredCsv {
    pub origin: CsvOrigin,
    pub name: String,
    pub imported_wall: i64,
    pub bytes: Vec<u8>,
}

/// Classification is bound to the committed import event. Old databases did
/// not distinguish imported CSV from the normalized actions table.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CsvOrigin {
    Attachment,
    Workflow,
    Legacy,
}

impl CsvOrigin {
    pub fn prefix(self) -> &'static str {
        match self {
            Self::Attachment => "local-csv",
            Self::Workflow => "local-workflow",
            Self::Legacy => "local",
        }
    }

    fn from_event(author: &str, correlation: &str) -> Self {
        match (author, correlation) {
            ("system", id) if id.starts_with("local-workflow-") => Self::Workflow,
            ("system", id) if id.starts_with("local-csv-") => Self::Attachment,
            _ => Self::Legacy,
        }
    }
}

impl CsvSnapshot {
    /// The trusted caller validates CSV structure before staging these original bytes.
    pub fn from_bytes(locator: &str, name: &str, bytes: Vec<u8>) -> Result<Self, Error> {
        let id = locator
            .strip_prefix("attachment:")
            .ok_or(Error::Integrity)?;
        if id.len() != 32
            || !id
                .bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
            || name.trim().is_empty()
            || name.encode_utf16().count() > 255
            || name.contains(['/', '\\'])
            || name.chars().any(|c| c <= '\u{1f}')
            || bytes.is_empty()
            || bytes.len() > MAX_BYTES
            || bytes.contains(&0)
            || std::str::from_utf8(&bytes).is_err()
        {
            return Err(Error::Integrity);
        }
        let content_hash = crate::writer::hash_bytes(&bytes);
        let snapshot_id = canonical_hash(&json!([locator, content_hash]))?;
        Ok(Self {
            reference: CsvDataRef {
                source: "filesystem".into(),
                locator: locator.into(),
                schema_id: "csv.v1".into(),
                snapshot_id,
            },
            content_hash,
            name: name.into(),
            bytes,
        })
    }

    pub fn reference(&self) -> &CsvDataRef {
        &self.reference
    }

    pub(crate) fn retain(
        &self,
        tx: &Transaction,
        session: &str,
        created_wall: i64,
    ) -> Result<(), Error> {
        let locator_hash = canonical_hash(&json!(self.reference.locator))?;
        tx.execute("INSERT INTO data_snapshot(snapshot_id,content_hash,locator_hash,encoding,bytes,created_wall)
            VALUES (?1,?2,?3,?4,?5,?6) ON CONFLICT(snapshot_id) DO NOTHING",
            params![self.reference.snapshot_id,self.content_hash,locator_hash,ENCODING,self.bytes,created_wall])?;
        let matches: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM data_snapshot WHERE snapshot_id=?1
            AND content_hash=?2 AND locator_hash=?3 AND encoding=?4 AND bytes=?5)",
            params![
                self.reference.snapshot_id,
                self.content_hash,
                locator_hash,
                ENCODING,
                self.bytes
            ],
            |row| row.get(0),
        )?;
        if !matches {
            return Err(Error::Integrity);
        }
        tx.execute(
            "INSERT INTO csv_origin(session_id,snapshot_id,source_name,imported_wall)
            VALUES (?1,?2,?3,?4) ON CONFLICT(session_id,snapshot_id) DO NOTHING",
            params![session, self.reference.snapshot_id, self.name, created_wall],
        )?;
        Ok(())
    }
}

impl SceneStore {
    /// Only committed references visible in this chat's event prefix may be resolved.
    pub fn resolve_csv(
        &self,
        session: &str,
        revision: i64,
        reference: &CsvDataRef,
    ) -> Result<Option<StoredCsv>, Error> {
        let row = self.db.query_row(
            "SELECT d.bytes,d.content_hash,d.locator_hash,o.source_name,o.imported_wall,e.author,e.correlation_id FROM data_snapshot d
             JOIN csv_origin o ON o.snapshot_id=d.snapshot_id AND o.session_id=?3
             JOIN data_ref r ON r.snapshot_id=d.snapshot_id AND r.session_id=o.session_id
             JOIN event e ON e.session_id=r.session_id AND e.seq=r.at_seq
             JOIN session s ON s.session_id=r.session_id
             WHERE d.snapshot_id=?1 AND d.encoding=?2 AND r.at_seq<=?4 AND ?4<=s.head_seq
             ORDER BY r.at_seq DESC LIMIT 1",
             params![reference.snapshot_id,ENCODING,session,revision],
             |r| Ok((r.get::<_, Vec<u8>>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?,
                  r.get::<_, String>(3)?, r.get::<_, i64>(4)?,
                  CsvOrigin::from_event(&r.get::<_,String>(5)?,&r.get::<_,String>(6)?)))).optional()?;
        let Some((bytes, hash, locator_hash, name, imported_wall, origin)) = row else {
            return Ok(None);
        };
        let snapshot = CsvSnapshot::from_bytes(&reference.locator, &name, bytes)?;
        if &snapshot.reference != reference
            || snapshot.content_hash != hash
            || canonical_hash(&json!(reference.locator))? != locator_hash
        {
            return Err(Error::Integrity);
        }
        Ok(Some(StoredCsv {
            origin,
            name,
            imported_wall,
            bytes: snapshot.bytes,
        }))
    }
}
