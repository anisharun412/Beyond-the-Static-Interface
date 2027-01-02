//! Off-screen visual review of the current proposal only. No session IDs,
//! earlier scene objects or interaction history may enter the review payload.
use serde_json::{json, Value};

pub fn projection(plan: &Value, events: &Value, display: &Value) -> Value {
    let tracks = plan["tracks"].as_array().into_iter().flatten();
    let mut objects = Vec::new();
    for (index, event) in events.as_array().into_iter().flatten().enumerate() {
        let payload = &event["payload"];
        if !matches!(payload["type"].as_str(), Some("spawn" | "update")) {
            continue;
        }
        let Some(track) = tracks
            .clone()
            .find(|t| t["verb"] != "contract" && t["item"]["id"] == payload["id"])
        else {
            continue;
        };
        let item = &track["item"];
        if !item["figure"].is_object() && !item["stage"].is_object() {
            continue;
        }
        let motion = plan["mechanism"]["objects"]
            .as_array()
            .and_then(|list| list.iter().find(|o| o["id"] == item["id"]));
        let cause = events
            .as_array()
            .and_then(|list| {
                list.iter().position(|e| {
                    e["payload"]["id"].is_string() && e["payload"]["id"] == item["causeOf"]
                })
            })
            .map(|n| n + 1);
        let route = plan["mechanism"]["links"]
            .as_array()
            .and_then(|list| list.iter().find(|l| l["to"] == item["id"]));
        objects.push(json!({"op":index+1,"rect":item["rect"],"band":item["band"],
            "figure":item["figure"],"stage":item["stage"],"cause":cause,
            "viewBox":motion.map(|o|&o["viewBox"]),"route":route.map(|r|&r["route"])}));
    }
    json!({"width":display["w"],"height":display["h"],"objects":objects})
}

// Only a fixed diagnostic for an actual operation and cue can reach the agent.
fn pixel_issue(objects: &[Value], result: &str) -> Option<String> {
    let mut parts = result.split(':');
    if parts.next()? != "pixels" { return None; }
    let issue = match parts.next()? {
        "covered" => "The rendered artwork is nearly invisible. Increase contrast against the background and keep the subject in frame.",
        "subject" => "The named focus is hidden or indistinguishable. Expose its working edge, move the covering layer behind it or cut a window. Contrast it with its immediate neighbor. Preserve the other views.",
        "frozen" => "The material changes color but the rendered change is hidden. Expose the active surface in front of opaque layers.",
        "vanes" => "The rotating blades blend into the housing or are too thin during playback. Use one broad closed filled blade with strong contrast against the well. Leave the remaining parts intact.",
        "wheel" => "A wheel's rotation marker is lost against its face. Leave a contrasting exposed rim around the inlays on both wheels.",
        _ => return None,
    };
    let op = parts.next()?.parse::<u64>().ok()?;
    let cue = parts.next()?.parse::<usize>().ok()?;
    let object = objects.iter().find(|obj| obj["op"] == op)?;
    if parts.next().is_some() || cue == 0 || cue > object["stage"]["studio"]["frames"].as_array()?.len() {
        return None;
    }
    Some(format!("Visual review of operation {op}, cue {cue}. {issue} Keep the verified computation and unrelated IDs. Correct the beat at the same revision."))
}

#[test]
fn pixel_review_binds_the_cue_and_never_echoes_input() {
    let objects = [json!({"op":2,"stage":{"studio":{"frames":[[],[]]}}})];
    assert!(pixel_issue(&objects,"pixels:frozen:2:2").unwrap().contains("surface"));
    assert!(pixel_issue(&objects,"pixels:vanes:2:1").unwrap().contains("blades"));
    assert!(pixel_issue(&objects,"pixels:vanes:2:3").is_none());
    assert!(pixel_issue(&objects,"pixels:wheel:2:1").unwrap().contains("rim"));
    assert!(pixel_issue(&objects,"pixels:subject:2:2").unwrap().contains("focus"));
    assert!(pixel_issue(&objects,"pixels:subject:2:3").is_none());
    for status in ["pixels:covered:1:1","pixels:covered:2:3","pixels:covered:2:0",
                   "pixels:covered:2:1:more","pixels:pass:2","pixels:other:2:1"] {
        assert!(pixel_issue(&objects,status).is_none());
    }
}

#[cfg(windows)]
pub mod live {
    use super::*;
    use crate::host::{Error, Result};
    use std::sync::{mpsc, Mutex};
    use tauri::ipc::Channel;

