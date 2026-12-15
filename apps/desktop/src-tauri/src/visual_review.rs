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
                s.len() <= 524288 && s.starts_with("data:image/png;base64,iVBORw0KGgo")
            }),
        )
        .is_ok()
    }

    pub fn inspect(
        frame: Value,
        channel: &Channel<Value>,
        q: &crate::agent_question::Question,
        reviewer: &mut dyn FnMut(Value) -> Result<Value>,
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
            .send(json!({"raster":token,"frame":frame}))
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
        let verdict = match image {
            Some(image) => reviewer(json!({"image":image,"objects":objects}))?,
            None => json!({"outcome":"unavailable"}),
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
