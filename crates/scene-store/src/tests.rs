use super::*;
use serde_json::{json, Value};
use tempfile::TempDir;

mod controller;

#[test]
fn exploration_branches_survive_restart_and_reject_stale_writes() {
    let (dir, mut store) = profile();
    store
        .commit_agent(&request(), &Guard(Some(candidate())))
        .unwrap();
    store.save_draft("s", "unfinished", "prompt").unwrap();
    let child = Profile {
        session_id: "cache".into(),
        head: 0,
        active_ms: 0,
    };
    let mut point = Exploration {
        revision: 1,
        focus: Some("cpu".into()),
        selection: Some(json!({"excerpt":"cache"})),
        sample: Some(json!({"index":3})),
        anchor: Some(json!({"excerpt":"cache","topic":"CPU"})),
    };
    assert!(store
        .switch_session("s", &child, true, false, 2, Some(&point))
        .is_err());
    assert_eq!(count(&store.db, "SELECT COUNT(*) FROM session"), 1);
    point.revision = 2;
    store
        .switch_session("s", &child, true, false, 2, Some(&point))
        .unwrap();
    assert!(store.save_sample("s", 2, &json!({})).is_err());
    assert_eq!(store.blank_chat("cache").unwrap(), None);
    let mut req = request();
    req.session_id = "cache".into();
    let mut c = candidate();
    c.txn = "child-txn".into();
    for e in &mut c.events {
        e.id.insert_str(0, "child-");
    }
    store.commit_agent(&req, &Guard(Some(c))).unwrap();
    point.anchor = Some(json!({"excerpt":"SRAM","topic":"cache"}));
    let leaf = Profile {
        session_id: "sram".into(),
        head: 0,
        active_ms: 0,
    };
    store
        .switch_session("cache", &leaf, true, false, 3, Some(&point))
        .unwrap();
    drop(store);
    let mut store = SceneStore::open(dir.path().join("scene.db")).unwrap();
    let path = store.exploration("sram").unwrap();
    assert_eq!(path["trail"][0]["id"], "s");
    assert_eq!(path["trail"][1]["title"], "cache");
    assert_eq!(path["trail"][2]["title"], "SRAM");
    let root = store.session_profile("s").unwrap();
    store.switch_chat("sram", &root, false, false, 4).unwrap();
    let saved = store.exploration("s").unwrap();
    assert_eq!(saved["children"][0]["id"], "cache");
    assert_eq!(saved["sample"]["index"], 3);
    assert_eq!(store.draft("s").unwrap().0, "unfinished");
    assert!(store.branch_context("s").unwrap().is_none());
    assert!(store
        .branch_context("cache")
        .unwrap()
        .unwrap()
        .contains("cache"));
    let context = json!({"excerpt":"new detail"});
    store
        .remember_selection("s", 2, "cpu", &context, &context)
        .unwrap();
    assert_eq!(store.exploration("s").unwrap()["selection"], context);
    assert!(store.clear_reference("s", 1).is_err());
    assert!(store.clear_reference("cache", 2).is_err());
    store.clear_reference("s", 2).unwrap();
    drop(store);
    let store = SceneStore::open(dir.path().join("scene.db")).unwrap();
    let returned = store.exploration("s").unwrap();
    assert!(returned["selection"].is_null());
    assert_eq!(returned["sample"]["index"], 3);
    store.save_sample("s", 2, &json!({"index":0})).unwrap();
    assert_eq!(store.exploration("s").unwrap()["sample"]["index"], 0);
    assert!(store.save_sample("cache", 2, &json!({})).is_err());
}

#[test]
fn exposure_requires_unique_delivery_and_decays_by_pattern() {
    let (_dir, mut store) = profile();
    let pattern = "a".repeat(64);
    assert!(store.record_exposure("first", &pattern, 10).unwrap());
    assert!(!store.record_exposure("first", &pattern, 15).unwrap());
    assert!(store.record_exposure("second", &pattern, 10).unwrap());
    assert_eq!(store.exposure_snapshot(5).unwrap()[&pattern], 2000);
    assert_eq!(
        store.exposure_snapshot(10 + 30 * 86_400_000_i64).unwrap()[&pattern],
        736
    );
}

