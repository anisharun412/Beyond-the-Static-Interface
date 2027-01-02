#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(windows)]
mod agent_bridge;
#[cfg(windows)]
mod agent_process;
#[cfg(windows)]
mod agent_question;
mod opening;
mod diagram_check;
mod visual_review;
pub mod host;
mod presentation;
#[cfg(windows)]
mod provider_config;
#[cfg(test)]
mod tests;
mod transport;
#[cfg(windows)]
mod turn_metrics;
mod workflow;
#[cfg(windows)]
mod work;
use tauri::Manager;

#[tauri::command]
fn scene_displays(window: tauri::WebviewWindow) -> Result<serde_json::Value, &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    let current = window
        .current_monitor()
        .map_err(|_| "Display unavailable")?;
    let monitors = window
        .available_monitors()
        .map_err(|_| "Display unavailable")?;
    Ok(serde_json::json!(monitors
        .iter()
        .map(|m| {
            let p = m.position();
            serde_json::json!({"id":format!("{},{}",p.x,p.y),"label":m.name(),
            "width":m.size().width,"height":m.size().height,
            "selected":current.as_ref().is_some_and(|c|c.position()==p)})
        })
        .collect::<Vec<_>>()))
}

#[tauri::command]
fn scene_select_display(window: tauri::WebviewWindow, id: String) -> Result<(), &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    let monitors = window
        .available_monitors()
        .map_err(|_| "Display unavailable")?;
    let monitor = monitors
        .iter()
        .find(|m| format!("{},{}", m.position().x, m.position().y) == id)
        .ok_or("Display disconnected")?;
    window
        .set_fullscreen(false)
        .map_err(|_| "Display unavailable")?;
    window
        .set_position(*monitor.position())
        .map_err(|_| "Could not move the window")?;
    window
        .set_fullscreen(true)
        .map_err(|_| "Could not enter full screen")
}

#[tauri::command]
fn scene_toggle_fullscreen(window: tauri::WebviewWindow) -> Result<(), &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    let current = window.is_fullscreen().map_err(|_| "Display unavailable")?;
    window
        .set_fullscreen(!current)
        .map_err(|_| "Display unavailable")
}

#[tauri::command]
async fn scene_chat(
    window: tauri::WebviewWindow,
    view: String,
    action: host::ChatAction,
) -> Result<serde_json::Value, &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    tauri::async_runtime::spawn_blocking(move || {
        let state = window.state::<std::sync::Mutex<host::SceneHost>>();
        let mut host = state.lock().map_err(|_| "Chat unavailable")?;
        host.chat_command(&view, action)
            .map_err(|error| match error {
                host::Error::Rejected(code) if code == "TASK_ACTIVE" => {
                    "Finish or cancel active questions before changing project permissions."
                }
                host::Error::Rejected(code) if code == "CAPACITY" => {
                    "The display is full. Release a pin or end the comparison."
                }
                host::Error::Rejected(code) if code == "LAST_NODE" => {
                    "Keep one object on the display. Start a new chat for an empty scene."
                }
                host::Error::Rejected(code) if code == "PINNED" => {
                    "Unpin this object before dismissing it."
                }
                _ => "Chat changed or could not be saved. Reopen Chats and try again.",
            })
    })
    .await
    .map_err(|_| "Chat unavailable")?
}

#[tauri::command]
fn scene_projection(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Mutex<host::SceneHost>>,
) -> Result<serde_json::Value, &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    state
        .lock()
        .map_err(|_| "Unavailable")?
        .projection()
        .map_err(|_| "Scene unavailable")
}

#[tauri::command]
fn scene_restore_plan(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Mutex<host::SceneHost>>,
    display: serde_json::Value,
    revision: i64,
    focus_id: Option<String>,
    witness: Option<serde_json::Value>,
    delivery: tauri::ipc::Channel<serde_json::Value>,
) -> Result<serde_json::Value, &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    let mut host = state.lock().map_err(|_| "Unavailable")?;
    host.check_view(display["epoch"].as_str().unwrap_or(""))
        .map_err(|_| "View changed")?;
    let plan = host
        .restore_plan(&display, revision, focus_id.as_deref(), witness.as_ref())
        .map_err(|_| "Plan unavailable")?;
    host.subscribe(delivery);
    Ok(plan)
}

