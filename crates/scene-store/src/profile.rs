use crate::writer::{canonical, hash};
use crate::{Error, SceneStore, SubmitBatch};
use rusqlite::{params, OptionalExtension, TransactionBehavior};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};

pub struct Profile {
    pub session_id: String,
    pub head: i64,
    pub active_ms: i64,
}

fn field<'a>(value: &'a Value, key: &str) -> Result<&'a str, Error> {
    value[key]
        .as_str()
        .filter(|s| !s.is_empty())
        .ok_or(Error::Integrity)
}

fn verify(def: &Value, suffix: &str) -> Result<Vec<u8>, Error> {
    let mut body = def.clone();
    body.as_object_mut().ok_or(Error::Integrity)?.remove("hash");
    let mut hasher = Sha256::new();
    hasher.update(canonical(&body)?);
    hasher.update(suffix.as_bytes());
    let actual: String = hasher
        .finalize()
        .iter()
        .map(|n| format!("{n:02x}"))
        .collect();
    if actual != field(def, "hash")? {
        return Err(Error::Integrity);
    }
    canonical(def)
}

impl SceneStore {
    /// Only the authenticated controller's bundled seed enters this transaction.
    pub fn bootstrap(
        &mut self,
        seed: &Value,
        module_digest: &str,
        fresh_id: &str,
        wall: i64,
    ) -> Result<Profile, Error> {
        let tx = self
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        let components = seed["components"]
            .as_array()
            .filter(|a| !a.is_empty())
            .ok_or(Error::Integrity)?;
        for def in components {
            let imp = &def["implementation"];
            if imp["lane"] != "native"
                || imp["buildDigest"] != module_digest
                || module_digest.len() != 64
            {
                return Err(Error::Integrity);
            }
            let bytes = verify(def, module_digest)?;
            let key = field(def, "hash")?;
            let id = field(def, "componentId")?;
            let version = def["version"]
                .as_i64()
                .filter(|n| *n > 0)
                .ok_or(Error::Integrity)?;
            let kind = field(def, "kind")?;
            tx.execute("INSERT INTO component_version(content_hash,component_id,version,kind,definition,status,registered_wall)
                VALUES(?1,?2,?3,?4,?5,'registered',?6) ON CONFLICT(content_hash) DO NOTHING",
                params![key,id,version,kind,bytes,wall])?;
            if !tx.query_row("SELECT EXISTS(SELECT 1 FROM component_version WHERE content_hash=?1 AND component_id=?2
                AND version=?3 AND kind=?4 AND definition=?5 AND status='registered')",
                params![key,id,version,kind,bytes],|r|r.get::<_,bool>(0))? {return Err(Error::Integrity)}
        }
        let theme = &seed["theme"];
        let bytes = verify(theme, "")?;
        let key = field(theme, "hash")?;
        let id = field(theme, "themeId")?;
        let version = theme["version"]
            .as_i64()
            .filter(|n| *n > 0)
            .ok_or(Error::Integrity)?;
        tx.execute("INSERT INTO theme_version(content_hash,theme_id,version,definition,status,registered_wall)
            VALUES(?1,?2,?3,?4,'registered',?5) ON CONFLICT(content_hash) DO NOTHING",
            params![key,id,version,bytes,wall])?;
        if !tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM theme_version WHERE content_hash=?1 AND theme_id=?2
            AND version=?3 AND definition=?4 AND status='registered')",
            params![key, id, version, bytes],
            |r| r.get::<_, bool>(0),
        )? {
            return Err(Error::Integrity);
        }
        let current: Option<String> = tx
            .query_row(
                "SELECT session_id FROM session WHERE status!='archived'
            ORDER BY status='active' DESC,last_active_wall DESC,session_id LIMIT 1",
                [],
                |r| r.get(0),
            )
            .optional()?;
        let session_id = if let Some(id) = current {
            tx.execute(
                "UPDATE session SET status='active' WHERE session_id=?1 AND status='history'",
                [&id],
            )?;
            id
        } else {
            tx.execute("INSERT INTO session(session_id,status,created_wall,last_active_wall,schema_version)
                VALUES(?1,'active',?2,?2,1)",params![fresh_id,wall])?;
            fresh_id.to_owned()
        };
        let (head, active_ms) = tx.query_row(
            "SELECT head_seq,coalesce(active_ms,0) FROM session s LEFT JOIN event e
            ON e.session_id=s.session_id AND e.seq=s.head_seq WHERE s.session_id=?1",
            [&session_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )?;
        tx.commit()?;
        Ok(Profile {
            session_id,
            head,
            active_ms,
        })
    }

    pub fn lookup(&self, request: &SubmitBatch) -> Result<Option<Value>, Error> {
        let b = &request.agent_beat;
        let row: Option<(String, Vec<u8>)> = self
            .db
            .query_row(
                "SELECT request_hash,receipt_json FROM batch_receipt
            WHERE session_id=?1 AND turn_id=?2 AND batch_id=?3",
                params![request.session_id, b.turn_id, b.batch_id],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?;
        if let Some((expected, bytes)) = row {
            if expected != hash(&serde_json::to_value(request)?)? {
                return Err(Error::KeyConflict);
            }
            return Ok(Some(serde_json::from_slice(&bytes)?));
        }
        Ok(None)
    }

    /// A public history cursor must point to the end of a complete receipt.
    pub fn previous_revision(&self, session: &str, revision: i64) -> Result<Option<i64>, Error> {
        let first: i64 = self.db.query_row(
            "SELECT first_seq FROM batch_receipt WHERE session_id=?1 AND last_seq=?2",
            params![session, revision],
            |row| row.get(0),
        )?;
        if first < 1 || first > revision || revision - first >= 64 {
            return Err(Error::Integrity);
        }
        Ok((first > 1).then_some(first - 1))
    }

    /// Read one complete receipt range at a time. P1b verifies the chain and fold.
    pub fn next_range(&self, session: &str, first: i64) -> Result<Value, Error> {
        let (last, bytes): (i64, Vec<u8>) = self.db.query_row(
            "SELECT last_seq,receipt_json FROM batch_receipt
            WHERE session_id=?1 AND first_seq=?2",
            params![session, first],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )?;
        let receipt: Value = serde_json::from_slice(&bytes)?;
        if last < first
            || last - first >= 64
            || receipt["sessionId"] != session
            || receipt["eventRange"] != json!({"first":first,"last":last})
            || receipt["durableRev"] != last
        {
            return Err(Error::Integrity);
        }
        let mut stmt=self.db.prepare("SELECT seq,event_id,txn_id,correlation_id,author,type,schema_version,payload,
            active_ms,wall_ms,prev_hash,hash,causation_id FROM event WHERE session_id=?1 AND seq BETWEEN ?2 AND ?3 ORDER BY seq")?;
        let mut rows = stmt.query(params![session, first, last])?;
        let mut events = Vec::new();
        while let Some(r) = rows.next()? {
            let payload: Value = serde_json::from_slice(&r.get::<_, Vec<u8>>(7)?)?;
            let mut e = json!({"sessionId":session,"seq":r.get::<_,i64>(0)?,"eventId":r.get::<_,String>(1)?,
                "txn":r.get::<_,String>(2)?,"correlation":r.get::<_,String>(3)?,"author":r.get::<_,String>(4)?,
                "type":r.get::<_,String>(5)?,"schemaVersion":r.get::<_,i64>(6)?,"payload":payload,
                "activeMs":r.get::<_,i64>(8)?,"wallMs":r.get::<_,i64>(9)?,"prevHash":r.get::<_,String>(10)?,
                "hash":r.get::<_,String>(11)?});
            if let Some(id) = r.get::<_, Option<String>>(12)? {
                e["causation"] = json!(id);
            }
            if e["eventId"] != receipt["events"][events.len()] {
                return Err(Error::Integrity);
            }
            events.push(e);
        }
        if events.len() as i64 != last - first + 1 {
            return Err(Error::Integrity);
        }
        Ok(json!({"first":first,"last":last,"events":events}))
    }
}
