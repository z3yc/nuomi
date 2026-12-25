//! User-imported sprite pets.
//!
//! Accepted `.zip` packages (chosen in the settings webview, bytes passed here):
//!  1. Nuomi animation pack: `manifest.json` (our version 1/2 schema with explicit
//!     `roles`) plus its WebP/PNG atlases.
//!  2. Petdex / Codex pet pack: `pet.json` + `spritesheet.webp|png` in the
//!     standard 8-column × 9/11-row 192×208 atlas format.
//! The stored copy lives in `<app_config_dir>/imports/<id>/`; JSON is served to
//! the renderer with sheet paths replaced by data URLs.

use base64::Engine as _;
use serde::Serialize;
use serde_json::{json, Map, Value};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

const MAX_ZIP_BYTES: usize = 40 * 1024 * 1024;
const MAX_ENTRY_BYTES: u64 = 30 * 1024 * 1024;
const MAX_TOTAL_BYTES: u64 = 90 * 1024 * 1024;
const MAX_ENTRIES: usize = 200;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportedSkinInfo {
    pub id: String,
    pub name: String,
    pub description: String,
}

fn imports_root(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("无法定位应用配置目录：{error}"))?
        .join("imports");
    fs::create_dir_all(&dir).map_err(|error| format!("无法创建导入目录：{error}"))?;
    Ok(dir)
}

fn safe_id(id: &str) -> Result<(), String> {
    if id.starts_with("imported-")
        && id.len() <= 64
        && id.chars().all(|ch| ch.is_ascii_alphanumeric() || ch == '-')
    {
        Ok(())
    } else {
        Err("导入皮肤 ID 无效".into())
    }
}

fn fnv1a(bytes: &[u8]) -> u64 {
    let mut hash = 0xcbf2_9ce4_8422_2325u64;
    for byte in bytes {
        hash ^= *byte as u64;
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}

fn normalize_zip_name(raw: &str) -> Option<String> {
    let replaced = raw.replace('\\', "/");
    let trimmed = replaced.trim_start_matches("./");
    if trimmed.is_empty() || trimmed.starts_with('/') || trimmed.contains('\0') {
        return None;
    }
    if trimmed
        .split('/')
        .any(|segment| segment == ".." || segment.is_empty())
    {
        return None;
    }
    Some(trimmed.to_string())
}

fn read_zip(bytes: &[u8]) -> Result<HashMap<String, Vec<u8>>, String> {
    let mut archive = zip::ZipArchive::new(Cursor::new(bytes))
        .map_err(|_| "无法读取 .zip，请确认它是完整的压缩包。".to_string())?;
    if archive.len() > MAX_ENTRIES {
        return Err(format!("压缩包文件过多（最多 {MAX_ENTRIES} 个）。"));
    }
    let mut files = HashMap::new();
    let mut total = 0u64;
    for index in 0..archive.len() {
        let mut entry = archive
            .by_index(index)
            .map_err(|error| format!("读取压缩项失败：{error}"))?;
        if entry.is_dir() {
            continue;
        }
        let raw_name = entry.name().to_string();
        let Some(name) = normalize_zip_name(&raw_name) else {
            continue;
        };
        if name.starts_with("__MACOSX/") || name.ends_with("/.DS_Store") {
            continue;
        }
        if entry.size() > MAX_ENTRY_BYTES {
            return Err("压缩包内的单个文件过大（上限 30MB）。".into());
        }
        let mut data = Vec::new();
        entry
            .by_ref()
            .take(MAX_ENTRY_BYTES + 1)
            .read_to_end(&mut data)
            .map_err(|error| format!("读取压缩项失败：{error}"))?;
        if data.len() as u64 > MAX_ENTRY_BYTES {
            return Err("压缩包内的单个文件解压后过大。".into());
        }
        total += data.len() as u64;
        if total > MAX_TOTAL_BYTES {
            return Err("压缩包解压后的总大小过大（上限 90MB）。".into());
        }
        files.insert(name, data);
    }
    Ok(files)
}

fn find_by_basename<'a>(files: &'a HashMap<String, Vec<u8>>, basename: &str) -> Option<&'a str> {
    files
        .keys()
        .filter(|path| path.rsplit('/').next() == Some(basename))
        .min_by_key(|path| path.matches('/').count())
        .map(String::as_str)
}