struct Guard(Option<Candidate>);
impl AdmissionFence for Guard {
    fn matches_event(&self, _: usize, _: &str) -> bool {
        true
    }
    fn verified_candidate(&self, _: &SubmitBatch) -> Option<&Candidate> {
        self.0.as_ref()
    }
}

#[test]
fn mismatched_controller_hash_rolls_back_the_entire_beat() {
    struct Diverged(Candidate);
    impl AdmissionFence for Diverged {
        fn verified_candidate(&self, _: &SubmitBatch) -> Option<&Candidate> {
            Some(&self.0)
        }
        fn matches_event(&self, ordinal: usize, _: &str) -> bool {
            ordinal == 0
        }
    }
    let (_dir, mut store) = profile();
    let result = store.commit_agent(&request(), &Diverged(candidate()));
    assert!(matches!(result, Err(Error::Integrity)));
    assert_eq!(count(&store.db, "SELECT count(*) FROM event"), 0);
    assert_eq!(count(&store.db, "SELECT head_seq FROM session"), 0);
    assert!(store.lookup(&request()).unwrap().is_none());
}

#[test]
fn invalidation_after_event_checks_rolls_back_receipt_and_events() {
    struct Revoked(Candidate, std::cell::Cell<bool>);
    impl AdmissionFence for Revoked {
        fn verified_candidate(&self, _: &SubmitBatch) -> Option<&Candidate> {
            self.1.get().then_some(&self.0)
        }
        fn matches_event(&self, ordinal: usize, _: &str) -> bool {
            if ordinal + 1 == self.0.events.len() {
                self.1.set(false);
            }
            true
        }
    }
    let (_dir, mut store) = profile();
    let fence = Revoked(candidate(), std::cell::Cell::new(true));
    assert!(matches!(
        store.commit_agent(&request(), &fence),
        Err(Error::NotAdmitted)
    ));
    assert!(store.lookup(&request()).unwrap().is_none());
    assert_eq!(count(&store.db, "SELECT head_seq FROM session"), 0);
    assert_eq!(count(&store.db, "SELECT count(*) FROM event"), 0);
}

fn request() -> SubmitBatch {
    SubmitBatch {
        session_id: "s".into(),
        correlation: "c".into(),
        base_rev: 0,
        agent_beat: AgentBeat {
            version: 1,
            turn_id: "t".into(),
            batch_id: "b".into(),
            beat_no: 1,
        },
        alias_scope: None,
        ops: vec![json!({"z":1,"a":"图"})],
    }
}

#[test]
fn invalid_theme_rolls_back_registration_and_conflicting_versions_stay_immutable() {
    use sha2::{Digest, Sha256};
    let dir = tempfile::tempdir().unwrap();
    let mut store = SceneStore::open(dir.path().join("scene.db")).unwrap();
    let module = "a".repeat(64);
    let digests = json!({"prose":module});
    let component = |name: &str| {
        let mut def = json!({"componentId":"prose","version":1,"kind":"prose","displayName":name,
            "implementation":{"lane":"native","entry":"prose","buildDigest":module}});
        let mut h = Sha256::new();
        h.update(writer::canonical(&def).unwrap());
        h.update(module.as_bytes());
        def["hash"] = json!(h
            .finalize()
            .iter()
            .map(|n| format!("{n:02x}"))
            .collect::<String>());
        def
    };
    let mut theme = json!({"themeId":"default","version":1});
    let correct = canonical_hash(&theme).unwrap();
    theme["hash"] = json!("invalid");
    let mut seed = json!({"components":[component("Prose")],"theme":theme});
    assert!(matches!(
        store.bootstrap(&seed, &digests, "s", 1),
        Err(Error::Integrity)
    ));
    assert_eq!(
        count(&store.db, "SELECT count(*) FROM component_version"),
        0
    );
    assert_eq!(count(&store.db, "SELECT count(*) FROM session"), 0);
    seed["theme"]["hash"] = json!(correct);
    store.bootstrap(&seed, &digests, "s", 2).unwrap();
    let mut conflict = seed.clone();
    conflict["components"][0] = component("Changed");
    assert!(store.bootstrap(&conflict, &digests, "other", 3).is_err());
    assert_eq!(
        store
            .bootstrap(&seed, &digests, "other", 4)
            .unwrap()
            .session_id,
        "s"
    );
    assert_eq!(
        count(&store.db, "SELECT count(*) FROM component_version"),
        1
    );
    assert_eq!(count(&store.db, "SELECT count(*) FROM theme_version"), 1);
}

