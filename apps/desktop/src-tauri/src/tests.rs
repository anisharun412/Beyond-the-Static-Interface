use crate::host::{Error, SceneContent, SceneHost};
use dyui_scene_store::{AgentBeat, SubmitBatch};
use serde_json::json;
use std::path::PathBuf;

fn resources() -> PathBuf {
    // build.rs generates the Tauri bundle inputs here. Cargo's test binary
    // may run from either deps/ or a nested build output directory.
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("gen/controller")
}

#[cfg(windows)]
#[test]
fn composition_validates_replays_and_grounds_by_view() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"mix","content":{"type":"spawn_composition","title":"Mix",
         "views":["Dry","Wet"],"parts":[{"id":"fx","kind":"meter","text":"Effect","level":[0,180]}]}}
    ]});
    assert!(host.stream_beat(&q, &beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"], 0);
    beat["ops"][0]["content"]["parts"][0]["level"] = json!([0,85]);
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    let id = &receipt["refMap"]["mix"];
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let plan = host.restore_plan(&view, 1, id.as_str(), None).unwrap();
    for (phase, frame) in [("started",1), ("settled",2)] {
        assert!(host.acknowledge(&json!({"stamp":plan["stamp"],"revision":1,"phase":phase,"frameId":frame})));
    }
    let hit = json!({"nodeId":id,"stamp":plan["stamp"],"frameId":2,"revision":1,
        "modality":"keyboard","regionId":"view-1-fx"});
    let reference = host.ground(&hit).unwrap();
    assert_eq!(reference["excerpt"], "Effect · 85%");
    let next = host.begin_question(&view, Some(&reference), true).unwrap();
    assert_eq!(next.handoff["nodes"][0]["composition"]["views"][1], "Wet");
}

#[cfg(windows)]
#[test]
#[ignore = "Makes a live request using the configured DeepSeek account after cargo build"]
fn live_deepseek_composition() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let q = host.begin_question(&display(), None, true).unwrap();
    let provider = q.provider.as_ref().expect("No configured provider");
    assert!(provider.model.to_ascii_lowercase().contains("deepseek"));
    host.start_scene_stream(&q).unwrap();
    q.run(
        "Design an interactive tide explorer UI. Let me switch between low and high tide, with an original animated coastal illustration and changing sample readings.".into(),
        None,
        |phase| eprintln!("{phase}"),
        |beat, _| match host.stream_beat(&q, &beat) {
            Ok(Some(receipt)) => {
                eprintln!("Committed revision {}", receipt["revision"]);
                Ok(receipt)
            }
            Err(Error::Rejected(message)) => {
                eprintln!("Proposal rejected");
                Ok(json!({"error":message}))
            }
            _ => Err(Error::Protocol),
        },
    ).unwrap();
    let scene = host.projection().unwrap();
    assert!(scene["nodes"].as_array().unwrap().iter().any(|n| {
        let props = &n["props"];
        n["component"]["componentId"] == "composition" && props["views"].is_array()
            && props["parts"].as_array().unwrap().iter().any(|p| p["kind"] == "art")
    }));
}

#[test]
fn linked_drawings_commit_together_and_recover_their_part_ids() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let points: Vec<_> = (0..=12).map(|x| json!([x,0,0,1,1])).collect();
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"film","content":{"type":"spawn_studio","title":"Queue",
         "background":"#123","steps":["Insert A","Insert B"],
         "frames":[[["circle","a",24,50,8,"#fff"]],[["circle","a",120,50,8,"#fff"],["circle","b",80,50,8,"#abc"]]],
         "tracks":[{"frame":1,"members":["a","b"],"pivot":[100,50],"points":points}]}},
        {"type":"create","alias":"effect","cause":"@film","content":{"type":"spawn_studio","title":"Meter",
         "background":"#123","steps":["One item","Two items"],
         "frames":[[["text","count",90,100,"Size 1","#fff",14,"Size"]],[["text","count",90,100,"Size 2","#fff",14,"Wrong"]]]}}
    ]});
    assert!(host.stream_beat(&q, &beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"], 0);
    beat["ops"][1]["content"]["frames"][1][0][7] = json!("Size");
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    assert_eq!(receipt["revision"], 2);
    let ids = &receipt["refMap"];
    assert_ne!(ids["film"], ids["effect"]);
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let plan = host.restore_plan(&view, 2, ids["film"].as_str(), None).unwrap();
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(&json!({"stamp":plan["stamp"],"revision":2,"phase":phase,"frameId":frame})));
    }
    for (alias, region, text) in [("film", "cue-1-b", "Insert B"), ("effect", "cue-1-count", "Size 2")] {
        let reference = host.ground(&json!({"nodeId":ids[alias],"stamp":plan["stamp"],"frameId":2,
            "revision":2,"modality":"pointer","regionId":region})).unwrap();
        assert!(reference["excerpt"].as_str().unwrap().contains(text));
    }
}