#[tauri::command]
async fn scene_history_plan(
    window: tauri::WebviewWindow,
    display: serde_json::Value,
    head: i64,
    position: usize,
) -> Result<serde_json::Value, &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    tauri::async_runtime::spawn_blocking(move || {
        // Bound native work even if a client bypasses the renderer's seek queue.
        static SEEK: std::sync::Mutex<()> = std::sync::Mutex::new(());
        let _seek = SEEK.try_lock().map_err(|_| "History busy")?;
        let state = window.state::<std::sync::Mutex<host::SceneHost>>();
        host::SceneHost::scoped_history_plan(
            &state,
            &display,
            head,
            position,
            display["epoch"].as_str(),
        )
        .map_err(|_| "History unavailable")
    })
    .await
    .map_err(|_| "Scene unavailable")?
}

#[tauri::command]
fn scene_ground(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Mutex<host::SceneHost>>,
    hit: serde_json::Value,
) -> Option<serde_json::Value> {
    if window.label() != "main" {
        return None;
    }
    state.lock().ok()?.ground(&hit)
}

#[tauri::command]
fn scene_presentation(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Mutex<host::SceneHost>>,
    ack: serde_json::Value,
) -> bool {
    if window.label() != "main" {
        return false;
    }
    let Ok(mut host) = state.lock() else {
        return false;
    };
    if ack["phase"] == "interrupted" {
        host.interrupt(&ack["stamp"]);
        return true;
    }
    host.acknowledge(&ack)
}

#[tauri::command]
async fn scene_save_content(
    window: tauri::WebviewWindow,
    display: serde_json::Value,
    revision: i64,
    content: host::SceneContent,
    edit: Option<String>,
    reference: Option<serde_json::Value>,
) -> Result<serde_json::Value, &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    tauri::async_runtime::spawn_blocking(move || {
        let state = window.state::<std::sync::Mutex<host::SceneHost>>();
        let mut host = state.lock().map_err(|_| "Scene unavailable")?;
        host.check_view(display["epoch"].as_str().unwrap_or(""))
            .map_err(|_| "View changed")?;
        host.save_local(
            &display,
            revision,
            content,
            reference.as_ref(),
            edit.as_deref(),
        )
        .map_err(|_| "Could not save this item. Keep your draft and retry after the scene settles.")
    })
    .await
    .map_err(|_| "Scene unavailable")?
}

#[tauri::command]
fn scene_agent_status(window: tauri::WebviewWindow) -> Result<serde_json::Value, &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    #[cfg(windows)]
    return Ok(serde_json::json!(provider_config::status()?));
    #[cfg(not(windows))]
    Ok(serde_json::json!({"source":"offline","model":null}))
}

#[tauri::command]
fn scene_save_provider(
    window: tauri::WebviewWindow,
    model: String,
    key: Option<String>,
    route: Option<serde_json::Value>,
) -> Result<serde_json::Value, &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    #[cfg(windows)]
    return Ok(serde_json::json!(provider_config::save(
        &model,
        key.as_deref(),
        route
            .map(serde_json::from_value)
            .transpose()
            .map_err(|_| "Invalid provider endpoint")?
    )?));
    #[cfg(not(windows))]
    Err("Unavailable")
}

#[tauri::command]
fn scene_remove_provider(window: tauri::WebviewWindow) -> Result<serde_json::Value, &'static str> {
    if window.label() != "main" {
        return Err("Unavailable");
    }
    #[cfg(windows)]
    return Ok(serde_json::json!(provider_config::remove()?));
    #[cfg(not(windows))]
    Err("Unavailable")
}

#[derive(Clone, Copy, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
enum ReasoningEffort {
    Low,
    Medium,
    High,
}

#[tauri::command]
async fn scene_ask(
    window: tauri::WebviewWindow,
    display: serde_json::Value,
    utterance: String,
    reference: Option<serde_json::Value>,
    started: tauri::ipc::Channel<serde_json::Value>,
    effort: Option<ReasoningEffort>,
) -> Result<serde_json::Value, &'static str> {
    run_agent(
        window, display, utterance, reference, started, effort, None, None, None, None,
    )
    .await
}

#[tauri::command]
async fn scene_create_content(
    window: tauri::WebviewWindow,
    display: serde_json::Value,
    utterance: String,
    reference: Option<serde_json::Value>,
    started: tauri::ipc::Channel<serde_json::Value>,
    effort: Option<ReasoningEffort>,
    beats: tauri::ipc::Channel<serde_json::Value>,
    resume: Option<String>,
    visual_review: Option<String>,
    original_draft: Option<String>,
) -> Result<serde_json::Value, &'static str> {
    run_agent(
        window,
        display,
        utterance,
        reference,
        started,
        effort,
        Some(beats),
        resume,
        visual_review,
        original_draft,
    )
    .await
}

