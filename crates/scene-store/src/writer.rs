use crate::{CsvSnapshot, Error, SceneStore};
use rusqlite::{params, OptionalExtension, Transaction, TransactionBehavior};
use serde::Serialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, BTreeSet};

const SAFE: i64 = (1 << 53) - 1;

#[derive(Serialize)]
#[cfg_attr(test, derive(serde::Deserialize))]
#[serde(rename_all = "camelCase")]
pub struct AgentBeat {
    pub version: u8,
    pub turn_id: String,
    pub batch_id: String,
    pub beat_no: i64,
}

#[derive(Serialize)]
#[cfg_attr(test, derive(serde::Deserialize))]
#[serde(rename_all = "camelCase")]
pub struct SubmitBatch {
    pub session_id: String,
    pub correlation: String,
    pub agent_beat: AgentBeat,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub alias_scope: Option<String>,
    pub base_rev: i64,
    pub ops: Vec<Value>,
}

#[derive(Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Presentation {
    Pending,
    Background,
}

/// A trusted, already normalized event. Dependencies include nested proposal
/// alternatives and staged repairs, resolved by the semantic verifier.
pub struct Event {
    pub id: String,
    pub causation: Option<String>,
    pub kind: String,
    pub schema_version: u32,
    pub payload: Value,
    pub active_ms: i64,
    pub wall_ms: i64,
    pub components: BTreeSet<String>,
    pub themes: BTreeSet<String>,
    pub snapshots: BTreeSet<String>,
}

#[derive(Clone, Copy, PartialEq)]
pub enum Author {
    User,
    Agent,
    System,
}
impl Author {
    pub fn name(self) -> &'static str {
        match self {
            Self::User => "user",
            Self::Agent => "agent",
            Self::System => "system",
        }
    }
}

pub struct Candidate {
    pub author: Author,
    pub id: String,
    pub txn: String,
    pub presentation: Presentation,
    pub events: Vec<Event>,
    pub accepted_ops: Vec<Value>,
    pub ref_map: BTreeMap<String, String>,
}

/// Implement only on the host's locked admission guard. Check principal,
/// open turn, proof binding to this request and current frozen generations.
/// Hold the guard through commit. Never call a remote verifier under the lock.
pub trait AdmissionFence {
    fn verified_candidate(&self, request: &SubmitBatch) -> Option<&Candidate>;
    /// Reconcile each independently computed envelope digest before COMMIT.
    fn matches_event(&self, ordinal: usize, hash: &str) -> bool;
    /// A host with independently changing admission state holds its generation
    /// guard across this final commit. Serialized callers already own that guard.
    fn commit_if_current(
        &self,
        request: &SubmitBatch,
        commit: impl FnOnce() -> Result<(), Error>,
    ) -> Result<(), Error> {
        self.verified_candidate(request).ok_or(Error::NotAdmitted)?;
        commit()
    }
}

fn check_numbers(value: &Value) -> Result<(), Error> {
    match value {
        Value::Number(n)
            if n.as_f64()
                .is_none_or(|x| !x.is_finite() || x.abs() > SAFE as f64) =>
        {
            Err(Error::NumberRange)
        }
        Value::Array(a) => a.iter().try_for_each(check_numbers),
        Value::Object(o) => o.values().try_for_each(check_numbers),
        _ => Ok(()),
    }
}

pub(crate) fn canonical(value: &Value) -> Result<Vec<u8>, Error> {
    check_numbers(value)?;
    Ok(serde_json_canonicalizer::to_vec(value)?)
}

pub(crate) fn hash(value: &Value) -> Result<String, Error> {
    Ok(hash_bytes(&canonical(value)?))
}

pub(crate) fn hash_bytes(bytes: &[u8]) -> String {
    use std::fmt::Write;
    let mut hex = String::with_capacity(64);
    for byte in Sha256::digest(bytes) {
        write!(hex, "{byte:02x}").expect("writing to String cannot fail");
    }
    hex
}

impl SceneStore {
    /// Return canonical CommitReceipt bytes, including for a previously closed turn.
    pub fn commit_agent(
        &mut self,
        request: &SubmitBatch,
        fence: &impl AdmissionFence,
    ) -> Result<Vec<u8>, Error> {
        self.commit_batch(request, fence, None)
    }

    /// The imported bytes and the beat that introduces them share one SQLite commit.
    pub fn commit_csv(
        &mut self,
        request: &SubmitBatch,
        fence: &impl AdmissionFence,
        snapshot: &CsvSnapshot,
    ) -> Result<Vec<u8>, Error> {
        let reference = serde_json::to_value(snapshot.reference())?;
        if !request.ops.iter().any(|op| {
            op.get("data") == Some(&reference)
                || op.get("dataRef") == Some(&reference)
                || op["props"].get("dataRef") == Some(&reference)
        }) {
            return Err(Error::InvalidBeat);
        }
        self.commit_batch(request, fence, Some(snapshot))
    }

