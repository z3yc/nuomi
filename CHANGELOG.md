# Changelog

## 0.1.0-prototype — 2026-12-24

### Added

- Tauri 2 desktop shell with transparent, frameless, always-on-top, no-taskbar pet window.
- Official Live2D Cubism SDK for Web 5-r.5 with the official Haru sample model.
- Alpha-mask mouse hit testing with WebView2 child-window click-through sync.
- Global cursor polling for gaze tracking and a 60 fps render cap.
- Drag, drop, persisted window position, reset-to-bottom-right, single instance.
- Tap reactions with official expressions/motions and Chinese speech bubbles.
- Tray menu and native pet context menu.
- Settings page: scale 60–100%, always-on-top, autostart, debug HUD, skin list.
- Skin manifest with Haru enabled and the two planned Maltese skins disabled.
- JSON settings store with sanitization, atomic replace, Windows retry/fallback.
- Vitest + Cargo unit tests, PowerShell verification script, CDP runtime probe.
- Design, plan, evidence, third-party notices, and local verification record.

### Known limitations

- Haru is a placeholder for engineering verification only.
- The two final Maltese Live2D models are not produced or bound yet.
- Not installed or tested on the target Windows 11 26H2 x64 machine.
- Physical mouse interaction was simulated through a debug-only cursor seam; CUA
  access to capture the pet window timed out, so no whole-desktop screenshot was taken.
- Full-screen app avoidance, auto-update and installer code signing are not implemented.