fn candidate() -> Candidate {
    Candidate {
        author: Author::Agent,
        id: "plan".into(),
        txn: "tx".into(),
        presentation: Presentation::Pending,
        ref_map: [("chart".into(), "node".into())].into(),
        accepted_ops: vec![json!({"node":"node"})],
        events: ["e1", "e2"]
            .map(|id| Event {
                id: id.into(),
                causation: None,
                kind: "fixture".into(),
                schema_version: 1,
                payload: json!({"z":1,"a":"图"}),
                active_ms: 3,
                wall_ms: 4,
                components: Default::default(),
                themes: Default::default(),
                snapshots: Default::default(),
            })
            .into(),
    }
}

fn profile() -> (TempDir, SceneStore) {
    let dir = tempfile::tempdir().unwrap();
    let mut store = SceneStore::open(dir.path().join("scene.db")).unwrap();
    store.create_session("s", 1).unwrap();
    (dir, store)
}

fn count(db: &Connection, sql: &str) -> i64 {
    db.query_row(sql, [], |r| r.get(0)).unwrap()
}

#[test]
fn work_drafts_survive_upgrade_and_only_clear_on_matching_task_admission() {
    let (dir, store) = profile();
    store.save_draft("s", "Chat input", "prompt").unwrap();
    store
        .db
        .execute_batch("DROP TABLE exploration_position; DROP TABLE exploration; ALTER TABLE session DROP COLUMN work_draft; PRAGMA user_version=8;")
        .unwrap();
    drop(store);
    let mut store = SceneStore::open(dir.path().join("scene.db")).unwrap();
    assert_eq!(store.work_draft("s").unwrap(), "");
    assert_eq!(store.draft("s").unwrap().0, "Chat input");
    store.save_work_draft("s", "Research apples").unwrap();
    assert!(store.save_work_draft("s", &"x".repeat(4097)).is_err());
    assert!(store
        .start_question("s", "bad", "Research apples", 1, 2)
        .is_err());
    assert_eq!(store.work_draft("s").unwrap(), "Research apples");
    store
        .start_question("s", "task", "Research apples", 0, 3)
        .unwrap();
    assert_eq!(store.work_draft("s").unwrap(), "");
    store.save_work_draft("s", "Next question").unwrap();
    store.rename_chat("s", "Orchard").unwrap();
    store
        .record_message("s", "t", "assistant", "Fruit trees", 0)
        .unwrap();
    store.create_session("other", 4).unwrap();
    assert!(store.save_work_draft("s", "stale").is_err());
    drop(store);
    let store = SceneStore::open(dir.path().join("scene.db")).unwrap();
    assert_eq!(store.work_draft("s").unwrap(), "Next question");
    assert_eq!(store.work_draft("other").unwrap(), "");
    assert_eq!(store.chats("fruit", 0).unwrap()[0]["title"], "Orchard");
    assert_eq!(store.chats("APPLES", 0).unwrap()[0]["task"], "running");
    assert_eq!(store.chats("Orchard", 0).unwrap()[0]["hasDraft"], true);
}

#[test]
fn background_questions_cannot_cross_chats_or_overwrite_cancellation() {
    let (_dir, mut store) = profile();
    store.start_question("s", "q", "Question", 0, 1).unwrap();
    store.create_session("other", 2).unwrap();
    assert!(!store
        .finish_question("q", "other", "completed", Some("wrong"))
        .unwrap());
    assert!(store.finish_question("q", "s", "cancelled", None).unwrap());
    assert!(!store
        .finish_question("q", "s", "completed", Some("late"))
        .unwrap());
    assert_eq!(store.questions("s").unwrap()[0]["status"], "cancelled");
    store
        .start_question("other", "q2", "Question", 0, 3)
        .unwrap();
    store.interrupt_unfinished_questions().unwrap();
    assert_eq!(
        store.questions("other").unwrap()[0]["status"],
        "interrupted"
    );
}