    fn commit_batch(
        &mut self,
        request: &SubmitBatch,
        fence: &impl AdmissionFence,
        csv: Option<&CsvSnapshot>,
    ) -> Result<Vec<u8>, Error> {
        let b = &request.agent_beat;
        let session = &request.session_id;
        let request_hash = hash(&serde_json::to_value(request)?)?;
        let tx = self
            .db
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        let stored: Option<(String, Vec<u8>)> = tx
            .query_row(
                "SELECT request_hash,receipt_json FROM batch_receipt
             WHERE session_id=?1 AND turn_id=?2 AND batch_id=?3",
                params![session, b.turn_id, b.batch_id],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?;
        if let Some((original, bytes)) = stored {
            if original != request_hash {
                return Err(Error::KeyConflict);
            }
            tx.commit()?;
            return Ok(bytes);
        }
        if b.version != 1
            || request.ops.is_empty()
            || b.turn_id.is_empty()
            || b.batch_id.is_empty()
            || request
                .alias_scope
                .as_ref()
                .is_some_and(|scope| scope != &b.turn_id)
        {
            return Err(Error::InvalidBeat);
        }
        let next: i64 = tx.query_row(
            "SELECT coalesce(max(beat_no),0)+1 FROM batch_receipt WHERE session_id=?1 AND turn_id=?2",
            params![session,b.turn_id], |r| r.get(0))?;
        if b.beat_no != next {
            return Err(Error::Ordinal(next));
        }
        let (head, mut prev): (i64, String) = tx.query_row(
            "SELECT head_seq, coalesce(hash,printf('%064d',0)) FROM session s
             LEFT JOIN event e ON e.session_id=s.session_id AND e.seq=s.head_seq
             WHERE s.session_id=?1 AND s.status<>'archived'",
            [session],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )?;
        if head != request.base_rev {
            return Err(Error::Stale(head));
        }
        let candidate = fence
            .verified_candidate(request)
            .ok_or(Error::NotAdmitted)?;
        if candidate.events.is_empty()
            || candidate.accepted_ops.is_empty()
            || candidate.id.is_empty()
            || candidate.txn.is_empty()
        {
            return Err(Error::InvalidBeat);
        }
        let mut seq = head;
        if let Some(csv) = csv {
            let reference = serde_json::to_value(csv.reference())?;
            let mut attachments = candidate
                .events
                .iter()
                .filter(|e| e.snapshots.contains(&csv.reference().snapshot_id));
            let event = attachments.next().ok_or(Error::InvalidBeat)?;
            if !std::iter::once(event).chain(attachments).all(|e| {
                e.payload.get("data") == Some(&reference)
                    || e.payload.get("dataRef") == Some(&reference)
                    || e.payload["props"].get("dataRef") == Some(&reference)
            }) {
                return Err(Error::InvalidBeat);
            }
            if candidate.author != Author::System {
                return Err(Error::NotAdmitted);
            }
            csv.retain(&tx, session, event.wall_ms)?;
        }
        let mut ids = Vec::with_capacity(candidate.events.len());
        for (ordinal, event) in candidate.events.iter().enumerate() {
            for key in &event.snapshots {
                if csv.is_some_and(|import| &import.reference().snapshot_id == key) {
                    continue;
                }
                let foreign_csv: bool = tx.query_row("SELECT EXISTS(SELECT 1 FROM data_snapshot d
                    WHERE d.snapshot_id=?1 AND d.encoding='text/csv;charset=utf-8' AND NOT EXISTS(
                    SELECT 1 FROM data_ref r WHERE r.session_id=?2 AND r.snapshot_id=d.snapshot_id))",
                    params![key,session], |r| r.get(0))?;
                if foreign_csv {
                    return Err(Error::NotAdmitted);
                }
            }
            seq += 1;
            prev = append(&tx, request, candidate, event, seq, &prev)?;
            if !fence.matches_event(ordinal, &prev) {
                return Err(Error::Integrity);
            }
            ids.push(&event.id);
        }
        let receipt = canonical(&json!({
            "version":1, "sessionId":session, "turnId":b.turn_id, "batchId":b.batch_id,
            "beatNo":next, "rev":seq, "durableRev":seq, "eventRange":{"first":head+1,"last":seq},
            "events":ids, "refMap":candidate.ref_map, "committedOpHash":hash(&json!(candidate.accepted_ops))?,
            "candidateId":candidate.id, "presentation":candidate.presentation
        }))?;
        tx.execute("INSERT INTO batch_receipt(session_id,turn_id,batch_id,beat_no,request_hash,first_seq,last_seq,receipt_json)
                    VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
            params![session,b.turn_id,b.batch_id,next,request_hash,head+1,seq,receipt])?;
        // The visible chat entry and its scene revision survive (or roll back) together.
        if candidate.author.name() == "agent" && b.batch_id.starts_with("beat-") {
            let body = request
                .ops
                .iter()
                .map(|op| {
                    op["props"]["text"]
                        .as_str()
                        .or_else(|| op["props"]["title"].as_str())
                        .map(str::to_owned)
                        .or_else(|| {
                            op["props"]["steps"].as_array().map(|s| {
                                s.iter()
                                    .filter_map(Value::as_str)
                                    .collect::<Vec<_>>()
                                    .join(" → ")
                            })
                        })
                        .unwrap_or_else(|| {
                            format!(
                                "{} {}",
                                op["type"].as_str().unwrap_or("scene"),
                                op["id"].as_str().unwrap_or("object")
                            )
                        })
                })
                .collect::<Vec<_>>()
                .join("\n");
            tx.execute("INSERT INTO chat_message(session_id,turn_id,role,body,revision) VALUES(?1,?2,'tool',?3,?4)",
                params![session,format!("{}:{}",b.turn_id,b.batch_id),body,seq])?;
        } else if let [op] = request.ops.as_slice() {
            if op["type"] == "spawn" {
                let props = &op["props"];
                let body = props["text"]
                    .as_str()
                    .or_else(|| props["name"].as_str())
                    .or_else(|| props["title"].as_str())
                    .map(String::from)
                    .or_else(|| {
                        props["steps"].as_array().map(|steps| {
                            steps
                                .iter()
                                .filter_map(Value::as_str)
                                .collect::<Vec<_>>()
                                .join(" → ")
                        })
                    });
                if let Some(body) = body {
                    let local =
                        b.turn_id.starts_with("local-") && candidate.author.name() == "system";
                    if local || candidate.author.name() == "agent" {
                        tx.execute("INSERT INTO chat_message(session_id,turn_id,role,body,revision) VALUES(?1,?2,?3,?4,?5)",
                            params![session,format!("{}:{}",b.turn_id,b.batch_id),if local {"user"}else{"assistant"},body,seq])?;
                        tx.execute("UPDATE session SET title=substr(trim(?2),1,60) WHERE session_id=?1 AND title IS NULL",params![session,body])?;
                    }
                }
            }
        }
        fence.commit_if_current(request, || Ok(tx.commit()?))?;
        Ok(receipt)
    }
}

