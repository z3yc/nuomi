#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod imports;
mod overlay;
mod overlay_logic;
mod settings;
mod tray;

use overlay::OverlayState;
use settings::{Settings, SettingsStore};
use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::menu::MenuEvent;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt as AutostartManagerExt};

fn toggle_pet_window(app: &AppHandle) {
    let Some(window) = app.get_webview_window("pet") else {
        return;
    };
    match window.is_visible() {
        Ok(true) => {
            let _ = window.hide();
        }
        _ => {
            let _ = window.show();
        }
    }
    if let Err(error) = overlay::ensure_overlay_styles(&window) {
        eprintln!("[nuomi] restore overlay styles failed: {error}");
    }
}

fn open_settings_window(app: &AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("settings") {
        window.show().map_err(|error| error.to_string())?;
        window.set_focus().map_err(|error| error.to_string())?;
        return Ok(());
    }
    WebviewWindowBuilder::new(app, "settings", WebviewUrl::App("settings.html".into()))
        .title("糯米桌宠 · 设置")
        .inner_size(480.0, 780.0)
        .min_inner_size(420.0, 600.0)
        .resizable(true)
        .center()
        .build()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[tauri::command]
async fn open_settings(app: AppHandle) -> Result<(), String> {
    open_settings_window(&app)
}

fn handle_menu_event(app: &AppHandle, id: &str) {
    match id {
        "tray-toggle" => toggle_pet_window(app),
        "tray-pet" | "ctx-pet" => send_pet_command(app, "pet"),
        "tray-walk" | "ctx-walk" => send_pet_command(app, "walk"),
        "tray-extra" | "ctx-extra" => send_pet_command(app, "extra"),
        "tray-settings" | "ctx-settings" => {
            if let Err(error) = open_settings_window(app) {
                eprintln!("[nuomi] settings window failed: {error}");
            }
        }
        "tray-reset" | "ctx-reset" => {
            if let Err(error) = overlay::reset_position_now(app) {
                eprintln!("[nuomi] reset position failed: {error}");
            }
        }
        "tray-quit" | "ctx-quit" => app.exit(0),
        _ => {}
    }
}

fn send_pet_command(app: &AppHandle, command: &str) {
    if let Some(window) = app.get_webview_window("pet") {
        if !window.is_visible().unwrap_or(false) {
            let _ = window.show();
            let _ = overlay::ensure_overlay_styles(&window);
        }
    }
    if let Err(error) = app.emit("pet-command", command) {
        eprintln!("[nuomi] pet command failed: {error}");
    }
}

#[tauri::command]
fn get_settings(store: tauri::State<'_, SettingsStore>) -> Settings {
    store.get()
}

#[tauri::command]
fn save_settings(
    app: AppHandle,
    store: tauri::State<'_, SettingsStore>,
    settings: Settings,
) -> Result<Settings, String> {
    let previous = store.get();
    let saved = store.update(settings)?;

    // Apply side effects after the JSON write. On any failure restore both the
    // startup entry and the saved file so UI state never silently diverges.
    let rollback_autostart = |want_enabled: bool| {
        let autolaunch = app.autolaunch();
        if want_enabled {
            let _ = autolaunch.enable();
        } else {
            let _ = autolaunch.disable();
        }
    };
    if saved.auto_start != previous.auto_start {
        let autolaunch = app.autolaunch();
        let result = if saved.auto_start {
            autolaunch.enable()
        } else {
            autolaunch.disable()
        };
        if let Err(error) = result {
            let _ = store.update(previous.clone());
            return Err(format!("更新开机启动失败：{error}"));
        }
    }
    if let Some(window) = app.get_webview_window("pet") {
        if let Err(error) = overlay::set_topmost(&window, saved.always_on_top) {
            if saved.auto_start != previous.auto_start {
                rollback_autostart(previous.auto_start);
            }
            let _ = store.update(previous);
            return Err(error);
        }
    }
    let _ = app.emit("pet-settings-changed", &saved);
    Ok(saved)
}

#[tauri::command]
fn report_stage_status(app: AppHandle, status: String, message: String) -> Result<(), String> {
    eprintln!("[nuomi] stage {status}: {message}");
    let path = app
        .path()
        .app_config_dir()
        .map_err(|error| error.to_string())?
        .join("stage-status.json");
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or_default();
    let payload = serde_json::json!({
        "status": status,
        "message": message,
        "timestampMs": timestamp
    });
    fs::write(
        &path,
        serde_json::to_vec_pretty(&payload).map_err(|error| error.to_string())?,
    )
    .map_err(|error| format!("写入状态文件失败：{error}"))
}

/// Opens the NSIS uninstaller that lives next to the installed application.
/// Portable copies have no uninstall.exe and get a clear explanation instead.
#[tauri::command]
fn launch_uninstaller(app: AppHandle) -> Result<(), String> {
    let executable =
        std::env::current_exe().map_err(|error| format!("无法定位当前程序：{error}"))?;
    let directory = executable
        .parent()
        .ok_or_else(|| "无法定位当前程序所在目录。".to_string())?;
    let uninstaller = directory.join("uninstall.exe");
    if !uninstaller.is_file() {
        return Err("当前是便携免安装版（找不到 uninstall.exe）。\n\
             便携版直接删除解压后的文件夹即可；只有安装版可以使用这个按钮卸载。"
            .into());
    }
    std::process::Command::new(&uninstaller)
        .current_dir(directory)
        .spawn()
        .map_err(|error| format!("无法启动卸载程序：{error}"))?;
    // Close the pet shortly after the uninstaller has opened, so its files are
    // no longer in use and its confirmation dialog can finish the removal.
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(450));
        handle.exit(0);
    });
    Ok(())
}

fn main() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("pet") {
                let _ = window.show();
                let _ = overlay::ensure_overlay_styles(&window);
            }
        }))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .manage(OverlayState::default())
        .setup(|app| {
            let config_dir = app.path().app_config_dir()?;
            let store = SettingsStore::load(config_dir.join("settings.json"));
            app.manage(store.clone());

            let window = app
                .get_webview_window("pet")
                .ok_or("pet window was not created")?;
            overlay::init_overlay(app.handle(), &window, &store)?;
            tray::build_tray(app.handle())?;
            Ok(())
        })
        .on_menu_event(|app, event: MenuEvent| {
            handle_menu_event(app, event.id().as_ref());
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            open_settings,
            report_stage_status,
            overlay::update_hit_mask,
            overlay::set_click_extra_rect,
            overlay::begin_drag,
            overlay::drag_to_cursor,
            overlay::end_drag,
            overlay::reset_position,
            overlay::walk_margins,
            overlay::move_pet_by,
            overlay::finish_walk,
            overlay::show_context_menu,
            overlay::debug_set_cursor_override,
            imports::import_skin_package,
            imports::list_imported_skins,
            imports::get_imported_skin_manifest,
            imports::remove_imported_skin,
            launch_uninstaller,
        ]);

    builder
        .run(tauri::generate_context!())
        .expect("error while running Nuomi desktop pet");
}