#[cfg(windows)]
fn pending_display_change(
    result: host::Result<Option<serde_json::Value>>,
    wait: Option<host::DisplayWait>,
) -> host::Result<Option<serde_json::Value>> {
    // The native window callback invalidates the clock before taking the
    // host lock. A commit caught in that interval has already rolled back.
    // Release the lock via the ordinary display wait. The next iteration
    // rechecks the original question, approval, revision and view.
    match result {
        Err(host::Error::Store(dyui_scene_store::Error::NotAdmitted))
            if matches!(wait, Some(host::DisplayWait::Window)) => Ok(None),
        other => other,
    }
}

#[cfg(windows)]
fn save_failure(error: dyui_scene_store::Error) -> &'static str {
    use dyui_scene_store::Error::*;
    match error {
        Sql(_) => "The scene database could not complete a write. Check disk space and reopen the chat.",
        NotAdmitted => "Scene authorization expired before the save. Return to the current scene.",
        Stale(_) => "The saved scene advanced during this request. Reopen the chat.",
        Integrity => "Scene integrity verification failed. Reopen the chat to inspect the last save.",
        Json(_) | NumberRange => "Scene encoding failed. Try a simpler drawing.",
        KeyConflict | Ordinal(_) | InvalidBeat => "The scene receipt did not match this update. Reopen the chat.",
        Schema(_) | WalUnavailable => "The scene database format is unavailable. Check the installed version.",
    }
}

#[cfg(windows)]
fn submit_visual_beat(
    state: &std::sync::Mutex<host::SceneHost>,
    question: &agent_question::Question,
    mut beat: serde_json::Value,
    beats: Option<&tauri::ipc::Channel<serde_json::Value>>,
    repair_limit: u8,
    vision: bool,
    local: bool,
    reviewer: &mut dyn FnMut(serde_json::Value)->host::Result<serde_json::Value>,
) -> host::Result<serde_json::Value> {
    use host::Error;
    use serde_json::json;
    use std::time::{Duration, Instant};

    if let Some(problem) = diagram_check::preflight(&mut beat, beats, repair_limit)? {
        return Ok(json!({"error":problem}));
    }
    use host::DisplayWait;
    let began = Instant::now();
    let mut previous = None;
    let mut repaired = false;
    let mut pass=(vision || local).then(host::VisualPass::default);
    loop {
        // The window needs the host lock to regain focus and settle a new frame.
        let (result, wait, revision) = {
            let mut host = state.lock().map_err(|_| Error::Denied)?;
            let result = match pass.as_mut() {
                Some(pass)=>host.reviewed_beat(question,&beat,Some(pass)),
                None=>host.stream_beat(question,&beat)
            };
            let wait = host.display_wait();
            (pending_display_change(result, wait), wait, host.head_revision())
        };
        match result {
            Ok(Some(value)) if value.is_null() => {
                let mut frame=pass.as_mut().and_then(|p|p.frame.take()).ok_or(Error::Protocol)?;
                // Instances can reference private drawings from earlier turns.
                // Only include original designs authored in this proposal.
                frame["objects"].as_array_mut().ok_or(Error::Protocol)?.retain(|o|{
                    o["op"].as_u64().is_some_and(|n| n>0 && {
                        let kind=beat["ops"][n as usize-1]["content"]["type"].as_str();
                        if local {kind==Some("spawn_studio")} else {
                            matches!(kind,Some("spawn_component" | "spawn_cinema" | "spawn_performance" | "spawn_stage"))
                        }
                    })
                });
                if let Some(problem)=visual_review::inspect(frame,beats.ok_or(Error::Denied)?,question,reviewer,local)? {
                    return Ok(json!({"error":problem}));
                }
                continue;
            }
            Ok(Some(receipt)) => {
                beats
                    .ok_or(Error::Denied)?
                    .send(receipt.clone())
                    .map_err(|_| Error::Denied)?;
                return Ok(receipt);
            }
            Ok(None) => {
                let reason = wait.ok_or(Error::Denied)?;
                let (code, message) = match reason {
                    DisplayWait::Focus => ("focus", "DyUI was out of focus. Return to the window and retry."),
                    DisplayWait::Viewport => ("viewport", "The window was minimized or unavailable. Restore it and retry."),
                    DisplayWait::Window => ("window", "The window changed during display verification. Retry once the view is stable."),
                    DisplayWait::Restore => ("restore", "The saved scene could not be restored. Reopen this chat and retry."),
                    DisplayWait::Settlement => ("settlement", "The scene did not finish displaying. Reopen this chat and retry."),
                };
                if began.elapsed() >= Duration::from_secs(45) {
                    return Err(Error::Provider(message));
                }
                // Recovery redraws only a committed revision. Never resend a
                // provider request or commit against a guessed source frame.
                let redraw = !repaired && revision > 0 && match reason {
                    DisplayWait::Restore => began.elapsed() >= Duration::from_secs(2),
                    DisplayWait::Settlement => began.elapsed() >= Duration::from_secs(12),
                    _ => false,
                };
                if previous != wait || redraw {
                    beats.ok_or(Error::Denied)?.send(json!({
                        "waiting":code, "revision":revision, "redraw":redraw
                    })).map_err(|_| Error::Denied)?;
                    previous = wait;
                    repaired |= redraw;
                }
                std::thread::sleep(Duration::from_millis(32));
            }
            Err(Error::Rejected(code)) => return Ok(json!({"error":code})),
            Err(Error::Store(dyui_scene_store::Error::Ordinal(expected))) => {
                return Ok(json!({"error":"Unexpected ordinal","expected":expected}))
            }
            Err(Error::Json(_)) => {
                return Ok(
                    json!({"error":"Invalid beat structure. Check operation fields and types."}),
                )
            }
            Err(error) => return Err(error),
        }
    }
}