#[test]
fn researched_prompt_consumes_exact_draft_without_losing_sources_or_overwriting_edits() {
    let (_dir, mut store) = profile();
    let draft = "  How does a membrane bend?  ";
    let body = "How does a membrane bend?\n\nVisual sources v2\nJournal\nA membrane moves.\nBook\nA rim supports it.";
    store.save_draft("s", draft, "prompt").unwrap();
    for bad in [
        "Different question\n\nVisual sources v2\nBook\nSource",
        "How does a membrane bend?\n\nVisual sources v2\nBook",
        "How does a membrane bend?\n\nVisual sources v2\nBook\n\u{202e}Source",
    ] {
        assert!(store
            .record_prompt("s", "invalid", bad, Some(draft), 0)
            .is_err());
    }
    assert!(store.recent_messages("s", None).unwrap().is_empty());
    assert_eq!(store.draft("s").unwrap().0, draft);
    store
        .record_prompt("s", "t1", body, Some(draft), 0)
        .unwrap();
    assert_eq!(store.draft("s").unwrap().0, "");
    assert_eq!(store.recent_messages("s", None).unwrap()[0]["body"], body);
    assert_eq!(store.chats("", 0).unwrap()[0]["title"], draft.trim());
    store.save_draft("s", "New draft", "prompt").unwrap();
    store
        .record_prompt("s", "t2", body, Some(draft), 0)
        .unwrap();
    assert_eq!(store.draft("s").unwrap().0, "New draft");
    // Manual uploads still consume the full literal message.
    store.save_draft("s", body, "prompt").unwrap();
    store.record_prompt("s", "t3", body, None, 0).unwrap();
    assert_eq!(store.draft("s").unwrap().0, "");
}

#[test]
fn recording_a_user_message_consumes_only_its_matching_chat_draft() {
    let (_dir, mut store) = profile();
    store.save_work_draft("s", "Work draft").unwrap();
    store.save_draft("s", "first", "prompt").unwrap();
    store.record_message("s", "t1", "user", "first", 0).unwrap();
    assert_eq!(store.draft("s").unwrap().0, "");
    store.save_draft("s", "follow up", "prompt").unwrap();
    store
        .record_message("s", "t1", "assistant", "follow up", 0)
        .unwrap();
    store
        .record_message("s", "t2", "user", "second", 0)
        .unwrap();
    assert_eq!(store.draft("s").unwrap().0, "follow up");
    store
        .record_message("s", "t3", "user", "follow up", 0)
        .unwrap();
    assert_eq!(store.draft("s").unwrap().0, "");
    assert_eq!(store.work_draft("s").unwrap(), "Work draft");
    assert_eq!(store.chats("", 0).unwrap()[0]["title"], "first");
}

#[test]
fn new_chats_reuse_only_pristine_sessions_in_the_current_project() {
    let (_dir, mut store) = profile();
    let blank = |store: &SceneStore, id: &str| store.blank_chat(id).unwrap();
    assert_eq!(blank(&store, "s").as_deref(), Some("s"));
    store.save_draft("s", "a draft", "prompt").unwrap();
    assert_eq!(blank(&store, "s"), None);
    store.save_draft("s", "", "prompt").unwrap();
    store.save_work_draft("s", "pending work").unwrap();
    assert_eq!(blank(&store, "s"), None);
    store.save_work_draft("s", "").unwrap();
    let other = Profile {
        session_id: "b".into(),
        head: 0,
        active_ms: 0,
    };
    store.switch_chat("s", &other, true, false, 2).unwrap();
    store.record_message("b", "t", "user", "hello", 0).unwrap();
    assert_eq!(blank(&store, "b").as_deref(), Some("s"));
    assert_eq!(store.chats("", 0).unwrap().len(), 1);
    assert!(store.chats("new chat", 0).unwrap().is_empty());
    assert_eq!(store.latest_history().unwrap(), None);
    store.create_project("b", "project", "Private").unwrap();
    assert_eq!(blank(&store, "b"), None);
    store.move_chat("b", None).unwrap();
    store.set_archived("s", true).unwrap();
    assert_eq!(blank(&store, "b"), None);
    store.set_archived("s", false).unwrap();
    store.rename_chat("s", "New chat").unwrap();
    assert_eq!(blank(&store, "b"), None);
    assert_eq!(store.chats("", 0).unwrap().len(), 2);
}

