use crate::host::{Error, SceneHost};
use dyui_scene_store::{AgentBeat, SubmitBatch};
use serde_json::json;
use std::path::PathBuf;

fn resources() -> PathBuf {
    std::env::current_exe()
        .unwrap()
        .parent()
        .unwrap()
        .parent()
        .unwrap()
        .join("controller")
}

fn request(host: &mut SceneHost) -> SubmitBatch {
    host.viewport(true);
    let turn = host.open_background_turn().unwrap();
    SubmitBatch {
        session_id: host.session_id().into(),
        correlation: "correlation".into(),
        agent_beat: AgentBeat {
            version: 1,
            turn_id: turn.clone(),
            batch_id: "first".into(),
            beat_no: 1,
        },
        alias_scope: Some(turn),
        base_rev: 0,
        ops: vec![
            json!({"type":"spawn","ref":"a","component":host.component(),"props":{"text":"Hello 图"}}),
            json!({"type":"promote","id":{"ref":"a"},"deltaQ":700}),
        ],
    }
}

#[test]
fn packaged_controller_commits_and_recovers() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let mut batch = request(&mut host);
    assert_eq!(host.projection().unwrap()["nodes"], json!([]));
    let original = host.submit(&batch).unwrap();
    assert_eq!(original["durableRev"], 2);
    host.close_turn();
    assert_eq!(host.submit(&batch).unwrap(), original);
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let restored = host.projection().unwrap();
    assert_eq!(restored["nodes"][0]["id"], original["refMap"]["a"]);
    assert_eq!(restored["nodes"][0]["intentQ"], 700);
    assert!(restored.get("sessionId").is_none());
    assert_eq!(host.submit(&batch).unwrap(), original);
    batch.ops[0]["props"]["text"] = json!("changed");
    assert!(matches!(
        host.submit(&batch),
        Err(Error::Store(dyui_scene_store::Error::KeyConflict))
    ));
    let mut next = request(&mut host);
    next.base_rev = 2;
    next.ops[0]["cause"] = original["refMap"]["a"].clone();
    assert_eq!(host.submit(&next).unwrap()["rev"], 4);
}

#[test]
fn invalid_op_and_rollback_leave_the_channel_usable() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let mut batch = request(&mut host);
    batch.ops[0]["props"]["style"] = json!("bad");
    assert!(matches!(host.submit(&batch), Err(Error::Rejected(_))));
    batch.ops[0]["props"] = json!({"text":"hello"});
    batch.agent_beat.beat_no = 2;
    assert!(matches!(
        host.submit(&batch),
        Err(Error::Store(dyui_scene_store::Error::Ordinal(1)))
    ));
    batch.agent_beat.beat_no = 1;
    assert_eq!(host.submit(&batch).unwrap()["rev"], 2);
    let stale = request(&mut host);
    host.close_turn();
    assert!(matches!(host.submit(&stale), Err(Error::Denied)));
}

#[test]
fn background_turns_require_a_measured_unfocused_view() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    assert!(matches!(host.open_background_turn(), Err(Error::Denied)));
    let batch = request(&mut host);
    host.focus(true);
    assert!(matches!(host.open_background_turn(), Err(Error::Denied)));
    host.focus(false);
    assert!(matches!(host.submit(&batch), Err(Error::Denied)));
    let batch = request(&mut host);
    host.viewport(false);
    assert!(matches!(host.submit(&batch), Err(Error::Denied)));
}

#[test]
fn tampered_resources_fail_before_opening_a_profile() {
    let dir = tempfile::tempdir().unwrap();
    std::fs::write(dir.path().join("node.exe"), b"invalid").unwrap();
    assert!(matches!(
        SceneHost::open(dir.path(), dir.path()),
        Err(Error::Protocol)
    ));
    assert!(!dir.path().join("scene.sqlite3").exists());
}