async fn run_agent(
    window: tauri::WebviewWindow,
    display: serde_json::Value,
    utterance: String,
    reference: Option<serde_json::Value>,
    started: tauri::ipc::Channel<serde_json::Value>,
    effort: Option<ReasoningEffort>,
    beats: Option<tauri::ipc::Channel<serde_json::Value>>,
    resume: Option<String>,
    visual_review: Option<String>,
    original_draft: Option<String>,
) -> Result<serde_json::Value, &'static str> {
    let create_note = beats.is_some();
    if window.label() != "main"
        || utterance.trim().is_empty()
        || utterance.encode_utf16().count() > 4096
    {
        return Err("The model is unavailable for this question");
    }
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || {
        if !provider_config::offline_fixture() && provider_config::load().is_none() {
            return Err("No connection available. Open Settings and check the saved provider and model.");
        }
        let state = window.state::<std::sync::Mutex<host::SceneHost>>();
        let mut admission_wait = std::time::Instant::now();
        let mut prepared = false;
        let question = loop {
            let mut host = state.lock().map_err(|_| "Scene unavailable")?;
            host.check_view(display["epoch"].as_str().unwrap_or(""))
                .map_err(|_| "View changed")?;
            // Let an already signalled window event acquire the lock before
            // admitting the request. Never repeat begin_request or a write.
            if matches!(host.display_wait(), Some(host::DisplayWait::Window |
                host::DisplayWait::Settlement | host::DisplayWait::Restore))
                && reference.is_none() && resume.is_none()
                && admission_wait.elapsed() < std::time::Duration::from_secs(2)
            {
                drop(host);
                std::thread::sleep(std::time::Duration::from_millis(32));
                continue;
            }
            if !host.provider_allowed().map_err(|_| "Could not read project permissions")? {
                return Err("This project is offline. Allow model requests in Chat history to continue.");
            }
            // Staging the private runtime can take longer than the window
            // settlement budget. No handoff, message or request exists yet.
            // Release the lock once and recheck the original view and policy.
            if !prepared && reference.is_none() && resume.is_none() && host.display_wait().is_none()
                && host.stage_admission_runtime().map_err(|_| "Could not prepare the local agent runtime.")?
            {
                prepared = true;
                drop(host);
                admission_wait = std::time::Instant::now();
                std::thread::sleep(std::time::Duration::from_millis(32));
                continue;
            }
            let question = host
                .begin_request(&display, reference.as_ref(), create_note,resume.as_deref())
                .map_err(|_| match host.display_wait() {
                    Some(host::DisplayWait::Focus) => "Return to DyUI and send your draft again.",
                    Some(host::DisplayWait::Viewport) => "Restore the window and send your draft again.",
                    Some(_) => "Wait for the current view to settle and send your draft again.",
                    None if reference.is_some() => "The scene changed. Select the reference again or clear it before retrying.",
                    None => "Could not start this question. Reopen this chat and retry your draft.",
                })?;
            if resume.is_none() && host
                .record_prompt(
                    question.handoff["turn"]
                        .as_str()
                        .ok_or("Turn unavailable")?,
                    &utterance,
                    original_draft.as_deref(),
                )
                .is_err()
            {
                host.close_turn();
                return Err("Could not save this message");
            }
            if create_note {
                host.start_scene_stream(&question).map_err(|_|"Scene changed")?;
            }
            break question;
        };
        let turn = question.handoff["turn"]
            .as_str()
            .ok_or("Scene unavailable")?;
        let mut remaining_repairs = 2u8;
        let mut reviews_left=3u8;
        let mut pixel_reviews=3u8;
        let result = started
            .send(question.cancel_token.clone().into())
            .map_err(|_| "Question cancelled")
            .and_then(|_| {
                question
                    .run(
                        utterance,
                        effort,
                        |event| { let _ = started.send(event); },
                        |beat,reviewer| {
                            let local=pixel_reviews>0 && beats.is_some() && beat["ops"].as_array().is_some_and(|ops|
                                ops.iter().any(|op|op["content"]["type"]=="spawn_studio"));
                            if local {pixel_reviews-=1;}
                            let vision=!local && reviews_left>0 && visual_review::eligible(&question,visual_review.as_deref(),&beat);
                            let receipt = submit_visual_beat(&state, &question, beat, beats.as_ref(), remaining_repairs,vision,local,
                                &mut |frame| {reviews_left-=1;reviewer(frame)})?;
                            // Changing the proposed ordinal cannot refresh the allowance.
                            remaining_repairs = if receipt.get("error").is_some() {
                                remaining_repairs.saturating_sub(1)
                            } else { 2 };
                            Ok(receipt)
                        },
                    )
                    .map_err(|error| match error {
                        host::Error::Provider(message) => message,
                        host::Error::Denied => "The active scene changed during the request. Return to the scene and try again.",
                        host::Error::Store(error) => save_failure(error),
                        host::Error::Disconnected => "The scene controller disconnected. Reopen this chat to check the last save.",
                        host::Error::Protocol => "Scene verification failed. Reopen this chat to check the last save.",
                        host::Error::Io(_) => "The local worker could not access a file or pipe. Restart DyUI.",
                        host::Error::Json(_) | host::Error::Rejected(_) => "The local worker returned an invalid scene format.",
                    })
            });
        let mut host = state.lock().map_err(|_| "Scene unavailable")?;
        let completed = result.and_then(|reply| {
            let result = host.complete_agent_turn(&question, &reply).map_err(|_| {
                if create_note {
                    "The scene item could not be accepted for this view."
                } else {
                    "Question cancelled"
                }
            })?;
            if let Some(text)=result.as_str().or_else(||result["answer"].as_str()) {
                host.message(turn, "assistant",text)
                    .map_err(|_| "Could not save the answer")?;
            }
            Ok(result)
        });
        host.finish_request(&question.cancel_token);
        completed
    })
    .await
    .map_err(|_| "Scene unavailable")?;
    #[cfg(not(windows))]
    Err("Windows agent unavailable")
}

