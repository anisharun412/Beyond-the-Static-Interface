//! Confirm syntax and renderability with the isolated browser engine before
//! native admission. The controller still validates every operation and hash.
//! No host lock is held while the WebView draws the candidate.
use crate::host::{Error, Result};
use serde_json::{json, Value};
use std::sync::{mpsc, Mutex};
use tauri::ipc::Channel;

struct Pending {
    token: String,
    reply: mpsc::Sender<std::result::Result<Vec<Vec<usize>>, String>>,
}
static CHECKS: Mutex<Vec<Pending>> = Mutex::new(Vec::new());

#[tauri::command]
pub fn scene_diagram_check(
    window: tauri::WebviewWindow,
    token: String,
    error: Option<String>,
    orders: Vec<Vec<usize>>,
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
        .send(match error {
            Some(message) => Err(message.chars().take(180).collect()),
            None => Ok(orders),
        })
        .is_ok()
}

// The WebView can only propose a permutation of this pending beat's parts.
// Neither content, aliases, timing references nor scene operations come back
// over this channel. Never normalize an invalid dependency graph into a save.
fn ordered(parts: &[Value]) -> bool {
    let mut seen = std::collections::HashSet::new();
    for p in parts {
        let Some(id) = p["id"].as_str() else {
            return false;
        };
        for field in ["parent", "after"] {
            if !p[field].is_null() && !p[field].as_str().is_some_and(|s| seen.contains(s)) {
                return false;
            }
        }
        if !seen.insert(id) {
            return false;
        }
    }
    true
}

pub(super) fn apply_orders(beat: &mut Value, orders: Vec<Vec<usize>>, limit: u8) -> Result<()> {
    let ops = beat["ops"].as_array().ok_or(Error::Denied)?;
    let mut changes = Vec::new();
    let mut orders = orders.into_iter();
    for (i, op) in ops.iter().enumerate() {
        if op["content"]["type"] != "spawn_component" {
            continue;
        }
        let parts = op["content"]["parts"].as_array().ok_or(Error::Denied)?;
        let order = orders.next().ok_or(Error::Denied)?;
        if !(2..=12).contains(&parts.len()) || order.len() != parts.len() || !ordered(parts) {
            return Err(Error::Denied);
        }
        if order.iter().copied().eq(0..parts.len()) {
            continue;
        }
        if limit == 0 {
            return Err(Error::Denied);
        }
        let mut sorted = order.clone();
        sorted.sort_unstable();
        if !sorted.into_iter().eq(0..parts.len()) {
            return Err(Error::Denied);
        }
        // One move inserts an existing layer at another index. All unmoved
        // indices must still form an increasing subsequence in the proposal.
        let mut tails = Vec::new();
        for &index in &order {
            let at = tails.partition_point(|&prior| prior < index);
            if at == tails.len() {
                tails.push(index);
            } else {
                tails[at] = index;
            }
        }
        if order.len() - tails.len() > usize::from(limit.min(2)) {
            return Err(Error::Denied);
        }
        let next: Vec<_> = order.into_iter().map(|n| parts[n].clone()).collect();
        if !ordered(&next) {
            return Err(Error::Denied);
        }
        changes.push((i, next));
    }
    if orders.next().is_some() {
        return Err(Error::Denied);
    }
    for (i, parts) in changes {
        beat["ops"][i]["content"]["parts"] = Value::Array(parts);
    }
    Ok(())
}

pub fn preflight(
    beat: &mut Value,
    beats: Option<&Channel<Value>>,
    limit: u8,
) -> Result<Option<String>> {
    let codes: Vec<_> = beat["ops"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|op| &op["content"])
        .filter(|content| content["type"] == "spawn_diagram")
        .map(|content| &content["code"])
        .collect();
    let figures: Vec<_> = beat["ops"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|op| &op["content"])
        .filter(|content| content["type"] == "spawn_component")
        .map(|content| &content["parts"])
        .collect();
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
        .send(json!({"check":token,"codes":codes,"figures":figures,"limit":limit}))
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
    match result? {
        Err(message) => Ok(Some(message)),
        Ok(orders) => {
            apply_orders(beat, orders, limit)?;
            Ok(None)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repair_budget_limits_the_number_of_moved_layers() {
        let mut beat = json!({"ops":[{"content":{"type":"spawn_component","parts":[
            {"id":"a"},{"id":"b"},{"id":"c"}
        ]}}]});
        assert!(apply_orders(&mut beat, vec![vec![2, 1, 0]], 1).is_err());
        apply_orders(&mut beat, vec![vec![2, 1, 0]], 2).unwrap();
        assert_eq!(beat["ops"][0]["content"]["parts"][0]["id"], "c");
    }

    #[test]
    fn invalid_review_never_changes_any_member_of_the_beat() {
        let original = json!({"ops":[
            {"content":{"type":"spawn_component","parts":[{"id":"a"},{"id":"b"}]}},
            {"content":{"type":"spawn_prose","text":"unchanged"}},
            {"content":{"type":"spawn_component","parts":[
                {"id":"c"},{"id":"d","parent":"c"},{"id":"e","after":"d"}
            ]}}
        ]});
        for invalid in [
            vec![],
            vec![0, 1],
            vec![0, 0, 2],
            vec![0, 1, 3],
            vec![1, 0, 2],
            vec![0, 2, 1],
        ] {
            let mut beat = original.clone();
            assert!(apply_orders(&mut beat, vec![vec![1, 0], invalid], 2).is_err());
            assert_eq!(beat, original);
        }
        let mut beat = original.clone();
        let orders = vec![vec![1, 0], vec![0, 1, 2]];
        assert!(apply_orders(&mut beat, orders.clone(), 0).is_err());
        assert!(apply_orders(&mut beat, vec![vec![1, 0]], 2).is_err());
        assert_eq!(beat, original);
        apply_orders(&mut beat, orders, 2).unwrap();
        assert_eq!(beat["ops"][0]["content"]["parts"][0]["id"], "b");
        assert_eq!(beat["ops"][1], original["ops"][1]);
        assert_eq!(beat["ops"][2], original["ops"][2]);
    }
}