fn parent_prefix(path: &str) -> String {
    path.rsplit_once('/')
        .map(|(prefix, _)| format!("{prefix}/"))
        .unwrap_or_default()
}

fn text_field(value: &Value, key: &str) -> String {
    value
        .get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|text| !text.is_empty())
        .unwrap_or_default()
        .chars()
        .take(180)
        .collect()
}

fn file_stem(file_name: &str) -> String {
    Path::new(file_name)
        .file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or("imported-pet")
        .trim()
        .chars()
        .take(60)
        .collect()
}

fn validate_positive_number(value: &Value, field: &str) -> Result<f64, String> {
    value
        .as_f64()
        .filter(|number| number.is_finite() && *number > 0.0)
        .ok_or_else(|| format!("manifest.json 的 {field} 必须是正数。"))
}

/// Validates a Nuomi manifest and returns the list of sheet basenames to store.
fn validate_custom_manifest(
    manifest: &mut Value,
    prefix: &str,
    files: &HashMap<String, Vec<u8>>,
    fallback_name: &str,
) -> Result<Vec<String>, String> {
    let version = manifest
        .get("version")
        .and_then(Value::as_u64)
        .ok_or("manifest.json 缺少 version（仅支持 1 或 2）。")?;
    if version != 1 && version != 2 {
        return Err("manifest.json 的 version 必须是 1 或 2。".into());
    }
    let canvas_ok = manifest
        .get("canvas")
        .and_then(Value::as_array)
        .map(|canvas| {
            canvas.len() == 2
                && canvas
                    .iter()
                    .all(|v| v.as_u64().map(|n| n > 0 && n <= 4096).unwrap_or(false))
        })
        .unwrap_or(false);
    if !canvas_ok {
        return Err("manifest.json 的 canvas 必须是两个正数（例如 [192, 208]）。".into());
    }
    let animations = manifest
        .get("animations")
        .and_then(Value::as_object)
        .ok_or("manifest.json 缺少 animations 对象。")?;
    if animations.is_empty() || animations.len() > 64 {
        return Err("manifest.json 的 animations 数量应为 1–64 个。".into());
    }
    let mut sheets = HashSet::new();
    for (key, animation) in animations {
        let object = animation
            .as_object()
            .ok_or_else(|| format!("animations.{key} 必须是对象。"))?;
        let frames = object
            .get("frames")
            .and_then(Value::as_u64)
            .filter(|frames| (1..=256).contains(frames))
            .ok_or_else(|| format!("animations.{key}.frames 应为 1–256 的整数。"))?;
        let frame_width = object
            .get("frameWidth")
            .and_then(Value::as_u64)
            .filter(|value| (1..=2048).contains(value))
            .ok_or_else(|| format!("animations.{key}.frameWidth 应为 1–2048。"))?;
        let frame_height = object
            .get("frameHeight")
            .and_then(Value::as_u64)
            .filter(|value| (1..=2048).contains(value))
            .ok_or_else(|| format!("animations.{key}.frameHeight 应为 1–2048。"))?;
        let _ = (frame_width, frame_height);
        let columns = object
            .get("columns")
            .and_then(Value::as_u64)
            .filter(|value| (1..=256).contains(value))
            .ok_or_else(|| format!("animations.{key}.columns 应为 1–256 的整数。"))?;
        let durations = object
            .get("durations")
            .and_then(Value::as_array)
            .ok_or_else(|| format!("animations.{key}.durations 必须是数组。"))?;
        if durations.len() as u64 != frames {
            return Err(format!(
                "animations.{key}.durations 的长度必须等于 frames（{frames}）。"
            ));
        }
        let total_ms: f64 = durations
            .iter()
            .map(|duration| validate_positive_number(duration, "durations[]"))
            .collect::<Result<Vec<_>, _>>()?
            .into_iter()
            .sum();
        if !(total_ms > 0.0 && total_ms <= 600_000.0) {
            return Err(format!("animations.{key}.durations 总时长不合理。"));
        }
        let sheet = object
            .get("sheet")
            .and_then(Value::as_str)
            .ok_or_else(|| format!("animations.{key}.sheet 必须是文件名。"))?;
        let lower = sheet.to_ascii_lowercase();
        if sheet.contains('/')
            || sheet.contains('\\')
            || sheet.contains("..")
            || !(lower.ends_with(".webp") || lower.ends_with(".png"))
        {
            return Err(format!(
                "animations.{key}.sheet 只支持同目录下的 .webp / .png 文件名。"
            ));
        }
        let zip_path = format!("{prefix}{sheet}");
        if !files.contains_key(&zip_path) {
            return Err(format!("manifest.json 引用的图集 {sheet} 不在 zip 中。"));
        }
        sheets.insert(sheet.to_string());
    }
    let roles = manifest
        .get("roles")
        .and_then(Value::as_object)
        .ok_or("糯米动画包需要在 manifest.json 中提供 roles（至少包含 idle 与 walkRight）。")?;
    for required in ["idle", "walkRight"] {
        let role = roles
            .get(required)
            .and_then(Value::as_str)
            .ok_or_else(|| format!("roles.{required} 必须指向一个动画。"))?;
        if !animations.contains_key(role) {
            return Err(format!("roles.{required} 指向不存在的动画：{role}。"));
        }
    }
    for key in ["walkLeft", "pet", "reaction", "drag", "idleVariety"] {
        if let Some(role) = roles.get(key).and_then(Value::as_str) {
            if !animations.contains_key(role) {
                return Err(format!("roles.{key} 指向不存在的动画：{role}。"));
            }
        }
    }
    if let Some(mirror) = roles.get("petMirror") {
        if !mirror.is_boolean() {
            return Err("roles.petMirror 必须是 true 或 false。".into());
        }
    }
    let current_name = text_field(manifest, "name");
    let name = if current_name.is_empty() {
        fallback_name.to_string()
    } else {
        current_name
    };
    let description = text_field(manifest, "description");
    let description = if description.is_empty() {
        "用户导入的糯米逐帧动画小狗".to_string()
    } else {
        description
    };
    let Some(object) = manifest.as_object_mut() else {
        return Err("manifest.json 根节点必须是对象。".into());
    };
    object.insert("name".into(), Value::String(name));
    object.insert("description".into(), Value::String(description));
    let mut list: Vec<String> = sheets.into_iter().collect();
    list.sort();
    Ok(list)
}