#[tauri::command]
async fn scene_background_question(
    window: tauri::WebviewWindow,
    view: String,
    prompt: String,
    display: serde_json::Value,
) -> Result<(), &'static str> {
    if window.label() != "main" || prompt.trim().is_empty() || prompt.encode_utf16().count() > 4096
    {
        return Err("Enter a question of up to 4,096 characters.");
    }
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || {
        let state = window.state::<std::sync::Mutex<host::SceneHost>>();
        let (session, question) = state
            .lock()
            .map_err(|_| "Chat unavailable")?
            .background_question(&view, &prompt, &display)
            .map_err(|error| match error {
                host::Error::Rejected(code) if code == "WORK_BUSY" => {
                    "Finish the active turn or cancel a running task before starting another."
                }
                host::Error::Rejected(code) if code == "WORK_FOCUS" => {
                    "Bring DyUI to the foreground to start a task."
                }
                host::Error::Rejected(code) if code == "WORK_OFFLINE" => {
                    "Open Projects and allow model requests for this project."
                }
                host::Error::Rejected(code) if code == "WORK_CONNECTION" => {
                    "Connect a chat model in Settings to start a task."
                }
                host::Error::Rejected(code) if code == "WORK_FRAME" => {
                    "The scene changed. Wait for the current scene to settle and try again."
                }
                _ => "Could not start this task. Check the active chat and try again.",
            })?;
        tauri::async_runtime::spawn_blocking(move || {
            let answer = question.run(prompt, None, |_| {}, |_,_| Err(host::Error::Denied));
            let text = answer
                .as_ref()
                .ok()
                .and_then(|value| value["text"].as_str());
            let state = window.state::<std::sync::Mutex<host::SceneHost>>();
            let saved = state.lock().ok().and_then(|mut host| {
                host.complete_background(&session, &question.cancel_token, text)
                    .ok()
            });
            if saved.is_none() {
                eprintln!(r#"{{"event":"background_result_store_failed"}}"#);
            }
        });
        Ok(())
    })
    .await
    .map_err(|_| "Chat unavailable")?;
    #[cfg(not(windows))]
    Err("Windows agent unavailable")
}

