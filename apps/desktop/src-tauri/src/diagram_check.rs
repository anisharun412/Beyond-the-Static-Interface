//! Confirm syntax and renderability with the isolated browser engine before
//! native admission. The controller still validates every operation and hash.
//! No host lock is held while the WebView draws the candidate.
use crate::host::{Error, Result};
use serde_json::{json, Value};
use std::sync::{mpsc, Mutex};
use tauri::ipc::Channel;

struct Pending {
    token: String,
    reply: mpsc::Sender<Option<String>>,
}
static CHECKS: Mutex<Vec<Pending>> = Mutex::new(Vec::new());

#[tauri::command]
pub fn scene_diagram_check(
    window: tauri::WebviewWindow,
    token: String,
    error: Option<String>,
) -> bool {
    if window.label() != "main" {
        return false;
    }
    let Ok(mut checks) = CHECKS.lock() else {
        return false;
    };
    let Some(at) = checks.iter().position(|p| p.token == token) else {
        return false;
    };
    let check = checks.swap_remove(at);
    check
        .reply
        .send(error.map(|message| message.chars().take(180).collect()))
        .is_ok()
}

pub fn preflight(beat: &Value, beats: Option<&Channel<Value>>) -> Result<Option<String>> {
    let codes: Vec<_> = beat["ops"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|op| &op["content"])
        .filter(|content| content["type"] == "spawn_diagram")
        .map(|content| &content["code"])
        .collect();
    let figures: Vec<_> = beat["ops"]
        .as_array().into_iter().flatten()
        .map(|op| &op["content"])
        .filter(|content| content["type"] == "spawn_component")
        .map(|content| &content["parts"]).collect();
    if figures.len() > 6 {
        return Ok(Some("Use up to six drawings per beat.".into()));
    }
    if codes.is_empty() && figures.is_empty() {
        return Ok(None);
    }
    if codes.len() > 4
        || codes.iter().any(|c| {
            c.as_str()
                .is_none_or(|code| code.encode_utf16().count() > 8192)
        })
    {
        return Ok(Some(
            "Use 1–4 diagrams per beat and up to 8192 characters per diagram.".into(),
        ));
    }
    let channel = beats.ok_or(Error::Denied)?;
    let token = ulid::Ulid::generate().to_string();
    let (reply, rx) = mpsc::channel();
    CHECKS.lock().map_err(|_| Error::Denied)?.push(Pending {
        token: token.clone(),
        reply,
    });
    let result = channel
        .send(json!({"check":token,"codes":codes,"figures":figures}))
        .map_err(|_| Error::Denied)
        .and_then(|_| {
            rx.recv_timeout(std::time::Duration::from_secs(25))
                .map_err(|_| {
                    Error::Provider("The diagram preview timed out. Try a smaller diagram.")
                })
        });
    CHECKS
        .lock()
        .map_err(|_| Error::Denied)?
        .retain(|p| p.token != token);
    result
}