/// Convert a Petdex/Codex pet package into our role-based manifest.
fn petdex_manifest(
    pet: &Value,
    sheet_name: &str,
    width: u32,
    height: u32,
    fallback_name: &str,
) -> Result<Value, String> {
    if width != 192 * 8 || height < 208 * 7 || height % 208 != 0 {
        return Err(format!(
            "Petdex 图集尺寸应为 1536px 宽、192×208 单元（8列、至少7行）；实际为 {width}×{height}。"
        ));
    }
    let name = {
        let candidate = [text_field(pet, "displayName"), text_field(pet, "name")];
        candidate
            .into_iter()
            .find(|text| !text.is_empty())
            .unwrap_or_else(|| fallback_name.to_string())
    };
    let description = text_field(pet, "description");
    let description = if description.is_empty() {
        "从 Petdex / Codex 宠物包导入的逐帧动画小狗".to_string()
    } else {
        description
    };

    let states: [(&str, u64, usize, f64, bool); 6] = [
        ("idle", 0, 6, 1100.0, true),
        ("run-right", 1, 8, 1060.0, true),
        ("run-left", 2, 8, 1060.0, true),
        ("wave", 3, 4, 700.0, false),
        ("jump", 4, 5, 840.0, false),
        ("waiting", 6, 6, 1010.0, false),
    ];
    let mut animations = Map::new();
    for (key, row, frames, duration, looping) in states {
        animations.insert(
            key.to_string(),
            json!({
                "sheet": sheet_name,
                "frames": frames,
                "frameWidth": 192,
                "frameHeight": 208,
                "columns": 8,
                "rowOffset": row,
                "durations": vec![duration / frames as f64; frames],
                "loop": looping
            }),
        );
    }
    Ok(json!({
        "version": 2,
        "name": name,
        "description": description,
        "canvas": [192, 208],
        "source": {
            "provider": "Petdex / Codex import",
            "modified": "trimmed to rows 0..6 on import; pixels unchanged; standard Petdex durations"
        },
        "roles": {
            "idle": "idle", "walkRight": "run-right", "walkLeft": "run-left",
            "pet": "wave", "petMirror": false, "reaction": "jump", "idleVariety": "waiting"
        },
        "animations": Value::Object(animations)
    }))
}