#[tauri::command]
fn scene_cancel_question(
    window: tauri::WebviewWindow,
    turn: String,
    revision: i64,
    state: tauri::State<'_, std::sync::Mutex<host::SceneHost>>,
) {
    if window.label() == "main" {
        if let Ok(mut host) = state.lock() {
            let _ = revision;
            host.finish_request(&turn);
        }
    }
}

fn main() {
    #[cfg(windows)]
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--agent-bridge")) {
        let resources = std::env::args_os()
            .nth(2)
            .map(std::path::PathBuf::from)
            .unwrap_or_else(|| {
                std::env::current_exe()
                    .unwrap()
                    .with_file_name("controller")
            });
        if let Err(error) = agent_bridge::serve(&resources) {
            eprintln!("Agent bridge failed: {error}");
            std::process::exit(1);
        }
        return;
    }
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            #[cfg(windows)]
            work::work_folder,
            #[cfg(windows)]
            work::work_reference,
            #[cfg(windows)]
            work::work_run,
            #[cfg(windows)]
            work::work_reply,
            scene_chat,
            scene_background_question,
            scene_toggle_fullscreen,
            scene_displays,
            scene_select_display,
            scene_projection,
            scene_restore_plan,
            scene_history_plan,
            scene_presentation,
            diagram_check::scene_diagram_check,
            #[cfg(windows)]
            visual_review::live::scene_review_frame,
            scene_ground,
            scene_agent_status,
            scene_save_provider,
            scene_remove_provider,
            scene_ask,
            scene_create_content,
            scene_save_content,
            scene_cancel_question
        ])
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .setup(|app| {
            let profile = app.path().app_local_data_dir()?;
            // Debug smoke tests run the installed binary against a separate, named
            // profile. The caller cannot supply a path or override the real profile.
            #[cfg(debug_assertions)]
            let profile = match std::env::var("DYUI_TEST_PROFILE") {
                Ok(name) if name.len() == 32 && name.bytes().all(|b| b.is_ascii_hexdigit()) => {
                    profile.join("test-profiles").join(name)
                }
                Ok(_) => return Err("Invalid test profile".into()),
                Err(_) => profile,
            };
            let mut host =
                host::SceneHost::open(&profile, &app.path().resource_dir()?.join("controller"))?;
            if let Some(window) = app.get_webview_window("main") {
                let size = window.inner_size()?;
                host.viewport(size.width > 0 && size.height > 0);
                host.focus(window.is_focused()?);
            }
            app.manage(host.view_clock());
            #[cfg(windows)]
            app.manage(work::Work::new(profile));
            app.manage(std::sync::Mutex::new(host));
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            let Some(state) = window.try_state::<std::sync::Mutex<host::SceneHost>>() else {
                return;
            };
            if !matches!(
                event,
                tauri::WindowEvent::Resized(_)
                    | tauri::WindowEvent::Focused(_)
                    | tauri::WindowEvent::Destroyed
            ) {
                return;
            }
            let Some(clock) = window.try_state::<host::ViewClock>() else {
                return;
            };
            let generation = clock.invalidate();
            let Ok(mut host) = state.lock() else { return };
            if let tauri::WindowEvent::Focused(focused) = event {
                host.observe_focus_change(generation, *focused);
                return;
            }
            host.observe_window_change(generation);
            match event {
                tauri::WindowEvent::Resized(size) => {
                    host.viewport(size.width > 0 && size.height > 0)
                }
                tauri::WindowEvent::Destroyed => host.viewport(false),
                _ => {}
            }
        })
        .run(tauri::generate_context!())
        .expect("failed to start the DyUI desktop shell");
}
