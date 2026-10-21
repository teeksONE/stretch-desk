use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

fn close_warning(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("warning") {
        let _ = w.close();
    }
}

fn restore_main(app: &tauri::AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
    }
}

// Tray-initiated restore. Refuses while a break overlay is up: the main window
// is hidden during breaks precisely so Stop can't bypass the anti-skip lockout,
// and the tray must not reopen that loophole. Instead, refocus the break.
fn restore_main_from_tray(app: &tauri::AppHandle) {
    if let Some(break_window) = app.get_webview_window("break") {
        let _ = break_window.set_focus();
        return;
    }
    restore_main(app);
}

// Returns the (x, y, w, h) of the monitor the cursor is currently on,
// in logical pixels. Falls back to the primary monitor, then to 1080p at origin.
fn active_monitor_bounds(app: &tauri::AppHandle) -> (f64, f64, f64, f64) {
    let cursor = app.cursor_position().ok();
    let monitor = cursor
        .and_then(|c| {
            app.available_monitors().ok().and_then(|monitors| {
                monitors.into_iter().find(|m| {
                    let mp = m.position();
                    let ms = m.size();
                    c.x >= mp.x as f64
                        && c.x < mp.x as f64 + ms.width as f64
                        && c.y >= mp.y as f64
                        && c.y < mp.y as f64 + ms.height as f64
                })
            })
        })
        .or_else(|| app.primary_monitor().ok().flatten());

    match monitor {
        Some(m) => {
            let pos = m.position();
            let size = m.size();
            let scale = m.scale_factor();
            (
                pos.x as f64 / scale,
                pos.y as f64 / scale,
                size.width as f64 / scale,
                size.height as f64 / scale,
            )
        }
        None => (0.0, 0.0, 1920.0, 1080.0),
    }
}

#[tauri::command]
async fn show_break_overlay(
    app: tauri::AppHandle,
    exercise_id: String,
    duration: u32,
) -> Result<(), String> {
    close_warning(&app);

    if let Some(existing) = app.get_webview_window("break") {
        let _ = existing.close();
    }

    // Hide the main timer window so the overlay's lockout can't be bypassed
    // by hitting Stop on the still-visible main window.
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.hide();
    }

    // Cover the active monitor without using macOS native fullscreen, which
    // creates a new Space and can produce a system sound when triggered from
    // inside Mission Control.
    let (x, y, w, h) = active_monitor_bounds(&app);

    let url = format!("index.html#/break/{}?duration={}", exercise_id, duration);
    let window = WebviewWindowBuilder::new(&app, "break", WebviewUrl::App(url.into()))
        .title("Break Time")
        .inner_size(w, h)
        .position(x, y)
        .always_on_top(true)
        .decorations(false)
        .resizable(false)
        .skip_taskbar(true)
        .focused(true)
        .build()
        .map_err(|e| e.to_string())?;

    let _ = window.set_focus();
    Ok(())
}

#[tauri::command]
async fn dismiss_break(app: tauri::AppHandle) -> Result<(), String> {
    // Used when the user clicks Stop on the main timer.
    // Closes the break and warning windows without signaling completion.
    close_warning(&app);
    if let Some(w) = app.get_webview_window("break") {
        w.close().map_err(|e| e.to_string())?;
    }
    restore_main(&app);
    Ok(())
}

#[tauri::command]
async fn finish_break(app: tauri::AppHandle, completed: bool) -> Result<(), String> {
    // Called when the user completes or skips a break.
    // Closes the break window AND notifies the main window
    // so the timer store can log the break and return to idle.
    // `completed` is true on Done, false on Skip.
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.emit("break-finished", completed);
    }
    if let Some(w) = app.get_webview_window("break") {
        w.close().map_err(|e| e.to_string())?;
    }
    restore_main(&app);
    Ok(())
}

#[tauri::command]
async fn show_warning_pill(app: tauri::AppHandle, seconds: u32) -> Result<(), String> {
    if let Some(existing) = app.get_webview_window("warning") {
        let _ = existing.close();
    }

    let width: f64 = 240.0;
    let height: f64 = 72.0;
    let margin: f64 = 24.0;

    let (x, y) = match app.primary_monitor().map_err(|e| e.to_string())? {
        Some(m) => {
            let size = m.size();
            let scale = m.scale_factor();
            let logical_w = (size.width as f64) / scale;
            (logical_w - width - margin, margin)
        }
        None => (1000.0, margin),
    };

    let url = format!("index.html#/warning?seconds={}", seconds);
    let _window = WebviewWindowBuilder::new(&app, "warning", WebviewUrl::App(url.into()))
        .title("Heads up")
        .inner_size(width, height)
        .position(x, y)
        .always_on_top(true)
        .decorations(false)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .build()
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
async fn close_warning_pill(app: tauri::AppHandle) -> Result<(), String> {
    close_warning(&app);
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .invoke_handler(tauri::generate_handler![
            show_break_overlay,
            dismiss_break,
            finish_break,
            show_warning_pill,
            close_warning_pill
        ])
        .setup(|app| {
            // Menu-bar tray: the app is meant to live in the background and keep
            // the timer running, so it stays resident even when the main window
            // is closed. Left-click reopens the timer; the menu offers Show/Quit.
            let show = MenuItem::with_id(app, "show", "Open Stretch Desk", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;

            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Stretch Desk")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => restore_main_from_tray(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        restore_main_from_tray(tray.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing the main window hides it to the tray instead of quitting,
            // so the work/break timer keeps running in the background.
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