#[test]
fn authored_motion_recovers_and_grounds_a_selected_mark() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let points = vec![json!([0,0,0,1,1]);13];
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"demo","content":{"type":"spawn_studio","title":"Cache",
         "background":"#123","steps":["Look up the address","Fetch a line"],
         "frames":[[["circle","line",24,50,8,"#fff"]],[["circle","line",120,50,8,"#abc"]]],
         "tracks":[{"frame":1,"id":"unknown","points":points}]}}
    ]});
    assert!(host.stream_beat(&q, &beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"], 0);
    beat["ops"][0]["content"]["tracks"][0]["id"] = json!("line");
    beat["ops"][0]["content"]["finish"] = json!("unsupported");
    assert!(host.stream_beat(&q, &beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"], 0);
    beat["ops"][0]["content"]["finish"] = json!("section");
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    let id = &receipt["refMap"]["demo"];
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let plan = host.restore_plan(&view, 1, id.as_str(), None).unwrap();
    for (phase, frame) in [("started",1), ("settled",2)] {
        assert!(host.acknowledge(&json!({"stamp":plan["stamp"],"revision":1,"phase":phase,"frameId":frame})));
    }
    let hit = json!({"nodeId":id,"stamp":plan["stamp"],"frameId":2,"revision":1,
        "modality":"pointer","regionId":"cue-1-line"});
    let mut sampled=hit.clone();
    for bad in [json!({"index":0,"progress":0.45,"entrance":1.0}),
                json!({"index":1,"progress":1.1,"entrance":1.0})] {
        sampled["studioSample"]=bad;
        assert!(host.ground(&sampled).is_none());
    }
    sampled["studioSample"]=json!({"index":1,"progress":0.45,"entrance":1.0});
    let reference = host.ground(&sampled).unwrap();
    assert_eq!(reference["studioSample"],sampled["studioSample"]);
    assert_eq!(reference["excerpt"], "Step 2 · line · Fetch a line");
    let next = host.begin_question(&view, Some(&reference), true).unwrap();
    assert_eq!(next.handoff["nodes"][0]["studio"]["tracks"][0]["id"], "line");
    assert_eq!(next.handoff["nodes"][0]["studio"]["finish"], "section");
    assert_eq!(next.handoff["scope"]["studioSample"],sampled["studioSample"]);
}

#[cfg(windows)]
mod interruption_trials {
    use super::*;
    use serde_json::Value;

    fn ask(host: &mut SceneHost, trial: &str, prompt: &str, selection: Option<&Value>) -> Value {
        let q = host.begin_question(&display(), selection, true).unwrap();
        let provider = q.provider.as_ref().expect("No saved connection");
        assert!(provider.model.to_ascii_lowercase().contains("deepseek"));
        host.start_scene_stream(&q).unwrap();
        let clock = std::time::Instant::now();
        let mut submissions = 0;
        let mut receipt = Value::Null;
        let mut metrics = Value::Null;
        let result = q.run(prompt.into(), None, |frame| {
            if let Some(report) = frame.get("metrics") {
                metrics = report.clone();
            }
        }, |beat, _| {
            submissions += 1;
            match host.stream_beat(&q, &beat) {
                Ok(Some(saved)) => {
                    receipt = saved.clone();
                    Ok(saved)
                }
                Err(Error::Rejected(message)) => Ok(json!({"error":message})),
                _ => Err(Error::Protocol),
            }
        });
        eprintln!("{trial} {:.2}s submissions={submissions} calls={:?} retries={} first_commit_ms={} rejections={}",
            clock.elapsed().as_secs_f64(), metrics["attempts"].as_array().map(Vec::len),
            metrics["retries"], metrics["firstCommitMs"], metrics["rejections"]);
        result.unwrap();
        assert!(receipt["revision"].is_number(), "No confirmed commit for {trial}");
        receipt
    }

    fn trial(name: &str) {
        let cases: Value = serde_json::from_str(include_str!("../../../../tests/p2-prompts.json")).unwrap();
        let case = &cases[name];
        let dir = tempfile::tempdir().unwrap();
        let reopen = || {
            let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
            host.viewport(true);
            host.focus(true);
            host
        };
        let mut host = reopen();
        let receipt = ask(&mut host, name, case["prompt"].as_str().unwrap(), None);
        let count = if name == "pad" { 1 } else { 2 };
        assert_eq!(receipt["revision"], count);
        let saved = host.projection().unwrap();
        drop(host);
        let mut host = reopen();
        let scene = host.projection().unwrap();
        assert_eq!(scene["nodes"], saved["nodes"]);
        let nodes = scene["nodes"].as_array().unwrap();
        assert_eq!(nodes.len(), count);
        let ids = &receipt["refMap"];
        let props = |alias: &str| nodes.iter().find(|n| n["id"] == ids[alias]).unwrap()["props"].clone();
        let a = props("lesson");
        if name == "pad" {
            let graph = &a["semantic"]["plan"];
            assert!(graph["coupling"]["material"].is_string());
            let shots = graph["shots"].as_array().unwrap();
            assert_eq!(shots.len(), 3);
            assert!(shots[1]["lengthRatio"].as_f64().unwrap() < 1.0);
            assert_eq!(shots[2]["lengthRatio"].as_f64(), Some(1.0));
            return;
        }
        let second = if name == "wiring" { "output" } else { "alternative" };
        let b = props(second);
        let plan = host.restore_plan(&display(), 2, ids["lesson"].as_str(), None).unwrap();
        for (phase, frame) in [("started", 1), ("settled", 2)] {
            assert!(host.acknowledge(&json!({"stamp":plan["stamp"],"revision":2,"phase":phase,"frameId":frame})));
        }
        if name == "wiring" {
            for (alias, item, high) in [("lesson",&a,"left"),(second,&b,"right")] {
                assert_eq!(item["semantic"]["wiring"]["highEnd"], high);
                assert_eq!(item["steps"].as_array().unwrap().len(), 4);
                assert!(host.ground(&json!({"nodeId":ids[alias],"stamp":plan["stamp"],"frameId":2,
                    "revision":2,"modality":"pointer","regionId":"cue-2-story-wiper",
                    "studioSample":{"index":2,"progress":0.32,"entrance":1.0}})).is_some());
            }
            assert_eq!(a["semantic"]["plan"]["parts"], b["semantic"]["plan"]["parts"]);
            assert_eq!(a["semantic"]["plan"]["shots"][2]["sweep"], b["semantic"]["plan"]["shots"][2]["sweep"]);
            assert!(a["steps"][3].as_str().unwrap().contains("falls"));
            assert!(b["steps"][3].as_str().unwrap().contains("rises"));
            return;
        }
        assert_eq!(a["actors"], b["actors"]);
        for (i, item) in [&a,&b].iter().enumerate() {
            let expected = case["paths"][i].as_array().unwrap();
            assert_eq!(item["structure"], "comparison");
            assert_eq!(item["cues"].as_array().unwrap().len(), expected.len()-1);
            for (j, edge) in expected.windows(2).enumerate() {
                let r = &item["cues"][j]["routes"][0];
                for (key, label) in [("from",&edge[0]),("to",&edge[1])] {
                    assert!(item["actors"].as_array().unwrap().iter().any(|p| p["id"] == r[key] && p["label"] == *label));
                }
            }
        }
        let mut selected = None;
        for (alias, item) in [("lesson",&a),(second,&b)] {
            let actor = item["cues"][1]["routes"][0]["from"].as_str().unwrap();
            selected = Some(host.ground(&json!({"nodeId":ids[alias],"stamp":plan["stamp"],"frameId":2,
                "revision":2,"modality":"pointer","regionId":format!("cue-1-{actor}"),"cueProgress":0.39})).unwrap());
        }
        if name == "ci" {
            let edit = ask(&mut host, "ci-followup",
                "Focus on the selected Build actor in this cue of the hypothetical version only. Keep the reference unchanged.",
                selected.as_ref());
            assert_eq!(edit["revision"], 3);
            drop(host);
            let restored = reopen().projection().unwrap();
            let nodes = restored["nodes"].as_array().unwrap();
            assert_eq!(nodes.len(), 2);
            let mut expected = b.clone();
            expected["cues"][1]["focus"] = b["cues"][1]["routes"][0]["from"].clone();
            for (alias, value) in [("lesson", a),(second, expected)] {
                assert!(nodes.iter().any(|n| n["id"] == ids[alias] && n["props"] == value));
            }
        }
    }

    #[test]
    #[ignore = "Saved DeepSeek, disposable synthetic CI paths and scoped edit"]
    fn live_deepseek_p2_ci() { trial("ci"); }
    #[test]
    #[ignore = "Saved DeepSeek, disposable fictional archive"]
    fn live_deepseek_p2_loom() { trial("loom"); }
    #[test]
    #[ignore = "Saved DeepSeek, disposable unfamiliar compression task"]
    fn live_deepseek_p2_pad() { trial("pad"); }
    #[test]
    #[ignore = "Saved DeepSeek, disposable paired mechanism"]
    fn live_deepseek_p2_wiring() { trial("wiring"); }
}

#[test]
#[ignore = "Uses saved DeepSeek on a disposable route diagram and a selected edit after cargo build"]
fn live_deepseek_p1_routes() {
    let dir = tempfile::tempdir().unwrap();
    let view = display();
    let mut node = serde_json::Value::Null;
    let mut prior = serde_json::Value::Null;
    for revision in 0..=2 {
        let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
        host.viewport(true);
        host.focus(true);
        let reference = if revision == 0 {
            None
        } else {
            let scene = host.projection().unwrap();
            assert_eq!(scene["rev"], revision);
            let saved = &scene["nodes"][0];
            assert_eq!(saved["id"], node);
            assert_eq!(saved["props"], prior);
            if revision == 2 {
                eprintln!("Reopened the edited route diagram at revision 2");
                break;
            }
            let plan = host.restore_plan(&view, revision, node.as_str(), None).unwrap();
            for (phase, frame) in [("started", 1), ("settled", 2)] {
                assert!(host.acknowledge(&json!({"stamp":plan["stamp"],"revision":revision,
                    "phase":phase,"frameId":frame})));
            }
            let actor = prior["cues"][0]["routes"][0]["from"].as_str().unwrap();
            let mut hit = json!({"nodeId":node,"stamp":plan["stamp"],"frameId":2,"revision":revision,
                "modality":"pointer","regionId":format!("cue-0-{actor}"),"cueProgress":1.1});
            assert!(host.ground(&hit).is_none());
            hit["cueProgress"] = json!(0.43);
            Some(host.ground(&hit).unwrap())
        };
        let q = host.begin_question(&view, reference.as_ref(), true).unwrap();
        let model = &q.provider.as_ref().expect("No saved connection").model;
        assert!(model.to_ascii_lowercase().contains("deepseek"));
        host.start_scene_stream(&q).unwrap();
        let prompt = if revision == 0 {
            "Show an editable route diagram in 2 cues. A parcel goes from the depot to the sorter, then from the sorter to the shop. Keep all three actors visible."
        } else {
            "Reverse the selected outgoing transfer in this cue only. Update the existing diagram and keep the other cue unchanged."
        };
        let clock = std::time::Instant::now();
        let mut attempts = 0;
        q.run(prompt.into(), None, |_| {}, |beat, _| {
            attempts += 1;
            match host.stream_beat(&q, &beat) {
                Ok(Some(receipt)) => Ok(receipt),
                Err(Error::Rejected(message)) => Ok(json!({"error":message})),
                _ => Err(Error::Protocol),
            }
        }).unwrap();
        eprintln!("Route turn {} in {:.2}s, host submissions {attempts}", revision+1, clock.elapsed().as_secs_f64());
        let scene = host.projection().unwrap();
        assert_eq!(scene["rev"], revision+1);
        assert_eq!(scene["nodes"].as_array().unwrap().len(), 1);
        let saved = &scene["nodes"][0];
        let props = &saved["props"];
        assert_eq!(props["structure"], "network");
        assert_eq!(props["actors"].as_array().unwrap().len(), 3);
        assert_eq!(props["cues"].as_array().unwrap().len(), 2);
        let route = &props["cues"][0]["routes"][0];
        if revision == 0 {
            node = saved["id"].clone();
            let label = |id: &serde_json::Value| {
                props["actors"].as_array().unwrap().iter().find(|a| a["id"] == *id)
                    .unwrap()["label"].as_str().unwrap().to_lowercase()
            };
            let next = &props["cues"][1]["routes"][0];
            assert!(label(&route["from"]).contains("depot"));
            assert!(label(&route["to"]).contains("sorter"));
            assert_eq!(route["to"], next["from"]);
            assert!(label(&next["to"]).contains("shop"));
        } else {
            let original = &prior["cues"][0]["routes"][0];
            assert_eq!(route["from"], original["to"]);
            assert_eq!(route["to"], original["from"]);
            assert_eq!(props["actors"], prior["actors"]);
            assert_eq!(props["cues"][1], prior["cues"][1]);
        }
        assert_eq!(saved["id"], node);
        prior = props.clone();
    }
}

#[test]
#[ignore = "Sends synthetic creation and scoped edit prompts using saved DeepSeek after cargo build"]
fn live_deepseek_semantic_scene() {
    exercise_slider("How does a slide potentiometer work? Show a cutaway and a close-up. The left end is at higher potential. Move the wiper to the left.");
}

#[test]
#[ignore = "Uses saved DeepSeek on a paraphrased slider and a scoped wiring edit after cargo build"]
fn live_deepseek_p1_slider() {
    exercise_slider("How does a potentiometer with a sliding wiper work? Show a cutaway and a close-up in 4 shots. The left terminal is positive. Move from right to left.");
}

fn exercise_slider(question: &str) {
    let dir = tempfile::tempdir().unwrap();
    let view = display();
    let mut node = serde_json::Value::Null;
    let mut prior = serde_json::Value::Null;
    for revision in 0..=2 {
        let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
        host.viewport(true);
        host.focus(true);
        let reference = if revision == 0 { None } else {
            let scene = host.projection().unwrap();
            assert_eq!(scene["rev"], revision);
            let saved = &scene["nodes"][0];
            assert_eq!(saved["id"], node);
            assert_eq!(saved["props"], prior);
            let plan = host.restore_plan(&view, revision, node.as_str(), None).unwrap();
            for (phase, frame) in [("started",1), ("settled",2)] {
                assert!(host.acknowledge(&json!({"stamp":plan["stamp"],"revision":revision,"phase":phase,"frameId":frame})));
            }
            let hit = json!({"nodeId":node,"stamp":plan["stamp"],"frameId":2,"revision":revision,
                "modality":"pointer","regionId":"cue-2-story-wiper",
                "studioSample":{"index":2,"progress":0.4,"entrance":1.0}});
            let selected = host.ground(&hit).unwrap();
            if revision == 2 {
                let w = &prior["semantic"]["wiring"];
                let start = w["start"].as_f64().unwrap();
                assert!((0.1..0.9).contains(&start));
                assert_eq!(w["highEnd"], "right");
                assert_eq!(w["start"], prior["semantic"]["plan"]["shots"][2]["sweep"]["to"]);
                eprintln!("Reopened the same node at revision 2, held fraction {start:.5}");
                break;
            }
            assert_eq!(prior["semantic"]["wiring"]["highEnd"], "left");
            assert!(prior["steps"][2].as_str().unwrap().contains("slides left"));
            Some(selected)
        };
        let q = host.begin_question(&view, reference.as_ref(), true).unwrap();
        let model = &q.provider.as_ref().expect("No saved connection").model;
        assert!(model.to_ascii_lowercase().contains("deepseek"));
        host.start_scene_stream(&q).unwrap();
        let prompt = if revision == 0 {
            question
        } else {
            "Swap the end connections on this slider. Keep the wiper exactly at the selected position. Update the existing animation."
        };
        let clock = std::time::Instant::now();
        let mut attempts = 0;
        q.run(prompt.into(),None,|_|{},|beat,_| {
            attempts+=1;
            match host.stream_beat(&q,&beat) {
                Ok(Some(receipt))=>Ok(receipt),
                Err(Error::Rejected(message))=>Ok(json!({"error":message})),
                _=>Err(Error::Protocol)
            }
        }).unwrap();
        eprintln!("Turn {} in {:.2}s, host submissions {attempts}",revision+1,clock.elapsed().as_secs_f64());
        let scene=host.projection().unwrap();
        assert_eq!(scene["rev"],revision+1);
        assert_eq!(scene["nodes"].as_array().unwrap().len(),1);
        if revision==0 {node=scene["nodes"][0]["id"].clone();}
        assert_eq!(scene["nodes"][0]["id"],node);
        prior=scene["nodes"][0]["props"].clone();
        assert_eq!(prior["semantic"]["version"],1);
    }
}

#[test]
#[ignore = "Uses saved DeepSeek connection and a synthetic engineering question after cargo build"]
fn live_deepseek_studio() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let q = host.begin_question(&display(), None, true).unwrap();
    assert!(q.provider.as_ref().unwrap().model.to_ascii_lowercase().contains("deepseek"));
    host.start_scene_stream(&q).unwrap();
    let prompt = if std::env::var_os("DYUI_TEST_ROTOR").is_some() {
        "Explain how a quadrature rotary encoder determines direction. Animate a rotating slotted disk and two offset sensors, then show how the signal order tells us which way it turned."
    } else {
        "How does a CPU cache miss work? Walk me through the journey of a cache line from main memory to the CPU."
    };
    q.run(
        prompt.into(),
        None,
        |phase| eprintln!("{phase}"),
        |beat, _| match host.stream_beat(&q, &beat) {
            Ok(Some(receipt)) => {
                eprintln!("Committed revision {}", receipt["revision"]);
                Ok(receipt)
            }
            Err(Error::Rejected(message)) => Ok(json!({"error":message})),
            _ => Err(Error::Protocol),
        },
    ).unwrap();
    let scene = host.projection().unwrap();
    let nodes = scene["nodes"].as_array().unwrap();
    for node in nodes {
        eprintln!("Saved {}", node["component"]["componentId"]);
    }
    let props = &nodes.iter().find(|n| n["component"]["componentId"]=="studio")
        .expect("Expected original animation")["props"];
    eprintln!("Motion tracks {}",props["tracks"].as_array().map_or(0, Vec::len));
    assert!(props.get("draw").is_none());
    assert!(props["frames"].as_array().unwrap().len()>=2);
    if let Some(path) = std::env::var_os("DYUI_TEST_STUDIO_OUTPUT") {
        std::fs::write(path, serde_json::to_vec_pretty(props).unwrap()).unwrap();
    }
}

#[test]
fn vision_preview_rolls_back_then_commits_only_the_reviewed_frame() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"panel","content":{"type":"spawn_component","title":"Panel",
            "parts":[{"id":"case","label":"Case","path":"M10 10 H90 V90 H10 Z","detail":"Housing"},
                     {"id":"lamp","label":"Indicator","path":"M40 40 H60 V60 H40 Z","motion":"glow","detail":"On"}]}}
    ]});
    let mut pass=crate::host::VisualPass::default();
    assert_eq!(host.reviewed_beat(&q,&beat,Some(&mut pass)).unwrap(),Some(serde_json::Value::Null));
    assert_eq!(host.projection().unwrap()["rev"],0);
    let frame=pass.frame.take().unwrap();
    assert_eq!(frame["objects"][0]["figure"]["title"],"Panel");
    assert!(frame["objects"][0]["figure"]["design"]["parts"].is_array());
    assert!(!frame.to_string().contains("viewEpoch"));
    assert_eq!(host.reviewed_beat(&q,&beat,Some(&mut pass)).unwrap().unwrap()["revision"],1);
    assert_eq!(host.projection().unwrap()["rev"],1);
}