struct PreparedPackage {
    manifest: Value,
    sheets: Vec<(String, Vec<u8>)>,
}

fn prepare_package(
    files: HashMap<String, Vec<u8>>,
    file_name: &str,
) -> Result<PreparedPackage, String> {
    let fallback = file_stem(file_name);
    if let Some(manifest_path) = find_by_basename(&files, "manifest.json") {
        let manifest_path = manifest_path.to_string();
        let prefix = parent_prefix(&manifest_path);
        let mut manifest: Value = serde_json::from_slice(&files[&manifest_path])
            .map_err(|error| format!("manifest.json 不是有效 JSON：{error}"))?;
        let sheet_names = validate_custom_manifest(&mut manifest, &prefix, &files, &fallback)?;
        let mut sheets = Vec::new();
        for sheet in sheet_names {
            let zip_path = format!("{prefix}{sheet}");
            let data = files
                .get(&zip_path)
                .ok_or_else(|| format!("缺少图集：{sheet}"))?
                .clone();
            sheets.push((sheet, data));
        }
        return Ok(PreparedPackage { manifest, sheets });
    }
    let Some(pet_path) = find_by_basename(&files, "pet.json") else {
        return Err("这个 zip 里没有 manifest.json 或 pet.json。\n只支持：① Petdex/Codex 宠物包（pet.json + spritesheet.webp/.png）；② 糯米动画包（manifest.json + 图集）。不支持 Live2D/.moc3、PSD、视频、GIF、单张图片。".into());
    };
    let pet_path = pet_path.to_string();
    let prefix = parent_prefix(&pet_path);
    let pet: Value = serde_json::from_slice(&files[&pet_path])
        .map_err(|error| format!("pet.json 不是有效 JSON：{error}"))?;
    let sheet_candidates = ["spritesheet.webp", "spritesheet.png"];
    let (sheet_file, sheet_bytes) = sheet_candidates
        .iter()
        .find_map(|name| {
            let path = format!("{prefix}{name}");
            files
                .get(&path)
                .map(|bytes| ((*name).to_string(), bytes.clone()))
        })
        .ok_or("Petdex 宠物包需要 pet.json 和同目录下的 spritesheet.webp 或 spritesheet.png。")?;
    let image = image::load_from_memory(&sheet_bytes)
        .map_err(|_| "无法解码 spritesheet 图片，请确认它是有效的 WebP 或 PNG。".to_string())?;
    let extension = if sheet_file.ends_with(".png") {
        "png"
    } else {
        "webp"
    };
    let sheet_name = format!("sheet.{extension}");
    let manifest = petdex_manifest(&pet, &sheet_name, image.width(), image.height(), &fallback)?;
    Ok(PreparedPackage {
        manifest,
        sheets: vec![(sheet_name, sheet_bytes)],
    })
}

fn package_info(manifest: &Value) -> (String, String) {
    let name = text_field(manifest, "name");
    let name = if name.is_empty() {
        "导入的动画小狗".to_string()
    } else {
        name
    };
    let description = text_field(manifest, "description");
    let description = if description.is_empty() {
        "用户导入的糯米逐帧动画小狗".to_string()
    } else {
        description
    };
    (name, description)
}

fn unique_import_id(root: &Path, bytes: &[u8]) -> String {
    let hash = fnv1a(bytes) & 0xffff_ffff;
    let base = format!("imported-{hash:08x}");
    let mut candidate = base.clone();
    let mut counter = 2u32;
    while root.join(&candidate).exists() {
        candidate = format!("{base}-{counter}");
        counter += 1;
    }
    candidate
}