#[test]
fn project_permissions_follow_chat_membership_and_survive_reopen() {
    let (dir, mut store) = profile();
    assert!(store.provider_allowed("s").unwrap());
    store.create_project("s", "p", "Sunrise").unwrap();
    assert!(!store.provider_allowed("s").unwrap());
    assert!(store.create_project("s", "q", "sunrise").is_err());
    store.allow_provider("s", "p", true).unwrap();
    store.rename_chat("s", "Sunrise plans").unwrap();
    store
        .switch_chat(
            "s",
            &Profile {
                session_id: "second".into(),
                head: 0,
                active_ms: 0,
            },
            true,
            false,
            2,
        )
        .unwrap();
    assert!(store.provider_allowed("second").unwrap());
    assert_eq!(store.chats("Sunrise", 0).unwrap().len(), 2);
    store.create_project("second", "q", "Private").unwrap();
    assert!(store.allow_provider("second", "p", false).is_err());
    drop(store);
    let store = SceneStore::open(dir.path().join("scene.db")).unwrap();
    assert!(!store.provider_allowed("second").unwrap());
    assert_eq!(store.projects("second").unwrap()["current"], "q");
    store.move_chat("second", Some("p")).unwrap();
    assert!(store.provider_allowed("second").unwrap());
}

#[test]
fn profile_settings_and_session_switch_are_durable() {
    let (dir, mut store) = profile();
    store.create_session("second", 2).unwrap();
    assert!(store.create_session("s", 3).is_err());
    drop(store);
    let db = SceneStore::open(dir.path().join("scene.db")).unwrap().db;
    assert_eq!(count(&db, "PRAGMA user_version"), 10);
    assert_eq!(count(&db, "PRAGMA foreign_keys"), 1);
    assert_eq!(count(&db, "PRAGMA recursive_triggers"), 1);
    assert_eq!(count(&db, "PRAGMA synchronous"), 2);
    assert_eq!(
        count(
            &db,
            "SELECT count(*) FROM session WHERE status='active' AND session_id='second'"
        ),
        1
    );
    assert_eq!(
        count(
            &db,
            "SELECT count(*) FROM session WHERE status='history' AND session_id='s'"
        ),
        1
    );
}

#[test]
fn refuses_unknown_profiles_without_adopting_them() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("legacy.db");
    let db = Connection::open(&path).unwrap();
    db.execute_batch("CREATE TABLE legacy(id INTEGER); INSERT INTO legacy VALUES (42);")
        .unwrap();
    for v in [0, 1, 99] {
        db.pragma_update(None, "user_version", v).unwrap();
        assert!(matches!(SceneStore::open(&path), Err(Error::Schema(n)) if n==v));
        assert_eq!(count(&db, "SELECT id FROM legacy"), 42);
        assert_eq!(count(&db, "PRAGMA user_version"), v);
    }
}

#[test]
fn migrates_registered_v1_profiles_in_place() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("scene.sqlite3");
    let db = Connection::open(&path).unwrap();
    db.execute_batch(include_str!("../migrations/001_initial.sql"))
        .unwrap();
    db.pragma_update(None, "application_id", super::APPLICATION_ID)
        .unwrap();
    db.pragma_update(None, "user_version", 1).unwrap();
    db.execute(
        "INSERT INTO session(session_id,title,status,created_wall,last_active_wall,schema_version)
        VALUES('old','Legacy scene','active',1,2,1)",
        [],
    )
    .unwrap();
    drop(db);
    let store = SceneStore::open(&path).unwrap();
    assert_eq!(store.chats("legacy", 0).unwrap()[0]["id"], "old");
    assert_eq!(store.draft("old").unwrap(), ("".into(), "prompt".into()));
    assert!(store.recent_messages("old", None).unwrap().is_empty());
}

