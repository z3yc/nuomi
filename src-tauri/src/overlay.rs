//! Win32 transparent-window overlay: global cursor tracking, alpha hit testing,
//! click-through and drag. Geometry helpers live in `overlay_logic`.

use crate::overlay_logic::{
    clamp_window_with_visible_bounds, intersects_virtual_desktop, place_window,
    point_in_normalized_rect, sample_mask, visible_bounds, visible_margins, VisibleBounds,
    WindowPoint, WindowSize, WorkArea,
};
use crate::settings::SettingsStore;
use serde::Serialize;
use std::ptr;
use std::sync::atomic::Ordering;
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, Position, WebviewWindow};
use windows_sys::Win32::Foundation::{HWND, LPARAM, POINT, RECT};
use windows_sys::Win32::Graphics::Gdi::{
    ClientToScreen, GetMonitorInfoW, MonitorFromPoint, MonitorFromWindow, MONITORINFO,
    MONITOR_DEFAULTTONEAREST, MONITOR_DEFAULTTOPRIMARY,
};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    EnumChildWindows, GetClientRect, GetCursorPos, GetSystemMetrics, GetWindowLongPtrW, IsWindow,
    IsWindowVisible, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, HWND_NOTOPMOST, HWND_TOPMOST,
    SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN, SWP_FRAMECHANGED,
    SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WS_EX_LAYERED, WS_EX_NOACTIVATE,
    WS_EX_TOOLWINDOW, WS_EX_TRANSPARENT,
};

const MASK_ALPHA_THRESHOLD: u8 = 16;
const CURSOR_POLL_MS: u64 = 33;
const PLACEMENT_MARGIN: i32 = 24;

#[derive(Default)]
struct Mask {
    width: u32,
    height: u32,
    data: Vec<u8>,
}

#[derive(Clone, Copy)]
struct DragAnchor {
    cursor_x: i32,
    cursor_y: i32,
    window_x: i32,
    window_y: i32,
}

#[derive(Default)]
pub struct OverlayState {
    mask: Mutex<Mask>,
    /// Optional clickable rectangle for the hydration reminder bubble, in
    /// normalized window coordinates. Kept separate from the pet mask so it
    /// never changes drag/walk geometry clamps.
    hit_extra: Mutex<Option<[f64; 4]>>,
    dragging: std::sync::atomic::AtomicBool,
    applied_ignore: std::sync::atomic::AtomicBool,
    drag_anchor: Mutex<Option<DragAnchor>>,
    /// Test seam used only in debug builds by `debug_set_cursor_override`.
    /// Release builds ignore this field and always read the real cursor.
    debug_cursor: Mutex<Option<(i32, i32)>>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CursorEvent {
    pub u: f64,
    pub v: f64,
    pub rel_x: i32,
    pub rel_y: i32,
    pub cursor_x: i32,
    pub cursor_y: i32,
    pub window_width: u32,
    pub window_height: u32,
}

fn to_sys_hwnd(window: &WebviewWindow) -> Result<HWND, String> {
    window
        .hwnd()
        .map(|handle| handle.0 as isize as HWND)
        .map_err(|error| format!("无法获取宠物窗口句柄：{error}"))
}

/// WebView2's transparent composition needs WS_EX_TRANSPARENT on its child
/// HWNDs. Clearing it (even when the top-level window stops being click-through)
/// makes the whole WebView surface stop rendering. Only ever set this bit on
/// children; actual pass-through is controlled on the top-level window.
unsafe fn ensure_child_transparent_style(hwnd: HWND) {
    let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    let flag = WS_EX_TRANSPARENT as isize;
    let updated = style | flag;
    if updated != style {
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, updated);
    }
}

unsafe extern "system" fn set_child_transparent(hwnd: HWND, _lparam: LPARAM) -> i32 {
    ensure_child_transparent_style(hwnd);
    1
}

unsafe fn ensure_webview_children_transparent(hwnd: HWND) {
    EnumChildWindows(hwnd, Some(set_child_transparent), 0);
}

unsafe fn set_top_level_click_through(hwnd: HWND, ignore: bool) {
    let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    let flags = (WS_EX_TRANSPARENT | WS_EX_LAYERED) as isize;
    let updated = if ignore {
        style | flags
    } else {
        style & !flags
    };
    if updated != style {
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, updated);
    }
}

