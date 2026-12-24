use serde::{Deserialize, Serialize};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

pub const SUPPORTED_SKINS: [&str; 1] = ["haru-sample"];
pub const DEFAULT_SKIN: &str = "haru-sample";
pub const MIN_SCALE: f64 = 0.6;
pub const MAX_SCALE: f64 = 1.4;

fn default_scale() -> f64 {
    1.0
}

fn default_always_on_top() -> bool {
    true
}

fn default_skin() -> String {
    DEFAULT_SKIN.to_string()
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub scale: f64,
    pub always_on_top: bool,
    pub auto_start: bool,
    pub debug: bool,
    pub skin_id: String,
    pub window_x: Option<i32>,
    pub window_y: Option<i32>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            scale: default_scale(),
            always_on_top: default_always_on_top(),
            auto_start: false,
            debug: false,
            skin_id: default_skin(),
            window_x: None,
            window_y: None,
        }
    }
}

impl Settings {
    /// Sanitizes untrusted JSON or form values without throwing. Position is
    /// kept separately because it is written by the drag controller.
    pub fn sanitize(&mut self) {
        if !self.scale.is_finite() {
            self.scale = default_scale();
        }
        self.scale = self.scale.clamp(MIN_SCALE, MAX_SCALE);
        if !SUPPORTED_SKINS.contains(&self.skin_id.as_str()) {
            self.skin_id = default_skin();
        }
    }
}

#[derive(Clone)]
pub struct SettingsStore {
    path: PathBuf,
    current: Arc<Mutex<Settings>>,
}

impl SettingsStore {
    pub fn load(path: impl Into<PathBuf>) -> Self {
        let path = path.into();
        let mut settings = fs::read_to_string(&path)
            .ok()
            .and_then(|text| serde_json::from_str::<Settings>(&text).ok())
            .unwrap_or_default();
        settings.sanitize();
        Self {
            path,
            current: Arc::new(Mutex::new(settings)),
        }
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    pub fn get(&self) -> Settings {
        self.current.lock().expect("settings mutex poisoned").clone()
    }

    pub fn update(&self, mut next: Settings) -> Result<Settings, String> {
        let mut guard = self.current.lock().map_err(|_| "设置锁已损坏".to_string())?;
        next.window_x = guard.window_x;
        next.window_y = guard.window_y;
        next.sanitize();
        write_settings_file(&self.path, &next).map_err(|error| format!("保存设置失败：{error}"))?;
        *guard = next.clone();
        Ok(next)
    }

    pub fn update_position(&self, x: i32, y: i32) -> Result<(), String> {
        let mut guard = self.current.lock().map_err(|_| "设置锁已损坏".to_string())?;
        let previous = guard.clone();
        guard.window_x = Some(x);
        guard.window_y = Some(y);
        if let Err(error) = write_settings_file(&self.path, &guard) {
            *guard = previous;
            return Err(format!("保存位置失败：{error}"));
        }
        Ok(())
    }
}

fn write_settings_file(path: &Path, settings: &Settings) -> io::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let temp = path.with_extension("json.tmp");
    let bytes = serde_json::to_vec_pretty(settings)
        .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))?;
    fs::write(&temp, bytes)?;
    if let Err(error) = fs::rename(&temp, path) {
        let _ = fs::remove_file(&temp);
        return Err(error);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_settings_path(label: &str) -> PathBuf {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock")
            .as_nanos();
        std::env::temp_dir()
            .join(format!("nuomi-pet-test-{label}-{nonce}-{}", std::process::id()))
            .join("settings.json")
    }

    #[test]
    fn missing_file_yields_defaults() {
        let path = temp_settings_path("missing");
        let store = SettingsStore::load(&path);
        let s = store.get();
        assert_eq!(s.scale, 1.0);
        assert_eq!(s.skin_id, "haru-sample");
        assert!(s.always_on_top);
        assert_eq!(s.window_x, None);
    }

    #[test]
    fn invalid_json_and_partial_json_are_tolerated() {
        let path = temp_settings_path("bad-json");
        fs::create_dir_all(path.parent().expect("parent")).expect("mkdir");
        fs::write(&path, b"{not-json").expect("write");
        assert_eq!(SettingsStore::load(&path).get(), Settings::default());

        fs::write(&path, br#"{"scale":0.9,"debug":true}"#).expect("write");
        let s = SettingsStore::load(&path).get();
        assert_eq!(s.scale, 0.9);
        assert!(s.debug);
        assert_eq!(s.skin_id, DEFAULT_SKIN);
    }

    #[test]
    fn update_sanitizes_and_round_trips_to_disk() {
        let path = temp_settings_path("roundtrip");
        let store = SettingsStore::load(&path);
        let saved = store
            .update(Settings {
                scale: 99.0,
                always_on_top: false,
                auto_start: true,
                debug: true,
                skin_id: "not-installed".into(),
                window_x: None,
                window_y: None,
            })
            .expect("save");
        assert_eq!(saved.scale, MAX_SCALE);
        assert_eq!(saved.skin_id, DEFAULT_SKIN);
        assert_eq!(SettingsStore::load(&path).get(), saved);
        // A second save must also replace the existing destination on Windows.
        let mut second = saved.clone();
        second.scale = 0.8;
        store.update(second).expect("second save");
        assert_eq!(SettingsStore::load(&path).get().scale, 0.8);
        let _ = fs::remove_dir_all(path.parent().expect("parent"));
    }

    #[test]
    fn update_position_survives_settings_updates() {
        let path = temp_settings_path("position");
        let store = SettingsStore::load(&path);
        store.update_position(120, 240).expect("position");
        let mut changed = store.get();
        changed.debug = true;
        changed.window_x = None;
        changed.window_y = None;
        let saved = store.update(changed).expect("update");
        assert_eq!((saved.window_x, saved.window_y), (Some(120), Some(240)));
        let reloaded = SettingsStore::load(&path).get();
        assert_eq!((reloaded.window_x, reloaded.window_y), (Some(120), Some(240)));
        assert!(reloaded.debug);
        let _ = fs::remove_dir_all(path.parent().expect("parent"));
    }

    #[test]
    fn non_finite_scale_falls_back_to_default() {
        let mut s = Settings::default();
        s.scale = f64::NAN;
        s.sanitize();
        assert_eq!(s.scale, 1.0);
    }
}