    const GROQ: &str = "https://api.groq.com/openai/v1/chat/completions";
    pub fn eligible(q: &crate::agent_question::Question, mode: Option<&str>, beat: &Value) -> bool {
        if !matches!(mode, Some("auto" | "always"))
            || !q
                .provider
                .as_ref()
                .and_then(|p| p.route.as_ref())
                .is_some_and(|r| r.protocol == "openai" && r.endpoint == GROQ)
        {
            return false;
        }
        let Some(ops) = beat["ops"].as_array() else {
            return false;
        };
        ops.iter().any(|op| {
            let c = &op["content"];
            match c["type"].as_str() {
                Some("spawn_component") => {
                    mode == Some("always")
                        || ops.len() > 1
                        || c["parts"].as_array().is_some_and(|p| {
                            p.len() >= 4 || p.iter().any(|i| i["motion"].is_string())
                        })
                }
                Some("spawn_cinema" | "spawn_performance" | "spawn_stage") => {
                    mode == Some("always")
                        || ops.len() > 1
                        || c["actors"].as_array().is_some_and(|p| p.len() >= 3)
                        || c["cues"].as_array().is_some_and(|p| p.len() > 1)
                }
                _ => false,
            }
        })
    }

    type Pending = (String, mpsc::Sender<Option<String>>);
    static FRAMES: Mutex<Vec<Pending>> = Mutex::new(Vec::new());

    #[tauri::command]
    pub fn scene_review_frame(
        window: tauri::WebviewWindow,
        token: String,
        image: Option<String>,
    ) -> bool {
        if window.label() != "main" {
            return false;
        }
        let Ok(mut pending) = FRAMES.lock() else {
            return false;
        };
        let Some(i) = pending.iter().position(|(id, _)| id == &token) else {
            return false;
        };
        let (_, tx) = pending.swap_remove(i);
        tx.send(
            image.filter(|s| {
                (s.len() <= 524288 && s.starts_with("data:image/png;base64,iVBORw0KGgo"))
                    || (s.len() <= 64 && s.starts_with("pixels:"))
            }),
        )
        .is_ok()
    }

    pub fn inspect(
        frame: Value,
        channel: &Channel<Value>,
        q: &crate::agent_question::Question,
        reviewer: &mut dyn FnMut(Value) -> Result<Value>,
        local: bool,
    ) -> Result<Option<String>> {
        let Some(objects) = frame["objects"].as_array().filter(|o| !o.is_empty()) else {
            return Ok(None);
        };
        let token = ulid::Ulid::generate().to_string();
        let (tx, rx) = mpsc::channel();
        FRAMES
            .lock()
            .map_err(|_| Error::Denied)?
            .push((token.clone(), tx));
        let image = channel
            .send(json!({"raster":token,"frame":frame,"local":local}))
            .ok()
            .and_then(|_| rx.recv_timeout(std::time::Duration::from_secs(6)).ok())
            .flatten();
        FRAMES
            .lock()
            .map_err(|_| Error::Denied)?
            .retain(|(id, _)| id != &token);
        if q.cancelled.load(std::sync::atomic::Ordering::Acquire) {
            return Err(Error::Denied);
        }
        if local {
            return Ok(image.as_deref().and_then(|s|super::pixel_issue(objects,s)));
        }
        let verdict = match image {
            Some(image) if image.starts_with("data:image/png;base64,") => reviewer(json!({"image":image,"objects":objects}))?,
            _ => json!({"outcome":"unavailable"}),
        };
        let status = verdict["outcome"].as_str().unwrap_or("unavailable");
        let issue = match verdict["issue"].as_str() {
            Some("subject") => "Depict the requested subject and its defining features.",
            Some("missing") => "Add the essential missing element or relationship requested.",
            Some("direction") => "Match the requested direction and causal order. Correct reversed arrowheads or routes.",
            Some("label") => "Align each label with the correct visible part.",
            Some("legibility") => "Enlarge or separate the indistinguishable visual elements.",
            _ => "",
        };
        let op = verdict["op"].as_u64().unwrap_or(0);
        let reject =
            status == "revise" && !issue.is_empty() && objects.iter().any(|o| o["op"] == op);
        let report = match status {
            "revise" if reject => "revise",
            "pass" | "uncertain" | "rate_limit" | "unavailable" => status,
            _ => "unavailable",
        };
        channel
            .send(json!({"vision":report,"issue":reject.then_some(&verdict["issue"])}))
            .map_err(|_| Error::Denied)?;
        let location = match verdict["edge"].as_u64() {
            Some(n @ 1..=288) if verdict["issue"] == "direction" => format!(" Inspect transfer {n} in cue order."),
            _ => String::new(),
        };
        Ok(reject.then(||format!("Visual review of operation {op}.{location} {issue} Correct the full beat at the same revision and keep unrelated IDs.")))
    }
}
#[cfg(windows)]
pub use live::{eligible, inspect};