/// Tauri/tao would normally toggle WS_EX_TRANSPARENT | WS_EX_LAYERED, but
/// calling its helper re-applies cached flags and drops our NOACTIVATE /
/// TOOLWINDOW bits. Toggle only the layered top-level window; WebView2 children
/// retain their transparent style so the compositor keeps drawing them.
unsafe fn apply_click_through(hwnd: HWND, ignore: bool) {
    set_top_level_click_through(hwnd, ignore);
}

fn install_overlay_styles(hwnd: HWND) {
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let additions = (WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW) as isize;
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, style | additions);
        // Make the new extended styles effective without activating the window.
        SetWindowPos(
            hwnd,
            ptr::null_mut(),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
        );
    }
}

/// Changes Z-order without going through Tauri's cached window flags, which
/// would drop the NOACTIVATE / TOOLWINDOW bits installed above.
pub fn set_topmost(window: &WebviewWindow, enabled: bool) -> Result<(), String> {
    let hwnd = to_sys_hwnd(window)?;
    let after = if enabled {
        HWND_TOPMOST
    } else {
        HWND_NOTOPMOST
    };
    let ok = unsafe {
        SetWindowPos(
            hwnd,
            after,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        )
    };
    if ok == 0 {
        Err("更新窗口置顶状态失败".into())
    } else {
        Ok(())
    }
}

/// Re-applies the non-interactive tool-window bits after Tauri changed
/// visibility or other window flags.
pub fn ensure_overlay_styles(window: &WebviewWindow) -> Result<(), String> {
    let hwnd = to_sys_hwnd(window)?;
    install_overlay_styles(hwnd);
    Ok(())
}

unsafe fn cursor_position() -> Option<POINT> {
    let mut point = POINT { x: 0, y: 0 };
    (GetCursorPos(&mut point) != 0).then_some(point)
}

fn effective_cursor(state: &OverlayState) -> Option<POINT> {
    #[cfg(debug_assertions)]
    if let Some((x, y)) = *state.debug_cursor.lock().ok()? {
        return Some(POINT { x, y });
    }
    #[cfg(not(debug_assertions))]
    let _ = state;
    unsafe { cursor_position() }
}

fn has_debug_cursor(state: &OverlayState) -> bool {
    #[cfg(debug_assertions)]
    {
        return state
            .debug_cursor
            .lock()
            .map(|cursor| cursor.is_some())
            .unwrap_or(false);
    }
    #[cfg(not(debug_assertions))]
    {
        let _ = state;
        false
    }
}

struct ClientGeometry {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

unsafe fn client_geometry(hwnd: HWND) -> Option<ClientGeometry> {
    let mut rect = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };
    if GetClientRect(hwnd, &mut rect) == 0 {
        return None;
    }
    let width = (rect.right - rect.left).max(0) as u32;
    let height = (rect.bottom - rect.top).max(0) as u32;
    if width == 0 || height == 0 {
        return None;
    }
    let mut origin = POINT { x: 0, y: 0 };
    if ClientToScreen(hwnd, &mut origin) == 0 {
        return None;
    }
    Some(ClientGeometry {
        x: origin.x,
        y: origin.y,
        width,
        height,
    })
}

fn work_area_from_monitor(monitor: isize) -> Option<WorkArea> {
    if monitor == 0 {
        return None;
    }
    unsafe {
        let mut info: MONITORINFO = std::mem::zeroed();
        info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if GetMonitorInfoW(monitor as _, &mut info) == 0 {
            return None;
        }
        Some(WorkArea {
            left: info.rcWork.left,
            top: info.rcWork.top,
            right: info.rcWork.right,
            bottom: info.rcWork.bottom,
        })
    }
}

fn primary_work_area() -> Option<WorkArea> {
    let monitor = unsafe { MonitorFromPoint(POINT { x: 0, y: 0 }, MONITOR_DEFAULTTOPRIMARY) };
    work_area_from_monitor(monitor as isize)
}

fn work_area_for_window(hwnd: HWND) -> Option<WorkArea> {
    let monitor = unsafe { MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST) };
    work_area_from_monitor(monitor as isize)
}