#[test]
fn vision_preview_cannot_authorize_a_substitute() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let q = host.begin_question(&display(), None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let mut beat=json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"one","content":{"type":"spawn_prose","text":"Private text"}}]});
    let mut pass=crate::host::VisualPass::default();
    host.reviewed_beat(&q,&beat,Some(&mut pass)).unwrap();
    let frame=pass.frame.take().unwrap();
    assert_eq!(frame["objects"],json!([]));
    beat["ops"][0]["content"]["text"]=json!("Different text");
    assert!(host.reviewed_beat(&q,&beat,Some(&mut pass)).is_err());
    assert_eq!(host.projection().unwrap()["rev"],0);
}

#[test]
fn repaired_layer_order_is_hashed_once_and_replays_with_the_original_ids() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"panel","content":{"type":"spawn_component","title":"Panel",
            "parts":[{"id":"lamp","label":"Indicator","path":"M40 40 H60 V60 H40 Z","motion":"glow","detail":"On"},
                     {"id":"case","label":"Case","path":"M10 10 H90 V90 H10 Z","detail":"Housing"}]}}
    ]});
    crate::diagram_check::apply_orders(&mut beat,vec![vec![1,0]],2).unwrap();
    let saved = host.stream_beat(&q,&beat).unwrap().unwrap();
    assert_eq!(host.stream_beat(&q,&beat).unwrap().unwrap(),saved);
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let id = saved["refMap"]["panel"].as_str().unwrap();
    let plan = host.restore_plan(&view,1,Some(id),None).unwrap();
    let figure = &plan["tracks"][0]["item"]["figure"];
    assert_eq!(figure["design"]["parts"][0]["id"],"case");
    assert_eq!(figure["design"]["parts"][1]["id"],"lamp");
    assert_eq!(figure["values"][1]["detail"],"On");
    assert_eq!(figure["designHash"],dyui_scene_store::canonical_hash(&figure["design"]).unwrap());
    assert_eq!(host.projection().unwrap()["rev"],1);
}

#[test]
fn nested_parts_replay_their_causal_order_and_ground_the_child() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"source","content":{"type":"spawn_component","title":"Switch",
            "parts":[{"id":"pad","label":"Plate","path":"M20 20 H80 V80 H20 Z","detail":"Housing"},
                     {"id":"key","parent":"pad","label":"Key","path":"M40 35 H60 V65 H40 Z","motion":"press","detail":"Starts the fan"}]}},
        {"type":"create","alias":"fan","cause":"@source","content":{"type":"spawn_component","title":"Fan",
            "parts":[{"id":"hub","label":"Hub","path":"M38 38 H62 V62 H38 Z","motion":"spin","detail":"Rotates"},
                     {"id":"blade","label":"Blade","path":"M44 10 H56 V38 H44 Z","parent":"hub","motion":"pulse","detail":"Moves air"},
                     {"id":"lamp","label":"Lamp","path":"M6 8 H12 V15 H6 Z","after":"hub","motion":"glow","detail":"Signals completion"}]}}
    ]});
    beat["ops"][1]["content"]["parts"][1]["parent"] = json!("blade");
    assert!(host.stream_beat(&q,&beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"],0);
    beat["ops"][1]["content"]["parts"][1]["parent"] = json!("hub");
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    let fan = &receipt["refMap"]["fan"];
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let plan = host.restore_plan(&view,2,fan.as_str(),None).unwrap();
    let motion = &plan["mechanism"];
    assert_eq!(motion["links"][0]["from"],receipt["refMap"]["source"]);
    assert_eq!(motion["links"][0]["to"],*fan);
    let receiver = motion["objects"].as_array().unwrap().iter().find(|item|item["id"]==*fan).unwrap();
    assert_eq!(receiver["start"],motion["links"][0]["end"]);
    assert_eq!(receiver["parts"][2]["start"],receiver["parts"][0]["end"]);
    for (phase,frame) in [("started",1),("settled",2)] {
        assert!(host.acknowledge(&json!({"stamp":plan["stamp"],"revision":2,"phase":phase,"frameId":frame})));
    }
    let hit=json!({"nodeId":fan,"stamp":plan["stamp"],"frameId":2,"revision":2,
        "modality":"keyboard","regionId":"part-blade"});
    let reference=host.ground(&hit).unwrap();
    assert_eq!(reference["excerpt"],"Hub › Blade\nMoves air");
    let next=host.begin_question(&view,Some(&reference),true).unwrap();
    assert_eq!(next.handoff["scope"]["regionId"],"part-blade");
}

#[test]
fn generated_figure_reopens_and_binds_a_witnessed_part_to_a_new_instance() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view,None,true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"lens","content":{"type":"spawn_component","title":"Optics",
            "parts":[{"id":"glass","label":"Lens","path":"M40 5 Q75 50 40 95 Q5 50 40 5 Z","detail":"Bends light"},
                     {"id":"screen","label":"Screen","path":"M81 12 H88 V88 H81 Z","detail":"Receives light"}]}}
    ]});
    let valid = beat.clone();
    beat["ops"][0]["content"]["parts"][0]["path"] = json!("<script/>");
    assert!(host.stream_beat(&q,&beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"],0);
    let receipt = host.stream_beat(&q,&valid).unwrap().unwrap();
    let id = &receipt["refMap"]["lens"];
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let plan = host.restore_plan(&view,1,None,None).unwrap();
    let figure = &plan["tracks"][0]["item"]["figure"];
    assert_eq!(figure["designHash"],dyui_scene_store::canonical_hash(&figure["design"]).unwrap());
    for (phase,frame) in [("started",1),("settled",2)] {
        assert!(host.acknowledge(&json!({"stamp":plan["stamp"],"revision":1,"phase":phase,"frameId":frame})));
    }
    let hit=json!({"nodeId":id,"stamp":plan["stamp"],"frameId":2,"revision":1,
        "modality":"keyboard","regionId":"part-glass"});
    let reference = host.ground(&hit).unwrap();
    assert_eq!(reference["excerpt"],"Lens\nBends light");
    let next=host.begin_question(&view,Some(&reference),true).unwrap();
    assert_eq!(next.handoff["scope"]["regionId"],"part-glass");
    assert_eq!(next.handoff["nodes"][0]["figure"],*figure);
    host.start_scene_stream(&next).unwrap();
    let mut second=json!({"version":1,"beatNo":1,"baseRev":1,"ops":[
        {"type":"create","alias":"variant","content":{"type":"spawn_instance","title":"Variant",
            "from":id,"values":[{"id":"missing","detail":"Focuses the rays"}]}}]});
    assert!(host.stream_beat(&next,&second).is_err());
    second["ops"][0]["content"]["values"][0]["id"]=json!("glass");
    let result=host.stream_beat(&next,&second).unwrap().unwrap();
    let copy=&result["refMap"]["variant"];
    assert_ne!(id,copy);
    drop(host);
    let mut host=SceneHost::open(dir.path(), &resources()).unwrap();
    let scene=host.projection().unwrap();
    let nodes=scene["nodes"].as_array().unwrap();
    assert_eq!(nodes.len(),2);
    let instance=nodes.iter().find(|n| n["id"]==*copy).unwrap();
    assert_eq!(instance["props"]["designHash"],figure["designHash"]);
    assert_eq!(instance["props"]["values"][0]["detail"],"Focuses the rays");
    assert_eq!(instance["reference"]["regionId"],"part-glass");
    assert_eq!(nodes.iter().find(|n|n["id"]==*id).unwrap()["props"],*figure);
}

#[test]
fn generated_figures_share_an_immutable_design_but_commit_as_distinct_nodes() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let q = host.begin_question(&display(), None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"left","content":{"type":"spawn_component","title":"Open",
            "parts":[{"id":"lid","label":"Lid","path":"M10 10 H90 V20 H10 Z","detail":"Released"},
                     {"id":"bin","label":"Bin","path":"M15 25 H85 V90 H15 Z","detail":"Empty"}]}},
        {"type":"create","alias":"right","content":{"type":"spawn_instance","from":"@missing","title":"Closed",
            "values":[{"id":"lid","detail":"Sealed"}]}}
    ]});
    assert!(host.stream_beat(&q, &beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"], 0);
    beat["ops"][1]["content"]["from"] = json!("@left");
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    assert_ne!(receipt["refMap"]["left"], receipt["refMap"]["right"]);
    let projection = host.projection().unwrap();
    let nodes = projection["nodes"].as_array().unwrap();
    assert_eq!(nodes.len(), 2);
    let by_name = |name: &str| nodes.iter().find(|n| n["id"] == receipt["refMap"][name]).unwrap();
    let left = &by_name("left")["props"];
    let right = &by_name("right")["props"];
    assert_eq!(left["designHash"], right["designHash"]);
    assert_eq!(left["values"][0]["detail"], "Released");
    assert_eq!(right["values"][0]["detail"], "Sealed");
    assert_eq!(left["values"][1], right["values"][1]);
}

#[test]
fn a_short_cycle_keeps_its_cast_and_orientation() {
    let mut content = json!({"type":"spawn_performance","structure":"cycle",
        "title":"Loop","actors":[{"id":"a","label":"One"},{"id":"b","label":"Two"},{"id":"c","label":"Three"}],
        "cues":[{"visible":["a","b","c"],"caption":"Full cycle"}]});
    for invalid in [json!(["a","b"]), json!(["c","a","b"])] {
        let mut candidate = content.clone();
        candidate["cues"][0]["visible"] = invalid;
        let plan = serde_json::from_value::<SceneContent>(candidate).unwrap();
        assert!(matches!(plan.into_props(), Err(Error::Rejected(_))));
    }
    content["cues"][0]["focus"] = json!("a");
    let mut implicit = content.clone();
    implicit["cues"][0].as_object_mut().unwrap().remove("visible");
    let resolved = |v| serde_json::from_value::<SceneContent>(v).unwrap().into_props().unwrap();
    assert_eq!(resolved(content), resolved(implicit));
}

#[test]
fn comparison_cannot_hide_the_other_alternative() {
    let mut content = json!({"type":"spawn_performance","structure":"comparison",
        "title":"Together","actors":[{"id":"a","label":"One"},{"id":"b","label":"Two"}],
        "cues":[{"visible":["a"],"caption":"Only one"}]});
    assert!(matches!(
        serde_json::from_value::<SceneContent>(content.clone()).unwrap().into_props(),
        Err(Error::Rejected(_))
    ));
    content["cues"][0]["visible"] = json!(["a","b"]);
    assert!(serde_json::from_value::<SceneContent>(content).unwrap().into_props().is_ok());
}

#[test]
fn semantic_stage_cannot_control_camera_geometry_or_timing() {
    let content = json!({"type":"spawn_stage","title":"Signal",
        "actors":[{"id":"a","label":"Source"},{"id":"b","label":"Sink"}],
        "cues":[{"caption":"Send","visible":["b","a"],"routes":[{"from":"a","to":"b"}]}]});
    for key in ["seconds", "shot", "rows", "duration", "easing"] {
        let mut rejected = content.clone();
        rejected["cues"][0][key] = json!(1);
        assert!(serde_json::from_value::<SceneContent>(rejected).is_err());
    }
    for key in ["color", "layers", "shape", "x"] {
        let mut rejected = content.clone();
        rejected["actors"][0][key] = json!("red");
        assert!(serde_json::from_value::<SceneContent>(rejected).is_err());
    }
    let invalid = json!({"type":"spawn_stage","title":"Test","actors":[{"id":"a","label":"A"}],
        "cues":[{"caption":"Send","visible":["a","a"]}]});
    assert!(serde_json::from_value::<SceneContent>(invalid)
        .unwrap()
        .into_props()
        .is_err());
    let (_, mut props) = serde_json::from_value::<SceneContent>(content)
        .unwrap()
        .into_props()
        .unwrap();
    assert_eq!(props["cues"][0]["rows"], json!([["a", "b"]]));
    props["cues"][0]["seconds"] = json!(6);
    props["actors"][0]["layers"] = json!([{"circle":[1,2,3]}]);
    let handoff = crate::host::stage_context(&props).unwrap();
    assert_eq!(handoff["cues"][0]["visible"], json!(["a", "b"]));
    assert!(handoff["actors"][0].get("layers").is_none());
    assert!(handoff["cues"][0].get("seconds").is_none());
    assert_eq!(props["cues"][0]["seconds"], 6);
}

#[cfg(windows)]
#[test]
fn rejected_cycle_can_be_repaired_on_the_same_turn_after_refocus() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let q = host.begin_question(&display(), None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"water","content":{"type":"spawn_performance",
            "title":"Water cycle","structure":"cycle",
            "actors":[{"id":"sea","label":"Sea"},{"id":"air","label":"Cloud"},{"id":"land","label":"Land"}],
            "cues":[{"caption":"Evaporation","visible":["sea","air"],"routes":[{"from":"sea","to":"air"}]},
                {"caption":"Precipitation and runoff","visible":["sea","air","land"],
                 "routes":[{"from":"air","to":"land"},{"from":"land","to":"sea"}]}]}}
    ]});
    assert!(matches!(host.stream_beat(&q, &beat), Err(Error::Rejected(_))));
    beat["ops"][0]["content"]["cues"][0]["visible"] = json!(["sea", "air", "land"]);
    let clock = host.view_clock();
    host.observe_focus_change(clock.invalidate(), false);
    assert!(host.stream_beat(&q, &beat).unwrap().is_none());
    assert_eq!(host.projection().unwrap()["rev"], 0);
    host.observe_focus_change(clock.invalidate(), true);
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    assert_eq!(receipt["revision"], 1);
    let scene = host.projection().unwrap();
    assert_eq!(scene["nodes"].as_array().unwrap().len(), 1);
    assert_eq!(scene["nodes"][0]["id"], receipt["refMap"]["water"]);
}

