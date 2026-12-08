#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

pub mod host;
#[cfg(test)]
mod tests;
mod transport;
use tauri::Manager;

fn main() {
    tauri::Builder::default()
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
            let Ok(mut host) = state.lock() else { return };
            match event {
                tauri::WindowEvent::Focused(focused) => host.focus(*focused),
                tauri::WindowEvent::Resized(size) => {
                    host.viewport(size.width > 0 && size.height > 0)
                }
                tauri::WindowEvent::Destroyed => host.close_turn(),
                _ => {}
            }
        })
        .run(tauri::generate_context!())
        .expect("failed to start the DyUI desktop shell");
}