fn virtual_desktop() -> (i32, i32, i32, i32) {
    unsafe {
        (
            GetSystemMetrics(SM_XVIRTUALSCREEN),
            GetSystemMetrics(SM_YVIRTUALSCREEN),
            GetSystemMetrics(SM_CXVIRTUALSCREEN),
            GetSystemMetrics(SM_CYVIRTUALSCREEN),
        )
    }
}

/// Bounds of the solid artwork inside the window (physical px). If no mask has
/// been published yet, conservatively fall back to the complete window.
fn current_visible_bounds(state: &OverlayState, size: WindowSize) -> VisibleBounds {
    let fallback = VisibleBounds {
        left: 0,
        top: 0,
        right: size.width,
        bottom: size.height,
    };
    let Ok(mask) = state.mask.lock() else {
        return fallback;
    };
    visible_bounds(
        &mask.data,
        mask.width,
        mask.height,
        size.width,
        size.height,
        MASK_ALPHA_THRESHOLD,
    )
    .unwrap_or(fallback)
}

fn window_size(window: &WebviewWindow) -> Result<WindowSize, String> {
    let size = window
        .outer_size()
        .map_err(|error| format!("无法读取窗口尺寸：{error}"))?;
    Ok(WindowSize {
        width: size.width as i32,
        height: size.height as i32,
    })
}

fn initial_point(window: &WebviewWindow, store: &SettingsStore) -> Result<WindowPoint, String> {
    let size = window_size(window)?;
    let saved = store.get();
    let (vx, vy, vw, vh) = virtual_desktop();
    if let (Some(x), Some(y)) = (saved.window_x, saved.window_y) {
        let point = WindowPoint { x, y };
        if intersects_virtual_desktop(point, size, vx, vy, vx + vw, vy + vh) {
            return Ok(point);
        }
    }
    let work = primary_work_area().unwrap_or(WorkArea {
        left: 0,
        top: 0,
        right: vx + vw,
        bottom: vy + vh,
    });
    Ok(place_window(work, size, PLACEMENT_MARGIN))
}

/// Applies initial window styles, restores position, and starts cursor polling.
pub fn init_overlay(
    app: &AppHandle,
    window: &WebviewWindow,
    store: &SettingsStore,
) -> Result<(), Box<dyn std::error::Error>> {
    let hwnd = to_sys_hwnd(window)?;
    install_overlay_styles(hwnd);
    unsafe { ensure_webview_children_transparent(hwnd) };
    unsafe { apply_click_through(hwnd, true) };
    app.state::<OverlayState>()
        .applied_ignore
        .store(true, Ordering::SeqCst);
    set_topmost(window, store.get().always_on_top)?;
    let point = initial_point(window, store)?;
    window.set_position(Position::Physical(PhysicalPosition::new(point.x, point.y)))?;
    let _ = store.update_position(point.x, point.y);
    spawn_cursor_loop(app.clone(), window.clone());
    Ok(())
}