#[cfg(windows)]
#[test]
fn execution_trace_replays_and_grounds_the_exact_iteration() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"demo","content":{"type":"spawn_trace","title":"Pair",
            "program":{"kind":"binary_search","target":6,"values":[4,2]}}}]});
    assert!(host.stream_beat(&q,&beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"],0);
    beat["ops"][0]["content"]["program"]=json!({"kind":"two_sum","target":6,"values":[3,3]});
    let receipt=host.stream_beat(&q,&beat).unwrap().unwrap();
    let id=&receipt["refMap"]["demo"];
    drop(host);
    let mut host=SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let plan=host.restore_plan(&view,1,id.as_str(),None).unwrap();
    for (phase,frame) in [("started",1),("settled",2)] {
        assert!(host.acknowledge(&json!({"stamp":plan["stamp"],"revision":1,"phase":phase,"frameId":frame})));
    }
    let hit=json!({"nodeId":id,"stamp":plan["stamp"],"frameId":2,"revision":1,
        "modality":"keyboard","regionId":"cue-3-cell1"});
    let reference=host.ground(&hit).unwrap();
    assert_eq!(reference["excerpt"],"Step 4 · a[1] = 3");
    let next=host.begin_question(&view,Some(&reference),true).unwrap();
    assert_eq!(next.handoff["scope"]["regionId"],"cue-3-cell1");
}

#[cfg(windows)]
#[test]
fn cinematic_art_and_camera_survive_commit_and_reopen() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let q = host.begin_question(&display(), None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let props = json!({"type":"spawn_cinema","title":"Pollination","background":"#123",
        "actors":[{"id":"bee","label":"Bee","layers":[{"circle":[42,51,30],"fill":"#ff0"}]},
                  {"id":"bud","label":"Flower","layers":[{"path":"M10 50 H90 L50 90 Z","fill":"#f0f"}]}],
        "cues":[{"caption":"Pollen reaches the stigma","camera":"track",
            "routes":[{"from":"bee","to":"bud","cargo":[{"circle":[50,50,34],"fill":"#fa0"}]}]}]});
    let beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"garden","content":props}]});
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    drop(host);
    let mut reopened = SceneHost::open(dir.path(), &resources()).unwrap();
    let snapshot = reopened.projection().unwrap();
    let saved = &snapshot["nodes"][0];
    assert_eq!(saved["id"], receipt["refMap"]["garden"]);
    assert_eq!(saved["component"]["componentId"], "cinema");
    assert_eq!(saved["props"]["actors"], props["actors"]);
    assert_eq!(saved["props"]["cues"], props["cues"]);
}

#[cfg(windows)]
#[test]
fn coordinated_states_are_committed_and_replayed_by_identity() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let q = host.begin_question(&display(), None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"fork","content":{"type":"spawn_performance",
            "title":"Signal","structure":"network","actors":[
              {"id":"a","label":"Switch"},{"id":"b","label":"Left","parts":["filament"]},
              {"id":"c","label":"Right","parts":["filament"]}],
            "cues":[{"caption":"Both receive power","visible":["a","b","c"],
                "routes":[{"from":"a","to":"b","group":1},{"from":"a","to":"c","group":1}],
                "states":[{"id":"c","activity":"active","value":"Lit"}]}]}}
    ]});
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    drop(host);
    let mut reopened = SceneHost::open(dir.path(), &resources()).unwrap();
    let snapshot = reopened.projection().unwrap();
    let saved = &snapshot["nodes"][0];
    assert_eq!(saved["id"], receipt["refMap"]["fork"]);
    assert_eq!(saved["component"]["componentId"], "performance");
    assert_eq!(saved["props"]["cues"][0]["states"][0]["value"], "Lit");
}

#[cfg(windows)]
#[test]
fn independent_subjects_have_separate_ids_and_replay_their_cause() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"source","content":{"type":"spawn_subject","title":"Source","detail":"Sends a pulse."}},
        {"type":"create","alias":"sink","cause":"@source","content":{"type":"spawn_subject","title":"Sink","detail":"Receives it."}}
    ]});
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    let ids = &receipt["refMap"];
    assert_ne!(ids["source"], ids["sink"]);
    drop(host);
    let mut reopened = SceneHost::open(dir.path(), &resources()).unwrap();
    let snapshot = reopened.projection().unwrap();
    let nodes = snapshot["nodes"].as_array().unwrap();
    assert_eq!(nodes.len(), 2);
    let sink = nodes.iter().find(|n| n["id"] == ids["sink"]).unwrap();
    assert_eq!(sink["causeOf"], ids["source"]);
    assert_eq!(sink["props"]["cues"][0]["caption"], "Receives it.");
}

#[test]
fn local_diagram_edits_require_the_focused_diagram_and_replay_by_identity() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let view = display();
    host.viewport(true);
    host.focus(true);
    let drawing = |title: &str| SceneContent::Diagram {
        title: title.into(),
        code: "flowchart LR\nA --> B".into(),
    };
    let first = host
        .save_local(&view, 0, drawing("Original"), None, None)
        .unwrap();
    let id = first["nodeId"].as_str().unwrap();
    let plan = host.restore_plan(&view, 1, None, None).unwrap();
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"stamp":plan["stamp"],"phase":phase,"frameId":frame,"revision":1})
        ));
    }
    assert!(host
        .save_local(&view, 1, drawing("Unknown"), None, Some("wrong-id"))
        .is_err());
    assert!(host
        .save_local(
            &view,
            1,
            SceneContent::Prose {
                text: "Other".into()
            },
            None,
            Some(id)
        )
        .is_err());
    let updated = host
        .save_local(&view, 1, drawing("Edited"), None, Some(id))
        .unwrap();
    assert_eq!(updated["nodeId"], id);
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let p = host.projection().unwrap();
    assert_eq!(p["nodes"][0]["props"]["title"], "Edited");
    assert_eq!(p["nodes"][0]["id"], id);
    assert_eq!(p["total"], 1);
    assert_eq!(p["rev"], 2);
}

