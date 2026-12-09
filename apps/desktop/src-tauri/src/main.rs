#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(windows)]
mod agent_process;
pub mod host;
mod presentation;
#[cfg(test)]
mod tests;
mod transport;
use tauri::Manager;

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
    let plan = host
        .restore_plan(&display, revision, focus_id.as_deref(), witness.as_ref())
        .map_err(|_| "Plan unavailable")?;
    host.subscribe(delivery);
    Ok(plan)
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

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            scene_projection,
            scene_restore_plan,
            scene_presentation,
            scene_ground
        ])
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .setup(|app| {
            let mut host = host::SceneHost::open(
                &app.path().app_local_data_dir()?,
                &app.path().resource_dir()?.join("controller"),
            )?;
            if let Some(window) = app.get_webview_window("main") {
                let size = window.inner_size()?;
                host.viewport(size.width > 0 && size.height > 0);
                host.focus(window.is_focused()?);
            }
            app.manage(host.view_clock());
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
            host.observe_window_change(generation);
            match event {
                tauri::WindowEvent::Focused(focused) => host.focus(*focused),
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