fn spawn_cursor_loop(app: AppHandle, window: WebviewWindow) {
    let Ok(handle) = window.hwnd() else {
        eprintln!("[nuomi] cannot get pet HWND for cursor loop");
        return;
    };
    let hwnd = handle.0 as isize;
    thread::spawn(move || {
        let hwnd = hwnd as HWND;
        let mut last_enforce = Instant::now();
        loop {
            thread::sleep(Duration::from_millis(CURSOR_POLL_MS));
            if app.get_webview_window("pet").is_none() || unsafe { IsWindow(hwnd) } == 0 {
                break;
            }
            let state = app.state::<OverlayState>();

            // Recover if the webview missed pointerup: release the drag on the
            // first tick where the physical left button is no longer down.
            if state.dragging.load(Ordering::SeqCst)
                && !has_debug_cursor(&state)
                && (unsafe { GetAsyncKeyState(VK_LBUTTON as i32) } as u16 & 0x8000) == 0
            {
                state.dragging.store(false, Ordering::SeqCst);
                *state.drag_anchor.lock().expect("drag anchor mutex") = None;
                if let Ok(position) = window.outer_position() {
                    let _ = app
                        .state::<SettingsStore>()
                        .update_position(position.x, position.y);
                }
            }

            if unsafe { IsWindowVisible(hwnd) } == 0 {
                continue;
            }

            let Some(cursor) = effective_cursor(&state) else {
                continue;
            };
            let Some(geometry) = (unsafe { client_geometry(hwnd) }) else {
                continue;
            };
            let rel_x = cursor.x - geometry.x;
            let rel_y = cursor.y - geometry.y;
            let u = rel_x as f64 / geometry.width as f64;
            let v = rel_y as f64 / geometry.height as f64;
            let _ = app.emit(
                "pet-cursor",
                CursorEvent {
                    u,
                    v,
                    rel_x,
                    rel_y,
                    cursor_x: cursor.x,
                    cursor_y: cursor.y,
                    window_width: geometry.width,
                    window_height: geometry.height,
                },
            );

            let dragging = state.dragging.load(Ordering::SeqCst);
            let mask_hit = state
                .mask
                .lock()
                .map(|mask| {
                    sample_mask(
                        &mask.data,
                        mask.width,
                        mask.height,
                        rel_x,
                        rel_y,
                        geometry.width,
                        geometry.height,
                        MASK_ALPHA_THRESHOLD,
                    )
                })
                .unwrap_or(false);
            let extra_hit = state
                .hit_extra
                .lock()
                .map(|rect| point_in_normalized_rect(*rect, u, v))
                .unwrap_or(false);
            let hit = dragging || mask_hit || extra_hit;
            let desired_ignore = !hit;
            let applied_ignore = state.applied_ignore.load(Ordering::SeqCst);
            if desired_ignore != applied_ignore {
                unsafe { apply_click_through(hwnd, desired_ignore) };
                if desired_ignore {
                    unsafe { ensure_webview_children_transparent(hwnd) };
                }
                state.applied_ignore.store(desired_ignore, Ordering::SeqCst);
                last_enforce = Instant::now();
            } else if desired_ignore && last_enforce.elapsed() >= Duration::from_secs(1) {
                // WebView2 can create child HWNDs after our initial pass.
                unsafe {
                    apply_click_through(hwnd, true);
                    ensure_webview_children_transparent(hwnd);
                }
                last_enforce = Instant::now();
            }
        }
    });
}

#[tauri::command]
pub fn update_hit_mask(
    state: tauri::State<'_, OverlayState>,
    width: u32,
    height: u32,
    data: Vec<u8>,
) -> Result<(), String> {
    if width == 0
        || height == 0
        || width > 512
        || height > 512
        || data.len() != (width as usize).saturating_mul(height as usize)
    {
        return Err("透明度蒙版尺寸或数据长度无效".into());
    }
    let mut mask = state.mask.lock().map_err(|_| "蒙版锁已损坏".to_string())?;
    mask.width = width;
    mask.height = height;
    mask.data = data;
    Ok(())
}

/// Makes the visible hydration reminder bubble itself clickable. Pass `None`
/// whenever that reminder is hidden. The rectangle is [left, top, right,
/// bottom] in normalized window coordinates (0..1), matching CSS pixels.
#[tauri::command]
pub fn set_click_extra_rect(
    state: tauri::State<'_, OverlayState>,
    rect: Option<[f64; 4]>,
) -> Result<(), String> {
    let sanitized = rect.and_then(|[left, top, right, bottom]| {
        if left.is_finite()
            && top.is_finite()
            && right.is_finite()
            && bottom.is_finite()
            && right > left
            && bottom > top
        {
            Some([left.max(0.0), top.max(0.0), right.min(1.0), bottom.min(1.0)])
                .filter(|[left, top, right, bottom]| right > left && bottom > top)
        } else {
            None
        }
    });
    *state
        .hit_extra
        .lock()
        .map_err(|_| "点击区域锁已损坏".to_string())? = sanitized;
    Ok(())
}