#[cfg(windows)]
#[test]
fn custom_drawings_are_atomic_and_recover_their_selection() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[
        {"type":"create","alias":"start","content":{"type":"spawn_visual","title":"Drop","layers":[{"circle":[50,40,12],"fill":"#238"}]}},
        {"type":"create","alias":"wave","cause":"@start","content":{"type":"spawn_visual","title":"Wave","caption":"Spreading outward","layers":[{"path":"M5 50Q30 20 50 50T95 50","stroke":"url(unsafe)","draw":true}]}}
    ]});
    assert!(host.stream_beat(&q, &beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"], 0);
    beat["ops"][1]["content"]["layers"][0]["stroke"] = json!("#257693");
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    let id = &receipt["refMap"]["wave"];
    let revision = receipt["revision"].as_i64().unwrap();
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let plan = host.restore_plan(&view, revision, None, None).unwrap();
    assert_eq!(plan["tracks"].as_array().unwrap().len(), 2);
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"stamp":plan["stamp"],"revision":revision,"phase":phase,"frameId":frame})
        ));
    }
    let hit = json!({"nodeId":id,"stamp":plan["stamp"],"frameId":2,"revision":revision,"modality":"keyboard","regionId":"visual"});
    let reference = host.ground(&hit).unwrap();
    assert_eq!(reference["excerpt"], "Wave\nSpreading outward");
    let next = host.begin_question(&view, Some(&reference), true).unwrap();
    let selected = next.handoff["nodes"]
        .as_array()
        .unwrap()
        .iter()
        .find(|n| n["id"] == *id)
        .unwrap();
    assert_eq!(selected["visual"]["layers"][0]["stroke"], "#257693");
}

#[cfg(windows)]
#[test]
fn illustrated_story_recovers_stage_and_updates_by_identity() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let view = display();
    let q = host.begin_question(&view, None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let content = json!({"type":"spawn_story","title":"Two sources","relation":"compare","stages":[
        {"symbol":"solar","label":"Solar","detail":"Sunlight becomes current."},
        {"symbol":"turbine","label":"Wind","detail":"Wind turns the blades."}
    ]});
    let mut beat = json!({"version":1,"beatNo":1,"baseRev":0,"ops":[{"type":"create","alias":"power","content":content}]});
    beat["ops"][0]["content"]["stages"][1]["symbol"] = json!("unknown_token");
    assert!(host.stream_beat(&q, &beat).is_err());
    assert_eq!(host.projection().unwrap()["rev"], 0);
    beat["ops"][0]["content"] = content.clone();
    let receipt = host.stream_beat(&q, &beat).unwrap().unwrap();
    let id = &receipt["refMap"]["power"];
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let plan = host.restore_plan(&view, 1, None, None).unwrap();
    assert_eq!(plan["tracks"][0]["item"]["story"]["relation"], "compare");
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"stamp":plan["stamp"],"revision":1,"phase":phase,"frameId":frame})
        ));
    }
    let hit = json!({"nodeId":id,"stamp":plan["stamp"],"frameId":2,
        "revision":1,"modality":"keyboard","regionId":"step-1"});
    let reference = host.ground(&hit).unwrap();
    assert_eq!(reference["excerpt"], "Wind\nWind turns the blades.");
    let next = host.begin_question(&view, Some(&reference), true).unwrap();
    assert_eq!(
        next.handoff["nodes"][0]["story"]["stages"][1]["symbol"],
        "turbine"
    );
    host.start_scene_stream(&next).unwrap();
    let mut update = json!({"version":1,"beatNo":1,"baseRev":1,"ops":[{"type":"update","id":id,"content":content}]});
    update["ops"][0]["content"]["stages"][1]["detail"] = json!("The shaft drives a generator.");
    assert_eq!(
        host.stream_beat(&next, &update).unwrap().unwrap()["revision"],
        2
    );
    let current = host.projection().unwrap();
    assert_eq!(current["total"], 1);
    assert_eq!(current["nodes"][0]["id"], *id);
    assert_eq!(
        current["nodes"][0]["props"]["stages"][1]["detail"],
        "The shaft drives a generator."
    );
}

#[cfg(windows)]
#[test]
fn pending_display_race_only_waits_for_a_rolled_back_admission() {
    use crate::host::DisplayWait;
    use dyui_scene_store::Error as Store;
    let denied = || Err(Error::Store(Store::NotAdmitted));
    assert!(crate::pending_display_change(denied(), Some(DisplayWait::Window)).unwrap().is_none());
    assert!(crate::pending_display_change(denied(), None).is_err());
    assert!(crate::pending_display_change(denied(), Some(DisplayWait::Focus)).is_err());
    let failed = Err(Error::Store(Store::Integrity));
    assert!(crate::pending_display_change(failed, Some(DisplayWait::Window)).is_err());
    let saved = Some(json!({"revision":1}));
    assert_eq!(crate::pending_display_change(Ok(saved.clone()), Some(DisplayWait::Window)).unwrap(), saved);
    assert_ne!(crate::save_failure(Store::NotAdmitted), crate::save_failure(Store::Integrity));
}

#[cfg(windows)]
#[test]
fn foreground_question_survives_focus_changes_but_never_writes_while_blurred() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let q = host.begin_question(&display(), None, true).unwrap();
    host.start_scene_stream(&q).unwrap();
    let clock = host.view_clock();
    host.observe_focus_change(clock.invalidate(), false);
    let beat = json!({"version":1,"baseRev":0,"beatNo":1,"ops":[{"type":"create","alias":"a",
        "content":{"type":"spawn_flow","steps":["One","Two"]}}]});
    assert!(host.stream_beat(&q, &beat).unwrap().is_none());
    let reply = json!({"turn":q.handoff["turn"],"revision":0,"text":"Hello!"});
    let answer = host.complete_agent_turn(&q, &reply).unwrap();
    assert_eq!(
        answer,
        json!({"conversational":true,"revision":0,"answer":"Hello!"})
    );
    assert_eq!(host.projection().unwrap()["rev"], 0);
    host.observe_focus_change(clock.invalidate(), true);
    assert_eq!(host.stream_beat(&q, &beat).unwrap().unwrap()["revision"], 1);
    host.observe_window_change(clock.invalidate());
    assert!(host.stream_beat(&q, &beat).is_err());
    assert!(host.complete_agent_turn(&q, &reply).is_err());
}

#[test]
fn nested_explorations_isolate_views_and_recover_the_parent() {
    use crate::host::ChatAction;
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    host.save_content(
        &display(),
        0,
        SceneContent::Prose { text: "CPU".into() },
        None,
    )
    .unwrap();
    let root = host.projection().unwrap();
    let first = root["viewId"].as_str().unwrap();
    let command = |body| serde_json::from_value::<ChatAction>(body).unwrap();
    let sample = json!({"key":"timeline","index":2,"progress":0.42});
    let explore =
        json!({"type":"explore","revision":1,"focus":root["nodes"][0]["id"],"sample":sample});
    let mut forged = explore.clone();
    forged["selection"] = json!({"nodeId":root["nodes"][0]["id"],"revision":1,"excerpt":"fake"});
    assert!(host.chat_command(first, command(forged)).is_err());
    let child = host.chat_command(first, command(explore.clone())).unwrap();
    assert_eq!(child["rev"], 0);
    let old = child["viewId"].as_str().unwrap();
    let back = json!({"type":"explore","revision":0,"target":root["sessionId"]});
    let back = host.chat_command(old, command(back)).unwrap();
    assert_eq!(back["exploration"]["sample"], sample);
    assert_eq!(back["nodes"], root["nodes"]);
    let sibling = host
        .chat_command(back["viewId"].as_str().unwrap(), command(explore))
        .unwrap();
    let late = json!({"type":"checkpoint","revision":0,"sample":sample});
    assert!(host.chat_command(old, command(late)).is_err());
    let cross = json!({"type":"explore","revision":0,"target":child["sessionId"]});
    assert!(host
        .chat_command(sibling["viewId"].as_str().unwrap(), command(cross))
        .is_err());
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let open = host.projection().unwrap();
    assert_eq!(open["sessionId"], sibling["sessionId"]);
    assert_eq!(open["exploration"]["trail"][0]["id"], root["sessionId"]);
    assert_eq!(open["exploration"]["sample"], serde_json::Value::Null);
}

#[test]
fn chat_switch_invalidates_old_view_and_restores_messages_and_draft() {
    use crate::host::ChatAction;
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let blank = host.projection().unwrap();
    let repeated = host
        .chat_command(blank["viewId"].as_str().unwrap(), ChatAction::New)
        .unwrap();
    assert_eq!(blank["sessionId"], repeated["sessionId"]);
    assert_ne!(blank["viewId"], repeated["viewId"]);
    let first = host.projection().unwrap();
    let view = first["viewId"].as_str().unwrap();
    host.chat_command(
        view,
        ChatAction::Draft {
            text: "resume here".into(),
            mode: "flow".into(),
        },
    )
    .unwrap();
    host.message("turn", "user", "Where is the test?").unwrap();
    let second = host.chat_command(view, ChatAction::New).unwrap();
    assert!(host.chat_command(view, ChatAction::New).is_err());
    assert_eq!(second["draft"], "");
    let other_view = second["viewId"].as_str().unwrap();
    assert_eq!(
        host.chat_command(other_view, ChatAction::Messages { before: None })
            .unwrap(),
        json!([])
    );
    let back = host
        .chat_command(
            other_view,
            ChatAction::Archive {
                id: second["sessionId"].as_str().unwrap().into(),
            },
        )
        .unwrap();
    assert_eq!(first["sessionId"], back["sessionId"]);
    assert_ne!(first["viewId"], back["viewId"]);
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let reopened = host.projection().unwrap();
    assert_eq!(reopened["sessionId"], first["sessionId"]);
    assert_eq!(reopened["draft"], "resume here");
    assert_eq!(reopened["mode"], "flow");
    let messages = host
        .chat_command(
            reopened["viewId"].as_str().unwrap(),
            ChatAction::Messages { before: None },
        )
        .unwrap();
    assert_eq!(messages[0]["body"], "Where is the test?");
}

#[cfg(windows)]
#[test]
fn installed_controller_opens_from_a_verbatim_resource_path() {
    let resources = std::fs::canonicalize(resources()).unwrap();
    assert!(
        matches!(resources.components().next(), Some(std::path::Component::Prefix(p))
        if matches!(p.kind(), std::path::Prefix::VerbatimDisk(_)))
    );
    let profile = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(profile.path(), &resources).unwrap();
    assert_eq!(host.projection().unwrap()["rev"], 0);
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
    assert_eq!(restored["sessionId"], host.session_id());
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

fn display() -> serde_json::Value {
    json!({"w":1440,"h":900,"boxW":560,"boxH":150,"bottom":32,
        "generation":1,"epoch":"view-1","reducedMotion":false})
}

fn foreground(host: &mut SceneHost, view: &serde_json::Value) -> SubmitBatch {
    let mut batch = request(host);
    host.focus(true);
    let turn = host.open_foreground_turn(view).unwrap();
    batch.agent_beat.turn_id = turn.clone();
    batch.alias_scope = Some(turn);
    batch
}

#[test]
fn foreground_blocker_leaves_no_events_or_release() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let mut small = display();
    small["w"] = json!(600);
    small["h"] = json!(300);
    let batch = foreground(&mut host, &small);
    assert!(matches!(host.submit(&batch),Err(Error::Rejected(code)) if code == "UNSAFE_LAYOUT"));
    assert_eq!(host.projection().unwrap()["rev"], 0);
    assert!(host.release(&small, 2, 0).is_err());
    host.viewport(true);
    assert!(matches!(host.submit(&batch), Err(Error::Denied)));
    drop(host);
    let mut reopened = SceneHost::open(dir.path(), &resources()).unwrap();
    assert_eq!(reopened.projection().unwrap()["rev"], 0);
}