#[test]
fn migrates_a_held_beat_without_a_region() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("held.db");
    let db = Connection::open(&path).unwrap();
    db.execute_batch(include_str!("../migrations/001_initial.sql"))
        .unwrap();
    db.execute_batch(include_str!("../migrations/002_conversations.sql"))
        .unwrap();
    db.execute_batch(include_str!("../migrations/003_playback.sql"))
        .unwrap();
    db.pragma_update(None, "application_id", APPLICATION_ID)
        .unwrap();
    db.pragma_update(None, "user_version", 3).unwrap();
    let mut old = SceneStore { db };
    old.create_session("s", 1).unwrap();
    let mut beat = request();
    beat.agent_beat.batch_id = "beat-1".into();
    old.commit_agent(&beat, &Guard(Some(candidate()))).unwrap();
    old.db
        .execute(
            "INSERT INTO playback_cursor VALUES ('s','t',1,'original')",
            [],
        )
        .unwrap();
    drop(old);

    let store = SceneStore::open(path).unwrap();
    let playback = store.playback("s").unwrap();
    assert_eq!(playback["held"], 1);
    assert_eq!(playback["focus"], "original");
    assert!(playback["selection"].is_null());
    assert_eq!(playback["beats"][0]["revision"], 2);
}

#[test]
fn csv_versions_share_the_scene_commit_and_resolve_within_their_original_chat() {
    let (dir, mut store) = profile();
    let locator = format!("attachment:{}", "a".repeat(32));
    let bytes = b"Region,Total\nA,12".to_vec();
    let first = CsvSnapshot::from_bytes(&locator, "regions.csv", bytes.clone()).unwrap();
    assert_eq!(
        first.reference().snapshot_id,
        "234d4ba06e7c3f802e8b07fb1abdd5e322b9e55b79b229defaaef77d0c4fdb4a"
    );
    let mut batch = request();
    batch.correlation = "local-workflow-import01".into();
    batch.ops = vec![json!({"type":"attach","dataRef":first.reference()})];
    let mut first_plan = candidate();
    first_plan.author = Author::System;
    first_plan.events[0].payload = batch.ops[0].clone();
    first_plan.events[0]
        .snapshots
        .insert(first.reference().snapshot_id.clone());
    first_plan.events[1].snapshots.insert("missing".into());
    assert!(store
        .commit_csv(&batch, &Guard(Some(first_plan)), &first)
        .is_err());
    assert_eq!(count(&store.db, "SELECT COUNT(*) FROM data_snapshot"), 0);
    let mut plan = candidate();
    plan.author = Author::System;
    plan.events[0].payload = batch.ops[0].clone();
    plan.events[0]
        .snapshots
        .insert(first.reference().snapshot_id.clone());
    let saved = store
        .commit_csv(&batch, &Guard(Some(plan)), &first)
        .unwrap();
    assert_eq!(
        store.commit_csv(&batch, &Guard(None), &first).unwrap(),
        saved
    );
    assert!(store
        .resolve_csv("s", 0, first.reference())
        .unwrap()
        .is_none());
    let second =
        CsvSnapshot::from_bytes(&locator, "regions.csv", b"Region,Total\nA,25".to_vec()).unwrap();
    batch.base_rev = 2;
    batch.agent_beat.turn_id = "refresh".into();
    batch.correlation = "local-csv-refresh02".into();
    batch.ops = vec![json!({"type":"attach","dataRef":second.reference()})];
    let mut refresh = candidate();
    refresh.author = Author::System;
    refresh.events[0].payload = batch.ops[0].clone();
    for event in &mut refresh.events {
        event.id.push_str("-refresh");
    }
    refresh.events[0]
        .snapshots
        .insert(second.reference().snapshot_id.clone());
    store
        .commit_csv(&batch, &Guard(Some(refresh)), &second)
        .unwrap();
    drop(store);
    let mut store = SceneStore::open(dir.path().join("scene.db")).unwrap();
    let prior = store
        .resolve_csv("s", 2, first.reference())
        .unwrap()
        .unwrap();
    assert_eq!(prior.name, "regions.csv");
    assert_eq!(prior.origin, crate::CsvOrigin::Workflow);
    assert_eq!(
        store
            .resolve_csv("s", 4, second.reference())
            .unwrap()
            .unwrap()
            .origin,
        crate::CsvOrigin::Attachment
    );
    assert_eq!(prior.imported_wall, 4);
    assert_eq!(prior.bytes, bytes);
    assert!(store
        .resolve_csv("s", 2, second.reference())
        .unwrap()
        .is_none());
    assert_eq!(
        store
            .resolve_csv("s", 4, second.reference())
            .unwrap()
            .unwrap()
            .bytes,
        b"Region,Total\nA,25"
    );
    store.create_session("other", 10).unwrap();
    assert!(store
        .resolve_csv("other", 0, first.reference())
        .unwrap()
        .is_none());
    batch.session_id = "other".into();
    batch.base_rev = 0;
    let mut foreign = candidate();
    foreign.events[0]
        .snapshots
        .insert(second.reference().snapshot_id.clone());
    assert!(matches!(
        store.commit_agent(&batch, &Guard(Some(foreign))),
        Err(Error::NotAdmitted)
    ));
}

