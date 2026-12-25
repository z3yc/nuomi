//! System tray for the pet. Menu handling is shared with the pet context menu.

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, TrayIconBuilder, TrayIconEvent};
use tauri::AppHandle;

pub fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let toggle = MenuItem::with_id(app, "tray-toggle", "显示 / 隐藏", true, None::<&str>)?;
    let pet = MenuItem::with_id(app, "tray-pet", "摸摸头", true, None::<&str>)?;
    let walk = MenuItem::with_id(app, "tray-walk", "去散步", true, None::<&str>)?;
    let extra = MenuItem::with_id(app, "tray-extra", "换个动作", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "tray-settings", "设置…", true, None::<&str>)?;
    let reset = MenuItem::with_id(app, "tray-reset", "回到右下角", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "tray-quit", "退出糯米桌宠", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &toggle, &pet, &walk, &extra, &settings, &reset, &separator, &quit,
        ],
    )?;
    let icon = app
        .default_window_icon()
        .cloned()
        .ok_or_else(|| tauri::Error::AssetNotFound("default window icon".into()))?;

    TrayIconBuilder::with_id("nuomi-tray")
        .icon(icon)
        .tooltip("糯米桌宠")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| {
            crate::handle_menu_event(app, event.id().as_ref());
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::DoubleClick {
                button: MouseButton::Left,
                ..
            } = event
            {
                crate::toggle_pet_window(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}