#[test]
fn explicit_note_turn_commits_one_valid_proposal_and_recovers_it_on_reopen() {
    let directory = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(directory.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let display = display();
    let response = |q: &crate::agent_question::Question, text: &str| {
        json!({
            "turn":q.handoff["turn"],"revision":q.handoff["revision"],"text":text
        })
    };
    let proposal = r#"{"type":"spawn_prose","text":"Local harvest"}"#;
    let read = host.begin_question(&display, None, false).unwrap();
    assert!(!host.finish_question(read.handoff["turn"].as_str().unwrap(), 99));
    assert_eq!(
        host.complete_agent_turn(&read, &response(&read, proposal))
            .unwrap(),
        proposal
    );
    assert_eq!(host.projection().unwrap()["rev"], 0);

    let cancelled = host.begin_question(&display, None, true).unwrap();
    host.finish_question(cancelled.handoff["turn"].as_str().unwrap(), 0);
    assert!(host
        .complete_agent_turn(&cancelled, &response(&cancelled, proposal))
        .is_err());

    let write = host.begin_question(&display, None, true).unwrap();
    for invalid in [
        "null",
        "An ordinary answer",
        r#"{"type":"delete","text":"X"}"#,
        r#"{"type":"spawn_prose","text":"X","component":"other"}"#,
        r#"{"type":"spawn_prose","text":" "}"#,
    ] {
        assert!(host
            .complete_agent_turn(&write, &response(&write, invalid))
            .is_err());
    }
    assert_eq!(host.projection().unwrap()["rev"], 0);
    let receipt = host
        .complete_agent_turn(&write, &response(&write, proposal))
        .unwrap();
    assert_eq!(receipt["revision"], 1);
    assert!(host
        .complete_agent_turn(&write, &response(&write, proposal))
        .is_err());
    drop(host);
    let mut reopened = SceneHost::open(directory.path(), &resources()).unwrap();
    let saved = reopened.projection().unwrap();
    assert_eq!(saved["rev"], 1);
    assert_eq!(saved["nodes"][0]["id"], receipt["nodeId"]);
    assert_eq!(saved["nodes"][0]["props"]["text"], "Local harvest");
    reopened.viewport(true);
    reopened.focus(true);
    let plan = reopened
        .restore_plan(&display, 1, receipt["nodeId"].as_str(), None)
        .unwrap();
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(
            reopened.acknowledge(&json!({"stamp":plan["stamp"], "revision":1,
            "phase":phase,"frameId":frame}))
        );
    }
    let reference = reopened
        .ground(&json!({"nodeId":receipt["nodeId"],"stamp":plan["stamp"],
        "frameId":2,"revision":1,"modality":"pointer","regionId":"paragraph-0"}))
        .unwrap();
    let follow_up = reopened
        .begin_question(&display, Some(&reference), true)
        .unwrap();
    let second = reopened
        .complete_agent_turn(&follow_up, &response(&follow_up, proposal))
        .unwrap();
    assert_eq!(second["revision"], 2);
    let projection = reopened.projection().unwrap();
    let added = projection["nodes"]
        .as_array()
        .unwrap()
        .iter()
        .find(|node| node["id"] == second["nodeId"])
        .unwrap();
    assert_eq!(added["causeOf"], receipt["nodeId"]);
}

#[cfg(windows)]
#[test]
fn cold_preparation_preserves_window_invalidation_before_the_first_question() {
    use crate::host::DisplayWait;
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    assert!(host.stage_admission_runtime().unwrap());
    let generation = host.view_clock().invalidate();
    assert_eq!(host.display_wait(), Some(DisplayWait::Window));
    assert!(!host.stage_admission_runtime().unwrap());
    assert!(host.begin_question(&display(), None, true).is_err());
    host.observe_focus_change(generation, false);
    assert_eq!(host.display_wait(), Some(DisplayWait::Focus));
    host.observe_focus_change(host.view_clock().invalidate(), true);
    assert_eq!(host.display_wait(), None);
    let q = host.begin_question(&display(), None, true).unwrap();
    assert_eq!(q.handoff["revision"], 0);
    assert!(host.finish_request(&q.cancel_token));
}

#[test]
fn successive_sdk_beats_wait_for_the_display_and_cancel_on_switch() {
    use crate::host::DisplayWait;
    use crate::host::ChatAction;
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let display = display();
    let q = host.begin_question(&display, None, true).unwrap();
    let first = json!({"version":1,"baseRev":0,"beatNo":1,"ops":[{"type":"create","alias":"pipeline",
        "content":{"type":"spawn_flow","steps":["Commit","Test"]}}]});
    let receipt = host.stream_beat(&q, &first).unwrap().unwrap();
    let id = receipt["refMap"]["pipeline"].as_str().unwrap();
    assert_eq!(receipt["revision"], 1);
    let second = json!({"version":1,"baseRev":1,"beatNo":2,"ops":[{"type":"update","id":"@pipeline",
        "content":{"type":"spawn_flow","steps":["Commit","Test failed"]}}]});
    assert!(host.stream_beat(&q, &second).unwrap().is_none());
    assert_eq!(host.display_wait(), Some(DisplayWait::Settlement));
    let plan = host.restore_plan(&display, 1, Some(id), None).unwrap();
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"stamp":plan["stamp"],"revision":1,"phase":phase,"frameId":frame})
        ));
    }
    // Even after a settled frame, changing window focus requires a new witness
    // before the next mutation. The same agent still owns the logical turn.
    let clock = host.view_clock();
    let generation = clock.invalidate();
    assert_eq!(host.display_wait(), Some(DisplayWait::Window));
    host.observe_focus_change(generation, false);
    assert_eq!(host.display_wait(), Some(DisplayWait::Focus));
    assert!(host.stream_beat(&q, &second).unwrap().is_none());
    host.observe_focus_change(clock.invalidate(), true);
    assert_eq!(host.display_wait(), Some(DisplayWait::Restore));
    assert!(host.stream_beat(&q, &second).unwrap().is_none());
    let fresh = host.restore_plan(&display, 1, Some(id), None).unwrap();
    for (phase, frame) in [("started", 3), ("settled", 4)] {
        assert!(host.acknowledge(
            &json!({"stamp":fresh["stamp"],"revision":1,"phase":phase,"frameId":frame})
        ));
    }
    let updated = host.stream_beat(&q, &second).unwrap().unwrap();
    assert_eq!(updated["revision"], 2);
    let projection = host.projection().unwrap();
    assert_eq!(projection["total"], 1);
    assert_eq!(projection["nodes"][0]["id"], id);
    assert_eq!(projection["nodes"][0]["props"]["steps"][1], "Test failed");
    assert_eq!(host.stream_beat(&q, &second).unwrap().unwrap(), updated);
    host.chat_command(projection["viewId"].as_str().unwrap(), ChatAction::New)
        .unwrap();
    assert!(host.stream_beat(&q, &second).is_err());
    assert_eq!(host.projection().unwrap()["total"], 0);
}

#[test]
fn a_moving_selection_resumes_its_turn_after_restart() {
    use crate::host::ChatAction;
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let display = display();
    let q = host.begin_question(&display, None, true).unwrap();
    let root = q.handoff["turn"].as_str().unwrap();
    host.message(root, "user", "Explain a pipeline").unwrap();
    let first = json!({"version":1,"baseRev":0,"beatNo":1,"ops":[{"type":"create","alias":"pipeline",
        "content":{"type":"spawn_flow","steps":["Commit","Test"]}}]});
    let receipt = host.stream_beat(&q, &first).unwrap().unwrap();
    let id = receipt["refMap"]["pipeline"].as_str().unwrap();
    let plan = host.restore_plan(&display, 1, Some(id), None).unwrap();
    let stamp = &plan["stamp"];
    assert!(host.acknowledge(&json!({"phase":"started","revision":1,"frameId":1,"stamp":stamp})));
    let hit = json!({"nodeId":id,"stamp":stamp,"frameId":3,"revision":1,"modality":"pointer","regionId":"step-1"});
    assert!(host.ground(&hit).is_none());
    assert!(host.acknowledge(
        &json!({"phase":"hit_frame","nodeId":id,"band":"focus","revision":1,
        "contentVersion":plan["tracks"][0]["item"]["contentVersion"],"frameId":3,"stamp":stamp})
    ));
    assert_eq!(host.ground(&hit).unwrap()["excerpt"], "Test");
    assert!(q.cancelled.load(std::sync::atomic::Ordering::Acquire));
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let state = host.projection().unwrap();
    assert_eq!(state["playback"]["held"], 1);
    assert_eq!(state["playback"]["focus"], id);
    assert_eq!(state["playback"]["selection"]["regionId"], "step-1");
    assert_eq!(state["playback"]["selection"]["excerpt"], "Test");
    let mut display = display;
    display["reducedMotion"] = json!(true);
    let plan = host.restore_plan(&display, 1, Some(id), None).unwrap();
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"phase":phase,"revision":1,"frameId":frame,"stamp":plan["stamp"]})
        ));
    }
    let next = host
        .begin_request(&display, None, true, Some(root))
        .unwrap();
    assert_ne!(next.cancel_token, q.cancel_token);
    assert!(!host.finish_request(&q.cancel_token));
    assert_eq!(next.handoff["continuation"]["nextOrdinal"], 2);
    assert_eq!(next.handoff["continuation"]["aliases"]["pipeline"], id);
    let second = json!({"version":1,"baseRev":1,"beatNo":2,"ops":[{"type":"create","alias":"detail","cause":"@pipeline",
        "content":{"type":"spawn_prose","text":"Run tests"}}]});
    assert_eq!(
        host.stream_beat(&next, &second).unwrap().unwrap()["revision"],
        2
    );
    let state = host
        .chat_command(state["viewId"].as_str().unwrap(), ChatAction::Playback)
        .unwrap();
    assert_eq!(state["beats"].as_array().unwrap().len(), 2);
}