#[test]
fn restart_after_commit_before_reply() {
    const CHILD: &str = "DYUI_TEST_CRASH_PROFILE";
    if let Some(path) = std::env::var_os(CHILD) {
        let mut store = SceneStore::open(path).unwrap();
        store
            .commit_agent(&request(), &Guard(Some(candidate())))
            .unwrap();
        std::process::exit(73);
    }
    let (dir, store) = profile();
    drop(store);
    let path = dir.path().join("scene.db");
    let status = std::process::Command::new(std::env::current_exe().unwrap())
        .args(["--exact", "tests::restart_after_commit_before_reply"])
        .env(CHILD, &path)
        .status()
        .unwrap();
    assert_eq!(status.code(), Some(73));
    let mut store = SceneStore::open(path).unwrap();
    let original: Vec<u8> = store
        .db
        .query_row("SELECT receipt_json FROM batch_receipt", [], |r| r.get(0))
        .unwrap();
    let mut batch = request();
    let replay = store.commit_agent(&batch, &Guard(None)).unwrap();
    assert_eq!(original, replay);
    let receipt: Value = serde_json::from_slice(&replay).unwrap();
    assert_eq!(receipt["eventRange"], json!({"first":1,"last":2}));
    assert_eq!(receipt["events"], json!(["e1", "e2"]));
    assert_eq!(receipt["refMap"]["chart"], "node");
    assert_eq!(receipt["durableRev"], 2);
    assert_eq!(receipt["beatNo"], 1);
    assert_eq!(receipt["presentation"], "pending");
    batch.ops[0]["z"] = json!(2);
    assert!(matches!(
        store.commit_agent(&batch, &Guard(None)),
        Err(Error::KeyConflict)
    ));
    assert_eq!(count(&store.db, "SELECT count(*) FROM event"), 2);
    assert_eq!(
        count(&store.db, "SELECT count(*) FROM pragma_foreign_key_check"),
        0
    );
    assert_eq!(
        count(
            &store.db,
            "SELECT count(*) FROM pragma_integrity_check WHERE integrity_check='ok'"
        ),
        1
    );
}

#[test]
fn failed_second_event_rolls_back_every_write() {
    let (_dir, mut store) = profile();
    store
        .db
        .execute_batch(
            "INSERT INTO component_version VALUES ('comp','c',1,'test',X'00','registered',1);
        INSERT INTO theme_version VALUES ('theme','t',1,X'00','registered',1);",
        )
        .unwrap();
    let mut plan = candidate();
    for e in &mut plan.events {
        e.components.insert("comp".into());
        e.themes.insert("theme".into());
    }
    plan.events[1].snapshots.insert("missing".into());
    let guard = Guard(Some(plan));
    assert!(matches!(
        store.commit_agent(&request(), &guard),
        Err(Error::Sql(_))
    ));
    for sql in [
        "SELECT head_seq FROM session",
        "SELECT count(*) FROM event",
        "SELECT count(*) FROM batch_receipt",
        "SELECT count(*) FROM component_ref",
        "SELECT count(*) FROM theme_ref",
    ] {
        assert_eq!(count(&store.db, sql), 0);
    }
    store
        .db
        .execute_batch("INSERT INTO data_snapshot VALUES ('missing','h','l','json',X'00',1)")
        .unwrap();
    store.commit_agent(&request(), &guard).unwrap();
    assert_eq!(count(&store.db, "SELECT first_seq FROM component_ref"), 1);
    assert_eq!(count(&store.db, "SELECT count(*) FROM theme_ref"), 2);
    assert_eq!(count(&store.db, "SELECT at_seq FROM data_ref"), 2);
    assert!(store.db.execute("DELETE FROM batch_receipt", []).is_err());
    assert!(store.db.execute("UPDATE event SET seq=seq", []).is_err());
    assert!(store
        .db
        .execute("UPDATE session SET head_seq=0", [])
        .is_err());
}