#[tauri::command]
pub fn import_skin_package(
    app: AppHandle,
    file_name: String,
    data_base64: String,
) -> Result<ImportedSkinInfo, String> {
    if !file_name.to_ascii_lowercase().ends_with(".zip") {
        return Err("只支持 .zip 动画包。\n可导入 Petdex/Codex 宠物包（pet.json + spritesheet.webp/.png），或糯米动画包（manifest.json + 图集 WebP/PNG）。\n不支持 Live2D .moc3/.model3.json、PSD、视频、GIF 或单张图片。".into());
    }
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data_base64.as_bytes())
        .map_err(|_| "导入数据解码失败，请重新选择 zip 文件。".to_string())?;
    if bytes.len() > MAX_ZIP_BYTES {
        return Err("zip 文件过大（上限 40MB）。".into());
    }
    let files = read_zip(&bytes)?;
    let prepared = prepare_package(files, &file_name)?;
    let root = imports_root(&app)?;
    let id = unique_import_id(&root, &bytes);
    let destination = root.join(&id);
    let temp = root.join(format!(".tmp-{id}"));
    if temp.exists() {
        let _ = fs::remove_dir_all(&temp);
    }
    fs::create_dir_all(&temp).map_err(|error| format!("无法创建导入皮肤目录：{error}"))?;
    let result = (|| -> Result<(), String> {
        let manifest_text = serde_json::to_vec_pretty(&prepared.manifest)
            .map_err(|error| format!("无法保存 manifest：{error}"))?;
        fs::write(temp.join("manifest.json"), manifest_text)
            .map_err(|error| format!("写入 manifest.json 失败：{error}"))?;
        for (name, sheet_bytes) in &prepared.sheets {
            if name.contains('/') || name.contains('\\') || name.contains("..") {
                return Err("图集文件名无效".into());
            }
            fs::write(temp.join(name), sheet_bytes)
                .map_err(|error| format!("写入图集 {name} 失败：{error}"))?;
        }
        Ok(())
    })();
    if let Err(error) = result {
        let _ = fs::remove_dir_all(&temp);
        return Err(error);
    }
    fs::rename(&temp, &destination).map_err(|error| {
        let _ = fs::remove_dir_all(&temp);
        format!("保存导入皮肤失败：{error}")
    })?;
    let (name, description) = package_info(&prepared.manifest);
    Ok(ImportedSkinInfo {
        id,
        name,
        description,
    })
}

#[tauri::command]
pub fn list_imported_skins(app: AppHandle) -> Result<Vec<ImportedSkinInfo>, String> {
    let root = imports_root(&app)?;
    let mut result = Vec::new();
    let entries = fs::read_dir(&root).map_err(|error| format!("读取导入皮肤失败：{error}"))?;
    for entry in entries.flatten() {
        let name = entry.file_name();
        let Some(id) = name.to_str() else { continue };
        if safe_id(id).is_err() || !entry.path().is_dir() {
            continue;
        }
        let Ok(text) = fs::read_to_string(entry.path().join("manifest.json")) else {
            continue;
        };
        let Ok(manifest) = serde_json::from_str::<Value>(&text) else {
            continue;
        };
        let (name, description) = package_info(&manifest);
        result.push(ImportedSkinInfo {
            id: id.to_string(),
            name,
            description,
        });
    }
    result.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(result)
}