#[test]
fn offline_notes_survive_restart_without_an_agent_or_a_duplicate_commit() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let view = display();
    host.viewport(true);
    host.focus(true);
    assert!(host
        .save_content(&view, 0, SceneContent::Prose { text: "  ".into() }, None)
        .is_err());
    assert!(host
        .save_content(
            &view,
            0,
            SceneContent::Prose {
                text: "invalid".into()
            },
            Some(&json!({}))
        )
        .is_err());
    host.stop_controller_on("committed");
    let first = host
        .save_content(
            &view,
            0,
            SceneContent::Prose {
                text: "Local α".into(),
            },
            None,
        )
        .unwrap();
    assert_eq!(first["revision"], 1);
    assert!(host
        .save_content(
            &view,
            0,
            SceneContent::Prose {
                text: "Local α".into()
            },
            None
        )
        .is_err());
    let plan = host.restore_plan(&view, 1, None, None).unwrap();
    assert!(host
        .save_content(
            &view,
            1,
            SceneContent::Prose {
                text: "Too early".into()
            },
            None
        )
        .is_err());
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"stamp":plan["stamp"],"revision":1,"phase":phase,"frameId":frame})
        ));
    }
    let second = host
        .save_content(
            &view,
            1,
            SceneContent::Prose {
                text: "Line one\n\nLine two".into(),
            },
            None,
        )
        .unwrap();
    assert_eq!(second["revision"], 2);
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let live = host.projection().unwrap();
    assert_eq!(live["saveCount"], 2);
    assert_eq!(live["nodes"][0]["props"]["text"], "Line one\n\nLine two");
    host.viewport(true);
    host.focus(true);
    let state = std::sync::Mutex::new(host);
    let past = SceneHost::history_plan(&state, &view, 2, 1).unwrap();
    assert_eq!(past["plan"]["tracks"][0]["item"]["text"], "Local α");
    assert!(state
        .lock()
        .unwrap()
        .save_content(
            &view,
            2,
            SceneContent::Prose {
                text: "Frozen".into()
            },
            None
        )
        .is_err());
    let store = dyui_scene_store::SceneStore::open(dir.path().join("scene.sqlite3")).unwrap();
    let range = store
        .next_range(state.lock().unwrap().session_id(), 1)
        .unwrap();
    assert_eq!(range["events"][0]["author"], "system");
}

#[test]
fn diagrams_survive_replay_and_ground_the_selected_step_in_a_mixed_scene() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let view = display();
    host.viewport(true);
    host.focus(true);
    for bad in [
        json!({"type":"spawn_flow","steps":["A","B"],"x":5}),
        json!({"type":"spawn_flow","steps":["A","B"],"component":"other"}),
        json!({"type":"spawn_flow","steps":["only"]}),
        json!({"type":"spawn_flow","steps":["A"," "]}),
    ] {
        if let Ok(proposal) = serde_json::from_value(bad) {
            assert!(host.save_content(&view, 0, proposal, None).is_err());
        }
    }
    assert_eq!(host.projection().unwrap()["rev"], 0);
    let flow = SceneContent::Flow {
        steps: vec!["Build".into(), "Test 🧪".into(), "Deploy".into()],
    };
    let first = host.save_content(&view, 0, flow, None).unwrap();
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let plan = host.restore_plan(&view, 1, None, None).unwrap();
    let item = &plan["tracks"][0]["item"];
    assert_eq!(item["kind"], "diagram");
    assert_eq!(item["steps"][1], "Test 🧪");
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"stamp":plan["stamp"],"revision":1,"phase":phase,"frameId":frame})
        ));
    }
    let mut hit = json!({"nodeId":first["nodeId"],"stamp":plan["stamp"],"frameId":2,
        "revision":1,"modality":"keyboard","regionId":"paragraph-1"});
    assert!(host.ground(&hit).is_none());
    hit["regionId"] = json!("step-1");
    let reference = host.ground(&hit).unwrap();
    assert_eq!(reference["excerpt"], "Test 🧪");
    let response = host.begin_question(&view, Some(&reference), true).unwrap();
    let reply = json!({"turn":response.handoff["turn"],"revision":1,
        "text":r#"{"type":"spawn_flow","steps":["Unit","Integration"]}"#});
    host.complete_agent_turn(&response, &reply).unwrap();
    let projection = host.projection().unwrap();
    assert_eq!(projection["nodes"][0]["component"]["kind"], "diagram");
    assert_eq!(projection["nodes"][0]["causeOf"], first["nodeId"]);
    drop(host);
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    host.viewport(true);
    host.focus(true);
    let restored = host.restore_plan(&view, 2, None, None).unwrap();
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"stamp":restored["stamp"],"revision":2,"phase":phase,"frameId":frame})
        ));
    }
    host.save_content(
        &view,
        2,
        SceneContent::Prose {
            text: "Release notes".into(),
        },
        None,
    )
    .unwrap();
    let state = std::sync::Mutex::new(host);
    let past = SceneHost::history_plan(&state, &view, 3, 1).unwrap();
    assert_eq!(past["plan"]["tracks"][0]["item"]["steps"][1], "Test 🧪");
}

#[test]
fn history_reads_complete_beats_without_replacing_the_live_scene() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let first = request(&mut host);
    let original = host.submit(&first).unwrap();
    assert_eq!(original["rev"], 2);
    assert_eq!(host.projection().unwrap()["saveCount"], 1);
    let mut next = request(&mut host);
    next.base_rev = 2;
    next.ops[0]["props"]["text"] = json!("Newer text");
    host.submit(&next).unwrap();
    host.focus(true);
    let view = display();
    let live = host.projection().unwrap();
    assert_eq!(live["saveCount"], 2);
    let current = host.restore_plan(&view, 4, None, None).unwrap();
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"stamp":current["stamp"],"revision":4,"phase":phase,"frameId":frame})
        ));
    }
    let state = std::sync::Mutex::new(host);
    for invalid in [0, 2, 3, usize::MAX] {
        assert!(SceneHost::history_plan(&state, &view, 4, invalid).is_err());
    }
    assert!(SceneHost::history_plan(&state, &view, 5, 1).is_err());
    let past = SceneHost::history_plan(&state, &view, 4, 1).unwrap();
    assert_eq!(past["position"], 1);
    assert_eq!(past["revision"], 2);
    assert_eq!(past["head"], 4);
    let plan = &past["plan"];
    assert_eq!(plan["stamp"]["baseRev"], 2);
    assert_eq!(plan["tracks"].as_array().unwrap().len(), 1);
    assert_eq!(plan["tracks"][0]["item"]["id"], original["refMap"]["a"]);
    assert_eq!(plan["tracks"][0]["item"]["text"], "Hello 图");
    let pid = state.lock().unwrap().frozen_process().unwrap();
    let mut resized = view.clone();
    resized["generation"] = json!(7);
    resized["w"] = json!(980);
    let adjusted = SceneHost::history_plan(&state, &resized, 4, 1).unwrap();
    assert_ne!(plan["stamp"], adjusted["plan"]["stamp"]);
    assert_eq!(adjusted["plan"]["stamp"]["displayGeneration"], 7);
    let mut host = state.into_inner().unwrap();
    assert_eq!(host.frozen_process(), Some(pid));
    assert!(!host
        .acknowledge(&json!({"stamp":plan["stamp"],"phase":"started","revision":2,"frameId":3})));
    assert!(host.open_foreground_turn(&view).is_err());
    assert_eq!(host.projection().unwrap(), live);
    let latest = host.restore_plan(&view, 4, None, None).unwrap();
    assert_eq!(host.frozen_process(), None);
    assert_eq!(latest["sourceFrame"], 0);
    assert_eq!(latest["tracks"].as_array().unwrap().len(), 2);
    assert_eq!(host.submit(&first).unwrap(), original);
    assert_eq!(host.projection().unwrap()["saveCount"], 2);
    drop(host);
    let mut reopened = SceneHost::open(dir.path(), &resources()).unwrap();
    let restored_projection = reopened.projection().unwrap();
    assert_ne!(live["viewId"], restored_projection["viewId"]);
    let mut expected = live.clone();
    expected["viewId"] = restored_projection["viewId"].clone();
    assert_eq!(restored_projection, expected);
    reopened.viewport(true);
    let state = std::sync::Mutex::new(reopened);
    let restored = SceneHost::history_plan(&state, &view, 4, 1).unwrap();
    assert_eq!(restored["revision"], 2);
}

#[test]
fn timeline_seeks_by_save_and_rejects_stale_windows_and_active_turns() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    // Three saves end at revisions 1, 3 and 5. Revision 2 is never selectable.
    for base in [0, 1, 3] {
        let mut batch = request(&mut host);
        batch.base_rev = base;
        if base == 0 {
            batch.ops.truncate(1);
        }
        host.submit(&batch).unwrap();
        host.close_turn();
    }
    let view = display();
    host.open_background_turn().unwrap();
    let state = std::sync::Mutex::new(host);
    assert!(matches!(
        SceneHost::history_plan(&state, &view, 5, 2),
        Err(Error::Denied)
    ));
    let clock = {
        let mut host = state.lock().unwrap();
        host.focus(true);
        host.view_clock()
    };
    let generation = clock.invalidate();
    assert!(matches!(
        SceneHost::history_plan(&state, &view, 5, 2),
        Err(Error::Denied)
    ));
    state.lock().unwrap().observe_window_change(generation);
    for (position, revision) in [(2, 3), (1, 1)] {
        let past = SceneHost::history_plan(&state, &view, 5, position).unwrap();
        assert_eq!(past["revision"], revision);
        assert_eq!(past["plan"]["stamp"]["baseRev"], revision);
    }
    assert_eq!(state.lock().unwrap().projection().unwrap()["rev"], 5);
}

#[test]
fn controller_loss_before_commit_revokes_the_turn_without_writing() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let batch = foreground(&mut host, &display());
    host.stop_controller_on("submit");
    assert!(matches!(host.submit(&batch), Err(Error::Disconnected)));
    assert_eq!(host.projection().unwrap()["rev"], 0);
    assert!(host.submit(&batch).is_err());
    assert!(host.open_foreground_turn(&display()).is_ok());
}

#[test]
fn lost_commit_ack_recovers_the_receipt_and_restores_a_fresh_presentation() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let view = display();
    let batch = foreground(&mut host, &view);
    host.stop_controller_on("committed");
    let receipt = host.submit(&batch).unwrap();
    assert_eq!(receipt["rev"], 2);
    assert!(host.release(&view, 2, 0).is_err());
    assert_eq!(host.submit(&batch).unwrap(), receipt);
    let snapshot = host.projection().unwrap();
    assert_eq!(snapshot["rev"], 2);
    assert_eq!(snapshot["saveCount"], 1);
    assert_eq!(snapshot["nodes"].as_array().unwrap().len(), 1);
    assert_eq!(snapshot["nodes"][0]["id"], receipt["refMap"]["a"]);
    let plan = host.restore_plan(&view, 2, None, None).unwrap();
    for (phase, frame) in [("started", 1), ("settled", 2)] {
        assert!(host.acknowledge(
            &json!({"stamp":plan["stamp"],"revision":2,"phase":phase,"frameId":frame})
        ));
    }
    let witness = json!({"stamp":plan["stamp"],"frameId":2});
    host.stop_controller_on("restorePlan");
    let restored = host.restore_plan(&view, 2, None, Some(&witness)).unwrap();
    assert_ne!(restored["stamp"], plan["stamp"]);
    assert_eq!(restored["sourceFrame"], 0);
    assert!(host.open_foreground_turn(&view).is_err());
    for (phase, frame) in [("started", 3), ("settled", 4)] {
        assert!(host.acknowledge(
            &json!({"stamp":restored["stamp"],"revision":2,"phase":phase,"frameId":frame})
        ));
    }
    host.stop_controller_on("projection");
    // Admission began against the previous frame, so a read retry may not grant it.
    assert!(host.open_foreground_turn(&view).is_err());
    assert_eq!(host.projection().unwrap(), snapshot);
}