#[test]
fn enforces_admission_head_and_contiguous_turn_ordinals() {
    let (_dir, mut store) = profile();
    let mut b = request();
    assert!(matches!(
        store.commit_agent(&b, &Guard(None)),
        Err(Error::NotAdmitted)
    ));
    let guard = Guard(Some(candidate()));
    b.agent_beat.beat_no = 2;
    assert!(matches!(
        store.commit_agent(&b, &guard),
        Err(Error::Ordinal(1))
    ));
    b.agent_beat.beat_no = 1;
    store.commit_agent(&b, &guard).unwrap();
    b.agent_beat.batch_id = "next".into();
    assert!(matches!(
        store.commit_agent(&b, &guard),
        Err(Error::Ordinal(2))
    ));
    b.agent_beat.beat_no = 2;
    assert!(matches!(
        store.commit_agent(&b, &guard),
        Err(Error::Stale(2))
    ));
    b.base_rev = 2;
    let mut plan = candidate();
    plan.txn = "other".into();
    plan.presentation = Presentation::Background;
    for e in &mut plan.events {
        e.id.push('b');
    }
    let bytes = store.commit_agent(&b, &Guard(Some(plan))).unwrap();
    let r: Value = serde_json::from_slice(&bytes).unwrap();
    assert_eq!(r["presentation"], "background");
    assert_eq!(r["beatNo"], 2);
    assert_eq!(r["rev"], 4);
    assert_eq!(
        count(
            &store.db,
            "SELECT count(*) FROM event a JOIN event b ON b.seq=a.seq+1 AND a.hash=b.prev_hash"
        ),
        3
    );
}

#[test]
fn competing_writers_reconcile_the_same_request() {
    let (dir, mut first) = profile();
    let mut second = SceneStore::open(dir.path().join("scene.db")).unwrap();
    let barrier = std::sync::Barrier::new(2);
    std::thread::scope(|s| {
        let other = s.spawn(|| {
            barrier.wait();
            second
                .commit_agent(&request(), &Guard(Some(candidate())))
                .unwrap()
        });
        barrier.wait();
        assert_eq!(
            first
                .commit_agent(&request(), &Guard(Some(candidate())))
                .unwrap(),
            other.join().unwrap()
        );
    });
    assert_eq!(count(&first.db, "SELECT count(*) FROM batch_receipt"), 1);
    assert_eq!(count(&first.db, "SELECT count(*) FROM event"), 2);
}

#[test]
fn matches_node_sha256_for_request_ops_and_event() {
    // Generated independently with node:crypto over UTF-8 JSON.stringify
    // of key-sorted fixtures. The request contains Unicode and unordered keys.
    let (_dir, mut store) = profile();
    let bytes = store
        .commit_agent(&request(), &Guard(Some(candidate())))
        .unwrap();
    let receipt: Value = serde_json::from_slice(&bytes).unwrap();
    let (request_hash, event_hash): (String, String) = store
        .db
        .query_row(
            "SELECT request_hash,hash FROM batch_receipt JOIN event USING(session_id) WHERE seq=1",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .unwrap();
    assert_eq!(
        request_hash,
        "d9c46dfaea99124f8e53bd3b03850092b169c50360004b15287c9d9ffed88bf8"
    );
    assert_eq!(
        receipt["committedOpHash"],
        "369b1316780004a798779a900090a11ae9ec58d72d3e6b95cf0acef6144583ee"
    );
    assert_eq!(
        event_hash,
        "caee6e1143418b94a4319f89ceffe69c846e9618fd23aad6975a78e98e863cd7"
    );
}

#[test]
fn rejects_empty_or_unsafe_input() {
    let (_dir, mut store) = profile();
    let guard = Guard(Some(candidate()));
    let mut b = request();
    b.ops.clear();
    assert!(matches!(
        store.commit_agent(&b, &guard),
        Err(Error::InvalidBeat)
    ));
    b.ops.push(json!({"n":9007199254740992_i64}));
    assert!(matches!(
        store.commit_agent(&b, &guard),
        Err(Error::NumberRange)
    ));
    assert_eq!(count(&store.db, "SELECT head_seq FROM session"), 0);
}