#[tauri::command]
pub fn get_imported_skin_manifest(app: AppHandle, id: String) -> Result<Value, String> {
    safe_id(&id)?;
    let root = imports_root(&app)?;
    let directory = root.join(&id);
    let text = fs::read_to_string(directory.join("manifest.json"))
        .map_err(|_| "找不到这个导入皮肤，可能已被删除。".to_string())?;
    let mut manifest: Value =
        serde_json::from_str(&text).map_err(|_| "导入皮肤的 manifest.json 已损坏。".to_string())?;
    let animations = manifest
        .get_mut("animations")
        .and_then(Value::as_object_mut)
        .ok_or("导入皮肤的动画清单已损坏。")?;
    for animation in animations.values_mut() {
        let sheet = animation
            .get("sheet")
            .and_then(Value::as_str)
            .ok_or("导入皮肤的图集引用无效。")?
            .to_string();
        if sheet.contains('/') || sheet.contains('\\') || sheet.contains("..") {
            return Err("导入皮肤的图集引用无效。".into());
        }
        let bytes =
            fs::read(directory.join(&sheet)).map_err(|_| format!("找不到导入皮肤图集：{sheet}"))?;
        let mime = if sheet.to_ascii_lowercase().ends_with(".png") {
            "image/png"
        } else {
            "image/webp"
        };
        let data_url = format!(
            "data:{mime};base64,{}",
            base64::engine::general_purpose::STANDARD.encode(bytes)
        );
        if let Some(object) = animation.as_object_mut() {
            object.insert("sheet".into(), Value::String(data_url));
        }
    }
    Ok(manifest)
}

#[tauri::command]
pub fn remove_imported_skin(app: AppHandle, id: String) -> Result<(), String> {
    safe_id(&id)?;
    let root = imports_root(&app)?;
    let target = root.join(&id);
    if target.exists() {
        fs::remove_dir_all(&target).map_err(|error| format!("删除导入皮肤失败：{error}"))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn petdex_conversion_builds_role_based_manifest() {
        let pet = json!({"displayName":"Test Dog","description":"A test pup"});
        let manifest = petdex_manifest(&pet, "sheet.webp", 1536, 1872, "fallback").unwrap();
        assert_eq!(manifest["name"], "Test Dog");
        assert_eq!(manifest["roles"]["pet"], "wave");
        assert_eq!(manifest["animations"]["idle"]["frames"], 6);
        assert_eq!(manifest["animations"]["run-left"]["rowOffset"], 2);
        assert_eq!(manifest["animations"]["jump"]["loop"], false);
        assert_eq!(
            manifest["animations"]["idle"]["durations"]
                .as_array()
                .unwrap()
                .len(),
            6
        );
        assert!(petdex_manifest(&pet, "sheet.webp", 1024, 1024, "fallback").is_err());
    }

    fn valid_manifest() -> Value {
        let durations = json!([100.0, 100.0]);
        let mut manifest = json!({
            "version": 2, "canvas": [192, 208],
            "roles": {"idle":"idle", "walkRight":"walk", "pet":"idle"},
            "animations": {
                "idle": {"sheet":"sheet.webp","frames":2,"frameWidth":192,"frameHeight":208,
                    "columns":2,"durations":durations,"loop":true},
                "walk": {"sheet":"sheet.webp","frames":2,"frameWidth":192,"frameHeight":208,
                    "columns":2,"durations":[100.0,100.0],"loop":true}
            }
        });
        manifest["name"] = json!("Custom");
        manifest
    }

    #[test]
    fn custom_manifest_requires_referenced_sheet_and_valid_roles() {
        let mut files = HashMap::new();
        files.insert("pack/sheet.webp".to_string(), vec![1, 2, 3]);
        let mut manifest = valid_manifest();
        let sheets = validate_custom_manifest(&mut manifest, "pack/", &files, "fallback").unwrap();
        assert_eq!(sheets, vec!["sheet.webp".to_string()]);
        let mut missing = valid_manifest();
        missing["animations"]["idle"]["sheet"] = json!("missing.webp");
        assert!(validate_custom_manifest(&mut missing, "pack/", &files, "fallback").is_err());
        let mut bad_role = valid_manifest();
        bad_role["roles"]["pet"] = json!("nope");
        assert!(validate_custom_manifest(&mut bad_role, "pack/", &files, "fallback").is_err());
    }

    #[test]
    fn zip_reader_ignores_unsafe_paths_and_rejects_non_zip() {
        assert!(read_zip(b"this is not a zip").is_err());
        assert_eq!(normalize_zip_name("../evil"), None);
        assert_eq!(
            normalize_zip_name("dir/ok.webp"),
            Some("dir/ok.webp".to_string())
        );
        assert_eq!(
            normalize_zip_name("a\\b\\ok.png"),
            Some("a/b/ok.png".to_string())
        );
    }
}