#[test]
fn foreground_receipt_precedes_release_and_acks_are_ordered() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let view = display();
    let mut batch = foreground(&mut host, &view);
    let (tx, rx) = std::sync::mpsc::channel();
    host.subscribe(tauri::ipc::Channel::new(move |body| {
        if let tauri::ipc::InvokeResponseBody::Json(data) = body {
            tx.send(serde_json::from_str::<serde_json::Value>(&data).unwrap())
                .unwrap();
        }
        Ok(())
    }));
    assert!(host.release(&view, 2, 0).is_err());
    // The resize callback has signalled a change but is waiting on the broker mutex.
    let changed = host.view_clock().invalidate();
    assert!(host.open_foreground_turn(&view).is_err());
    assert!(matches!(
        host.submit(&batch),
        Err(Error::Store(dyui_scene_store::Error::NotAdmitted))
    ));
    assert_eq!(host.projection().unwrap()["rev"], 0);
    host.observe_window_change(changed);
    host.viewport(true);
    let fresh = host.open_foreground_turn(&view).unwrap();
    batch.agent_beat.turn_id = fresh.clone();
    batch.alias_scope = Some(fresh);
    batch.agent_beat.beat_no = 2;
    assert!(matches!(
        host.submit(&batch),
        Err(Error::Store(dyui_scene_store::Error::Ordinal(1)))
    ));
    assert!(host.release(&view, 2, 0).is_err());
    batch.agent_beat.beat_no = 1;
    assert!(rx.try_recv().is_err());
    let receipt = host.submit(&batch).unwrap();
    assert_eq!(receipt["presentation"], "pending");
    assert_eq!(host.submit(&batch).unwrap(), receipt);
    let plan = host.release(&view, 2, 0).unwrap();
    assert_eq!(rx.try_recv().unwrap(), json!({"plan":plan,"revision":2}));
    assert!(rx.try_recv().is_err());
    assert_eq!(plan["stamp"]["candidateId"], receipt["candidateId"]);
    assert_eq!(plan["tracks"][0]["item"]["id"], receipt["refMap"]["a"]);
    assert!(host.release(&view, 2, 1).is_err());
    assert!(host.open_foreground_turn(&view).is_err());
    let mut ack = json!({"phase":"settled","stamp":plan["stamp"],"revision":2,"frameId":3});
    assert!(!host.acknowledge(&ack));
    ack["phase"] = json!("started");
    assert!(host.acknowledge(&ack));
    assert!(!host.acknowledge(&ack));
    ack["phase"] = json!("settled");
    assert!(!host.acknowledge(&ack));
    let pacing = dyui_scene_store::SceneStore::open(dir.path().join("scene.sqlite3")).unwrap();
    assert!(pacing.exposure_snapshot(0).unwrap().is_empty());
    ack["frameId"] = json!(4);
    assert!(host.acknowledge(&ack));
    assert!(!host.acknowledge(&ack));
    assert_eq!(
        pacing.exposure_snapshot(0).unwrap()[plan["pattern"].as_str().unwrap()],
        1000
    );
    let turn = host.open_foreground_turn(&view).unwrap();
    let mut next = SubmitBatch {
        session_id: host.session_id().into(),
        correlation: "next".into(),
        agent_beat: AgentBeat {
            version: 1,
            turn_id: turn.clone(),
            batch_id: "second".into(),
            beat_no: 1,
        },
        alias_scope: Some(turn),
        base_rev: 2,
        ops: vec![
            json!({"type":"spawn","ref":"b","component":host.component(),
            "props":{"text":"More prose"},"cause":receipt["refMap"]["a"]}),
        ],
    };
    assert_eq!(host.submit(&next).unwrap()["rev"], 3);
    assert!(!host.acknowledge(&ack));
    let second = host.release(&view, 3, 4).unwrap();
    assert_eq!(second["tracks"].as_array().unwrap().len(), 2);
    host.interrupt(&second["stamp"]);
    assert!(host.release(&view, 3, 4).is_err());
    drop(host);
    let mut reopened = SceneHost::open(dir.path(), &resources()).unwrap();
    reopened.viewport(true);
    let restored = reopened.restore_plan(&view, 3, None, None).unwrap();
    assert_eq!(restored["mode"], "restore");
    assert_eq!(restored["sourceFrame"], 0);
    assert_ne!(
        restored["stamp"]["candidateId"],
        second["stamp"]["candidateId"]
    );
    assert_eq!(reopened.submit(&batch).unwrap(), receipt);
    next.ops.clear();
    assert!(reopened.submit(&next).is_err());
}

#[test]
fn interaction_uses_only_the_witnessed_prose_range() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let view = display();
    let mut batch = foreground(&mut host, &view);
    let selected_paragraph = format!("A😀Z{}", "x".repeat(4094));
    batch.ops[0]["props"]["text"] = json!(format!("Heading\n\n{selected_paragraph}"));
    let receipt = host.submit(&batch).unwrap();
    let plan = host.release(&view, 2, 0).unwrap();
    let ack = |phase: &str, frame| json!({"stamp":plan["stamp"],"revision":2,"phase":phase,"frameId":frame});
    let mut hit = json!({"nodeId":receipt["refMap"]["a"],"stamp":plan["stamp"],"revision":2,"frameId":2,
        "modality":"text","regionId":"paragraph-1","selection":{"start":1,"end":3},"excerpt":"forged"});
    assert!(host.ground(&hit).is_none());
    assert!(host.acknowledge(&ack("started", 1)));
    assert!(host.acknowledge(&ack("settled", 2)));
    let ctx = host.ground(&hit).unwrap();
    assert_eq!(ctx["excerpt"], "😀");
    assert_eq!(
        ctx["contentVersion"],
        plan["tracks"][0]["item"]["contentVersion"]
    );
    assert_eq!(ctx["scope"], "committed");
    let question = host.begin_question(&view, Some(&ctx), false).unwrap();
    assert_eq!(question.handoff["scope"]["excerpt"], "😀");
    assert_eq!(
        question.evidence,
        Some(json!({"text":"😀","truncated":false}))
    );
    assert_eq!(question.handoff["revision"], 2);
    assert!(host.finish_question(question.handoff["turn"].as_str().unwrap(), 2));
    assert!(question
        .cancelled
        .load(std::sync::atomic::Ordering::Acquire));
    let mut stale = ctx.clone();
    stale["frameId"] = json!(0);
    assert!(host.begin_question(&view, Some(&stale), false).is_err());
    let follow_up = host.begin_question(&view, Some(&ctx), false).unwrap();
    assert_eq!(follow_up.handoff["scope"], question.handoff["scope"]);
    assert_eq!(host.projection().unwrap()["rev"], 2);
    for (field, invalid) in [
        ("regionId", json!("paragraph-9")),
        ("revision", json!(1)),
        ("nodeId", json!("other")),
        ("stamp", json!({})),
        ("frameId", json!(1)),
        ("selection", json!({"start":2,"end":3})),
    ] {
        let mut stale = hit.clone();
        stale[field] = invalid;
        assert!(host.ground(&stale).is_none());
    }
    hit["modality"] = json!("keyboard");
    hit.as_object_mut().unwrap().remove("selection");
    let paragraph = host.ground(&hit).unwrap();
    assert_eq!(
        paragraph["excerpt"],
        selected_paragraph.chars().take(160).collect::<String>()
    );
    let referenced = host.begin_question(&view, Some(&paragraph), false).unwrap();
    assert_eq!(
        referenced.evidence,
        Some(
            json!({"text":selected_paragraph.chars().take(4096).collect::<String>(),"truncated":true})
        )
    );
    let plain = host.begin_question(&view, None, false).unwrap();
    assert!(plain.evidence.is_none());
    assert!(plain.handoff["scope"].is_null());
    host.interrupt(&plan["stamp"]);
    assert!(host.ground(&hit).is_none());
}

#[test]
fn saved_focus_and_resize_issue_fresh_groundable_plans() {
    let dir = tempfile::tempdir().unwrap();
    let mut host = SceneHost::open(dir.path(), &resources()).unwrap();
    let mut view = display();
    let mut batch = foreground(&mut host, &view);
    batch.ops.push(
        json!({"type":"spawn","ref":"b","component":host.component(),"props":{"text":"Second"}}),
    );
    let receipt = host.submit(&batch).unwrap();
    let first = host.release(&view, 3, 0).unwrap();
    let a = receipt["refMap"]["a"].as_str().unwrap();
    let acknowledge = |host: &mut SceneHost, plan: &serde_json::Value, frame: u64| {
        for (phase, id) in [("started", frame - 1), ("settled", frame)] {
            assert!(host.acknowledge(
                &json!({"stamp":plan["stamp"],"revision":3,"frameId":id,"phase":phase})
            ));
        }
    };
    acknowledge(&mut host, &first, 2);
    let witness = json!({"stamp":first["stamp"],"frameId":2});
    host.interrupt(&first["stamp"]);
    let next = host
        .restore_plan(&view, 3, Some(a), Some(&witness))
        .unwrap();
    assert_eq!(next["sourceFrame"], 2);
    let track = next["tracks"]
        .as_array()
        .unwrap()
        .iter()
        .find(|t| t["item"]["id"] == a)
        .unwrap();
    assert_eq!(track["verb"], "advance");
    acknowledge(&mut host, &next, 4);
    let hit =
        json!({"stamp":next["stamp"],"revision":3,"frameId":4,"nodeId":a,"modality":"keyboard"});
    assert_eq!(host.ground(&hit).unwrap()["scope"], "committed");
    let witness = json!({"stamp":next["stamp"],"frameId":4});
    host.viewport(true);
    view["generation"] = json!(2);
    view["w"] = json!(390);
    view["h"] = json!(560);
    view["boxW"] = json!(360);
    let compact = host
        .restore_plan(&view, 3, Some(a), Some(&witness))
        .unwrap();
    assert_eq!(compact["sourceFrame"], 4);
    assert!(host.ground(&hit).is_none());
    acknowledge(&mut host, &compact, 6);
    let departed = compact["tracks"]
        .as_array()
        .unwrap()
        .iter()
        .find(|t| t["verb"] == "contract")
        .unwrap();
    let invisible = json!({"stamp":compact["stamp"],"revision":3,"frameId":6,"nodeId":departed["item"]["id"],"modality":"keyboard"});
    assert!(host.ground(&invisible).is_none());
    assert!(host.restore_plan(&view, 3, Some("missing"), None).is_err());
    assert_eq!(host.projection().unwrap()["rev"], 3);
}