#[tauri::command]
pub fn begin_drag(app: AppHandle, state: tauri::State<'_, OverlayState>) -> Result<(), String> {
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "宠物窗口不存在".to_string())?;
    let cursor = effective_cursor(&state).ok_or_else(|| "无法读取鼠标位置".to_string())?;
    let position = window
        .outer_position()
        .map_err(|error| format!("无法读取窗口位置：{error}"))?;
    *state
        .drag_anchor
        .lock()
        .map_err(|_| "拖动锁已损坏".to_string())? = Some(DragAnchor {
        cursor_x: cursor.x,
        cursor_y: cursor.y,
        window_x: position.x,
        window_y: position.y,
    });
    state.dragging.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub fn drag_to_cursor(app: AppHandle, state: tauri::State<'_, OverlayState>) -> Result<(), String> {
    let anchor = state
        .drag_anchor
        .lock()
        .map_err(|_| "拖动锁已损坏".to_string())?
        .as_ref()
        .copied()
        .ok_or_else(|| "当前没有拖动起点".to_string())?;
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "宠物窗口不存在".to_string())?;
    let cursor = effective_cursor(&state).ok_or_else(|| "无法读取鼠标位置".to_string())?;
    let size = window_size(&window)?;
    let (vx, vy, vw, vh) = virtual_desktop();
    let desktop = WorkArea {
        left: vx,
        top: vy,
        right: vx + vw,
        bottom: vy + vh,
    };
    // Clamp the *visible pet*, not the transparent curtain. At 60% the drawn dog
    // is much narrower than the fixed 380x540 window; clamping the window made
    // it stop ~150px short of both screen edges. Let the transparent margins
    // overhang the desktop while the solid artwork stays fully on-screen.
    let bounds = current_visible_bounds(state.inner(), size);
    let target = clamp_window_with_visible_bounds(
        WindowPoint {
            x: anchor.window_x + cursor.x - anchor.cursor_x,
            y: anchor.window_y + cursor.y - anchor.cursor_y,
        },
        bounds,
        desktop,
    );
    window
        .set_position(Position::Physical(PhysicalPosition::new(
            target.x, target.y,
        )))
        .map_err(|error| format!("移动窗口失败：{error}"))
}

#[tauri::command]
pub fn end_drag(app: AppHandle, state: tauri::State<'_, OverlayState>) -> Result<(), String> {
    state.dragging.store(false, Ordering::SeqCst);
    *state
        .drag_anchor
        .lock()
        .map_err(|_| "拖动锁已损坏".to_string())? = None;
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "宠物窗口不存在".to_string())?;
    let position = window
        .outer_position()
        .map_err(|error| format!("无法读取窗口位置：{error}"))?;
    app.state::<SettingsStore>()
        .update_position(position.x, position.y)
}

pub fn reset_position_now(app: &AppHandle) -> Result<(), String> {
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "宠物窗口不存在".to_string())?;
    let size = window_size(&window)?;
    let work = primary_work_area().ok_or_else(|| "无法读取主显示器工作区".to_string())?;
    let state = app.state::<OverlayState>();
    let bounds = current_visible_bounds(state.inner(), size);
    let point = clamp_window_with_visible_bounds(
        WindowPoint {
            x: work.right - bounds.right - PLACEMENT_MARGIN,
            y: work.bottom - bounds.bottom - PLACEMENT_MARGIN,
        },
        bounds,
        work,
    );
    window
        .set_position(Position::Physical(PhysicalPosition::new(point.x, point.y)))
        .map_err(|error| format!("移动窗口失败：{error}"))?;
    state.dragging.store(false, Ordering::SeqCst);
    *state
        .drag_anchor
        .lock()
        .map_err(|_| "拖动锁已损坏".to_string())? = None;
    app.state::<SettingsStore>()
        .update_position(point.x, point.y)
}

#[tauri::command]
pub fn reset_position(app: AppHandle) -> Result<(), String> {
    reset_position_now(&app)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WalkMargins {
    pub left: i32,
    pub right: i32,
}

fn current_monitor_work_area(window: &WebviewWindow) -> Result<WorkArea, String> {
    let hwnd = to_sys_hwnd(window)?;
    work_area_for_window(hwnd)
        .or_else(primary_work_area)
        .ok_or_else(|| "无法读取显示器工作区".to_string())
}

/// Remaining horizontal work-area px on this monitor, used to pick a
/// walk direction that has room. Values never go negative.
#[tauri::command]
pub fn walk_margins(
    app: AppHandle,
    state: tauri::State<'_, OverlayState>,
) -> Result<WalkMargins, String> {
    if state.dragging.load(Ordering::SeqCst) {
        return Ok(WalkMargins { left: 0, right: 0 });
    }
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "宠物窗口不存在".to_string())?;
    let position = window
        .outer_position()
        .map_err(|error| format!("无法读取窗口位置：{error}"))?;
    let work = current_monitor_work_area(&window)?;
    let size = window_size(&window)?;
    let bounds = current_visible_bounds(state.inner(), size);
    let (left, right) = visible_margins(
        WindowPoint {
            x: position.x,
            y: position.y,
        },
        bounds,
        work,
    );
    Ok(WalkMargins { left, right })
}

