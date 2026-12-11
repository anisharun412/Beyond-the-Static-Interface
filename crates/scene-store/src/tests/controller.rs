//! Exercise the real controller and SQLite writer without shipping a test IPC endpoint.
use super::*;
use std::io::{BufRead, BufReader, Write};
use std::process::{Command, Stdio};

#[test]
#[ignore = "requires npm ci and Node.js"]
fn controller_round_trip() {
    let mut child = Command::new("node")
        .current_dir(concat!(env!("CARGO_MANIFEST_DIR"), "/../.."))
        .args(["--experimental-strip-types", "tests/native-scene.mjs"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap())
        .read_line(&mut line)
        .unwrap();
    let input: Value = serde_json::from_str(&line).unwrap();
    let write = &input["write"];
    let request: SubmitBatch = serde_json::from_value(write["batch"].clone()).unwrap();
    let admission = &write["admission"];
    let mut events = vec![];
    let (_dir, mut store) = profile();
    for encoded in write["events"].as_array().unwrap() {
        let payload = &encoded["payload"];
        let mut components = std::collections::BTreeSet::new();
        if encoded["type"] == "spawn" {
            let component = &payload["component"];
            let key = component["hash"].as_str().unwrap();
            store
                .db
                .execute(
                    "INSERT INTO component_version VALUES (?1,?2,?3,?4,?5,'registered',1)",
                    params![
                        key,
                        component["componentId"].as_str(),
                        component["version"].as_i64(),
                        component["kind"].as_str(),
                        br#"{"kind":"fixture"}"#.as_slice()
                    ],
                )
                .unwrap();
            components.insert(key.to_owned());
        }
        events.push(Event {
            id: encoded["eventId"].as_str().unwrap().into(),
            kind: encoded["type"].as_str().unwrap().into(),
            schema_version: 1,
            causation: None,
            payload: payload.clone(),
            active_ms: encoded["activeMs"].as_i64().unwrap(),
            wall_ms: encoded["wallMs"].as_i64().unwrap(),
            components,
            themes: Default::default(),
            snapshots: Default::default(),
        });
    }
    assert_eq!(write["presentation"], "background");
    let plan = Candidate {
        author: Author::Agent,
        id: admission["candidateId"].as_str().unwrap().into(),
        txn: admission["txn"].as_str().unwrap().into(),
        presentation: Presentation::Background,
        ref_map: serde_json::from_value(write["refMap"].clone()).unwrap(),
        accepted_ops: events.iter().map(|e| e.payload.clone()).collect(),
        events,
    };
    let bytes = store.commit_agent(&request, &Guard(Some(plan))).unwrap();
    assert_eq!(bytes, store.commit_agent(&request, &Guard(None)).unwrap());
    let receipt: Value = serde_json::from_slice(&bytes).unwrap();
    let request_hash: String = store
        .db
        .query_row("SELECT request_hash FROM batch_receipt", [], |row| {
            row.get(0)
        })
        .unwrap();
    assert_eq!(request_hash, input["requestHash"]);
    assert_eq!(count(&store.db, "SELECT count(*) FROM component_ref"), 1);
    let mut stmt = store
        .db
        .prepare(
            "SELECT session_id,seq,event_id,txn_id,correlation_id,author,type,
        schema_version,payload,active_ms,wall_ms,prev_hash,hash FROM event ORDER BY seq",
        )
        .unwrap();
    let rows = stmt
        .query_map([], |row| {
            let payload: Value = serde_json::from_slice(&row.get::<_, Vec<u8>>(8)?).unwrap();
            Ok(json!({
                "sessionId":row.get::<_,String>(0)?, "seq":row.get::<_,i64>(1)?,
                "eventId":row.get::<_,String>(2)?, "txn":row.get::<_,String>(3)?,
                "correlation":row.get::<_,String>(4)?, "author":row.get::<_,String>(5)?,
                "type":row.get::<_,String>(6)?, "schemaVersion":row.get::<_,i64>(7)?,
                "payload":payload, "activeMs":row.get::<_,i64>(9)?, "wallMs":row.get::<_,i64>(10)?,
                "prevHash":row.get::<_,String>(11)?, "hash":row.get::<_,String>(12)?
            }))
        })
        .unwrap()
        .collect::<Result<Vec<_>, _>>()
        .unwrap();
    writeln!(
        child.stdin.take().unwrap(),
        "{}",
        json!({"receipt":receipt,"events":rows})
    )
    .unwrap();
    assert!(child.wait().unwrap().success());
}