fn append(
    tx: &Transaction<'_>,
    request: &SubmitBatch,
    candidate: &Candidate,
    e: &Event,
    seq: i64,
    prev: &str,
) -> Result<String, Error> {
    let session = &request.session_id;
    let txn = &candidate.txn;
    let author = candidate.author.name();
    let mut envelope = json!({
        "eventId":e.id,"seq":seq,"sessionId":session,"schemaVersion":e.schema_version,
        "author":author,"txn":txn,"correlation":request.correlation,"type":e.kind,
        "payload":e.payload,"activeMs":e.active_ms,"wallMs":e.wall_ms,"prevHash":prev
    });
    if let Some(id) = &e.causation {
        envelope["causation"] = json!(id);
    }
    let digest = hash(&envelope)?;
    tx.execute(
        "INSERT INTO event(session_id,seq,event_id,txn_id,correlation_id,causation_id,author,type,
                schema_version,payload,active_ms,wall_ms,prev_hash,hash)
                VALUES (?1,?2,?3,?4,?5,?6,?14,?7,?8,?9,?10,?11,?12,?13)",
        params![
            session,
            seq,
            e.id,
            txn,
            request.correlation,
            e.causation,
            e.kind,
            e.schema_version,
            canonical(&e.payload)?,
            e.active_ms,
            e.wall_ms,
            prev,
            digest,
            author
        ],
    )?;
    for key in &e.components {
        tx.execute(
            "INSERT INTO component_ref(session_id,first_seq,content_hash) VALUES (?1,?2,?3)
                    ON CONFLICT(session_id,content_hash) DO NOTHING",
            params![session, seq, key],
        )?;
    }
    for key in &e.themes {
        tx.execute(
            "INSERT INTO theme_ref(session_id,at_seq,theme_hash) VALUES (?1,?2,?3)",
            params![session, seq, key],
        )?;
    }
    for key in &e.snapshots {
        tx.execute(
            "INSERT INTO data_ref(session_id,at_seq,snapshot_id) VALUES (?1,?2,?3)",
            params![session, seq, key],
        )?;
    }
    Ok(digest)
}