/// Move the pet window by a small walking step, clamped to its current
/// monitor's work area. Position persistence is done once by `finish_walk`.
#[tauri::command]
pub fn move_pet_by(
    app: AppHandle,
    state: tauri::State<'_, OverlayState>,
    dx: f64,
) -> Result<f64, String> {
    if !dx.is_finite() {
        return Err("步行位移不是有限数值".into());
    }
    if state.dragging.load(Ordering::SeqCst) {
        return Ok(0.0);
    }
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "宠物窗口不存在".to_string())?;
    let size = window_size(&window)?;
    let position = window
        .outer_position()
        .map_err(|error| format!("无法读取窗口位置：{error}"))?;
    let work = current_monitor_work_area(&window)?;
    let bounds = current_visible_bounds(state.inner(), size);
    let target = clamp_window_with_visible_bounds(
        WindowPoint {
            x: (position.x as f64 + dx).round() as i32,
            y: position.y,
        },
        bounds,
        work,
    );
    if target.x != position.x {
        window
            .set_position(Position::Physical(PhysicalPosition::new(
                target.x, position.y,
            )))
            .map_err(|error| format!("步行移动窗口失败：{error}"))?;
    }
    Ok((target.x - position.x) as f64)
}

#[tauri::command]
pub fn finish_walk(app: AppHandle, state: tauri::State<'_, OverlayState>) -> Result<(), String> {
    if state.dragging.load(Ordering::SeqCst) {
        return Ok(());
    }
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "宠物窗口不存在".to_string())?;
    let position = window
        .outer_position()
        .map_err(|error| format!("无法读取窗口位置：{error}"))?;
    app.state::<SettingsStore>()
        .update_position(position.x, position.y)
}

#[tauri::command]
pub fn debug_set_cursor_override(
    state: tauri::State<'_, OverlayState>,
    x: Option<i32>,
    y: Option<i32>,
) -> Result<(), String> {
    if cfg!(debug_assertions) {
        let mut slot = state
            .debug_cursor
            .lock()
            .map_err(|_| "调试光标锁已损坏".to_string())?;
        *slot = match (x, y) {
            (Some(x), Some(y)) => Some((x, y)),
            _ => None,
        };
        Ok(())
    } else {
        let _ = (x, y);
        Err("仅调试版本可用".into())
    }
}

#[tauri::command]
pub fn show_context_menu(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    let pet = MenuItem::with_id(&app, "ctx-pet", "摸摸头", true, None::<&str>)
        .map_err(|error| error.to_string())?;
    let walk = MenuItem::with_id(&app, "ctx-walk", "去散步", true, None::<&str>)
        .map_err(|error| error.to_string())?;
    let extra = MenuItem::with_id(&app, "ctx-extra", "换个动作", true, None::<&str>)
        .map_err(|error| error.to_string())?;
    let settings = MenuItem::with_id(&app, "ctx-settings", "设置…", true, None::<&str>)
        .map_err(|error| error.to_string())?;
    let reset = MenuItem::with_id(&app, "ctx-reset", "回到右下角", true, None::<&str>)
        .map_err(|error| error.to_string())?;
    let quit = MenuItem::with_id(&app, "ctx-quit", "退出糯米桌宠", true, None::<&str>)
        .map_err(|error| error.to_string())?;
    let separator = PredefinedMenuItem::separator(&app).map_err(|error| error.to_string())?;
    let menu = Menu::with_items(
        &app,
        &[&pet, &walk, &extra, &settings, &reset, &separator, &quit],
    )
    .map_err(|error| error.to_string())?;
    window.popup_menu(&menu).map_err(|error| error.to_string())
}
