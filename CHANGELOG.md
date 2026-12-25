# Changelog

## 0.1.15-prototype — 2026-12-25

### Upgrade

- Verified in-place upgrade from installed v0.1.14 to v0.1.15: run the new
  setup directly, no manual old uninstall required (settings/imports preserved,
  DisplayVersion updated, uninstall shortcut kept).
- Added `scripts/upgrade-nuomi.ps1` + `scripts/upgrade-nuomi.cmd` (Windows
  PowerShell 5.1 compatible, UTF-8 BOM): detect installed version, close a
  running pet, run the newest setup silently, verify the registry version and
  launch. Also attached to the GitHub v0.1.15 release.

### Added

- Three more explicitly licensed cats from the Codex Pet community gallery:
  **点点 · 虎斑小猫** (`diandian-tabby`, LLLucasXU, MIT),
  **Mimi · 银虎斑** (`mimi-silver-tabby`, Jerry/Spacebody, MIT),
  **耄耋 · 橘白猫** (`maodie-orange`, Octane0411, artwork CC BY 4.0 / code MIT).
  Now **5 dogs + 5 cats = 10 built-in companions**.
- Extra authored actions for every Petdex-style pet (4 dogs + 5 cats):
  `failed` (“委屈一下”), `running` (“忙起来”), `review` (“检查一下”).
  Added to manifests as one-shot `extras`; the idle variety randomly mixes them in,
  and the tray / right-click menu has a new **换个动作** entry. Each plays at
  original fps and returns to idle. XiaoBai has no unused original actions.
  None of the source packs has a sleep action, so no fake sleep was added.
- New `src/sprite-pet-stage.ts` APIs `getExtraActions` / `playExtraAction`.

### Removed

- Cheeto the Yorkshire terrier (`cheeto-terrier`) after user feedback (too ugly):
  model, skin, whitelist and Petdex notices removed.
- Old cat previews remain as historical evidence only; live previews updated.

## 0.1.14-prototype — 2026-12-25

### Changed

- Replaced the four Petdex commercial-declaration cats (大圣 / Tisha / 奶球 / 胖福)
  with **genuinely MIT-licensed** cats whose authors' own repositories include
  an MIT `LICENSE`:
  - **团团 · 橘白小猫** (`tuantuan-kitten`, JbBom)
  - **天花花 · 三花小猫** (`tianhuahua-calico`, D1a0y1bb)
  Both show the `MIT 开源` tag in settings, like XiaoBai’s `Apache-2.0 开源`.
  Added full MIT texts and NOTICE files; removed old Petdex-cat assets/naming.
- Removed the experimental Arya cat after user feedback (assets, skin,
  whitelist, license, evidence and build-script support all deleted).
- Removed the “技术样机” wording from visible UI: settings header is now
  `设置 · v0.1.14 · 更改即时生效`; window/title/tray/debug HUD say `糯米桌宠`.
- Built-in cast is now **8** (6 dogs + 2 MIT cats); whitelist/tests updated.

## 0.1.13-prototype — 2026-12-25

### Added

- Water reminder for the desktop pet:
  - Settings → **喝水提醒** card with enable toggle, daily goal (ml, default
    **2000 ml = 2 L**), interval (minutes, default **90**), and an active
    reminder window (default **08:00–22:00**). Changes save immediately and
    restart the countdown from now.
  - Due reminders use the pet's speech bubble: “该喝水啦～今天目标 2 L（2000 ml）”.
    The bubble and pet are clickable to dismiss; if not clicked the reminder
    disappears automatically after **5 minutes**, then the next reminder is
    scheduled 90 minutes later. Outside the active window the next reminder
    rolls to the following window start. The next reminder time is persisted
    in localStorage across pet reloads/restarts.
  - Custom click-through hit rectangle (`overlay::set_click_extra_rect`) makes
    the reminder bubble clickable without changing pet geometry clamps.
  - Rust `HydrationSettings` defaults/sanitizer + 2 tests; 6 Vitest hydration
    schedule tests + 1 overlay hit-rect test. Totals: **Vitest 41, Cargo 24**.

## 0.1.12-prototype — 2026-12-25

### Added

- A visible, click-to-uninstall flow after installation:
  - Settings page “卸载” card with **卸载糯米桌宠** button, confirmation, and
    portable-mode explanation; new Rust `launch_uninstaller` command starts the
    installed NSIS `uninstall.exe` and closes the pet.
  - NSIS installer hook (`src-tauri/nsis-hooks.nsh`) creates a top-level Start
    Menu shortcut **卸载糯米桌宠** pointing at `$INSTDIR\uninstall.exe`; the
    uninstaller removes it. Windows Settings → Apps still lists the uninstaller.
  - No separate copied uninstall.exe is shipped: a moved NSIS uninstaller leaves
    files behind in testing, so the uninstaller is used only from its install.

## 0.1.11-prototype — 2026-12-25

### Added

- Four built-in, interactive frame-animated cats alongside the six dogs
  (ten installed sprite skins total):
  **大圣 · 暹罗小猫** (`dasheng-siamese`, by Jasmine S.),
  **Tisha · 长毛猫** (`tisha-longhair`, by Dmitry I.),
  **奶球 · 英短小猫** (`milkball-british`, by vernal m.) and
  **胖福 · 狸花猫** (`pangfu-tabby`, by wyii), all from Petdex's
  commercial-declared catalog.
- Built with the existing `scripts/build_petdex_dogs.py` pipeline: rows 0–6,
  lossless WebP at 1536×1456, same six roles (idle/run-right/run-left/wave/jump/
  waiting). Settings list, whitelist, tests and notices updated for ten skins.

## 0.1.10-prototype — 2026-12-25

### Added

- Two more built-in frame-animated dogs with a XiaoBai-like soft cream look:
  **元元 · 泰迪** (`yuanyuan-teddy`, by yubin g.) and **胖球 · 奶油小狗**
  (`pangqiu-cream`, by mingke z.), both from the Petdex commercial-declared
  catalog. Six installed sprite skins total; no placeholders.
- Both use the same six State roles (idle, run-right/left, wave, jump, waiting)
  via `scripts/build_petdex_dogs.py` (trimmed lossless WebP, 1536×1456).
- Whitelist/skin tests/settings help/footer and six-dog preview updated.

## 0.1.9-prototype — 2026-12-25

### Added

- Built-in zip import from the settings page, with a visible format reminder:
  only **.zip** animation packs are accepted — either Petdex/Codex packs
  (`pet.json` + `spritesheet.webp/.png`, 8 columns × 192×208 cells) or Nuomi
  animation packs (`manifest.json` with `roles` + WebP/PNG atlases).
  Live2D `.moc3/.model3.json`, PSD, videos, GIFs and single images are rejected
  with a Chinese explanation.
- Rust import module with zip safety limits/checks, Petdex→Nuomi manifest
  conversion, per-user storage in `<app_config>`/imports, data-URL manifest
  delivery to Canvas, list/remove commands, and an imported-skin “删除” button.
  Imported ids (`imported-<hash>`) are persisted in settings; missing imports
  self-heal to the default skin.
  Added Rust deps zip/base64/image (validation only).

### Changed

- Default pet size is now **30%** (Rust DEFAULT_SCALE, settings slider default and
  helper text); range stays 25%–100%. Local config restored to 30% XiaoBai.
- Cargo tests: 21 (added 3 import tests + imported-id validation); Vitest 35.

## 0.1.8-prototype — 2026-12-25

### Fixed

- The pet could not be dragged to the far left/right screen edges: the fixed
  475×675 transparent window was clamped as a rectangle, so its ~150px
  transparent side margins stopped the visible dog short of the edges.
- Drag, walk margins/movement and reset now clamp using the **visible pet
  bounds** derived from the current alpha mask. Transparent margins may extend
  off-screen while the solid artwork stays inside the desktop / work area.
- Added pure geometry helpers and 3 Rust unit tests (visible mask bounds,
  projection/threshold, visible-pet clamping/margins); Cargo tests now 17.

## 0.1.7-prototype — 2026-12-25

### Changed

- **Built-in cast is now four frame-animated dog characters, all installed:**
  XiaoBai (Bichon), Dandelion (Samoyed), Cheeto (Yorkshire Terrier) and Rocky
  (Cardigan Welsh Corgi). Removed the two photo-derived dogs, Haru, both
  not-installed placeholders and their model asset folders.
- Added three Petdex community dogs (authors Jason D., lydia-kim and Ken H.),
  found through Petdex's commercial-use-declared filter; credits, source pages,
  modifications and license caveat are recorded in NOTICE files and docs.
- Generic `SpritePetStage` with manifest `roles` (idle / walk left+right / pet /
  reaction / drag / idle variety), shared-atlas `rowOffset`, and aspect-correct
  drawing for the 192×208 Petdex cells. XiaoBai keeps its mirror-pet, roam,
  drag and look-around behaviour via role mapping.
- Petdex packs trimmed to the six states used and repacked as lossless WebP;
  they walk via their own run-left/run-right rows and do not fake a drag animation.

## 0.1.6-prototype — 2026-12-24

### Changed

- **New default skin: XiaoBai (小白) Bichon**, with upstream-authored frame
  animations from bhunter0921/XiaoBai-Public (Apache-2.0): idle blink/wag,
  natural 16-frame walk (mirrored for left), paw/head turn response,
  double-jump reaction, 48-frame drag dangle and occasional look-around.
  The six APNGs were repacked as lossless WebP atlases with original frame
  delays preserved. Source, commit, NOTICE and Apache-2.0 text are included.
- The previous photo puppet is now a non-default comparison skin and its
  v0.1.5 side-walk / closed-eye head-pat methods were removed.

### Fixed

- Speech bubbles were fixed at the window top instead of the pet. They are now
  pinned 10px above the topmost solid pixel of the current alpha mask, with a
  downward tail, and reposition as the pet jumps/turns/walks (and ride along
  with native window movement).

## 0.1.5-prototype — 2026-12-24

### Added

- Head petting interaction: clicking the head (or the new tray/context menu
  item “摸摸头”) closes the eyes happily, leans/wiggles the head for 1.9s and
  shows “摸摸头～”. Body clicks keep the existing hop/wiggle reaction.
- Side-view walking: the middle dog of the first reference sheet is cut out as
  `puppet/walk-side.png`; the new tray/context menu item “去散步” switches to
  that side view (mirrored to face left), bobs/rocks and moves the real pet
  window horizontally along the bottom of the desktop for ~5.2s. Direction is
  chosen from available work-area margins, clicks stop the walk, and the new
  position is persisted at the end.
- Rust commands `walk_margins`, `move_pet_by`, `finish_walk` (all clamped to the
  current monitor work area; 40ms move coalescing, single final settings save).
- Settings footer explains the head-pat and walking interactions.

## 0.1.4-prototype — 2026-12-24

### Changed

- Settings now apply and persist **immediately**; the “保存设置” button was
  removed. Sliders debounce ~110ms and flush on release/blur; checkboxes and
  skin radios save on change. Writes are serialized and coalesced to the latest
  form state so rapid changes cannot persist out of order.
- The settings page shows “已生效” / “应用中…” feedback and a footer note that
  changes are immediate.

## 0.1.3-prototype — 2026-12-24

### Added

- The primary standing dog is now a layered **2.5D photo puppet** (still not a
  Live2D `.moc3`): automatic blink, smoothed eye/head gaze tracking, gentle
  breathing/body sway, ear movement through the head layer, and a click
  hop/wiggle reaction. Skin tag is now “2.5D 可动”.
- `scripts/build_photo_puppet.py` generates base/head/eye layers and
  `puppet/puppet.json`; rest-pose reconstruction error is ~0.00013 premult RGB.
- `scripts/requirements-assets.txt` and fur-quality documentation.

### Changed

- Fur matting rebuilt: the standing dog now uses U2Net soft alpha with full ear
  tips and color decontamination; the cozy dog combines a clean luminance core
  with a luminance-weighted U2Net fur fringe to remove the gray sofa halo.
- Settings skin help/footer updated for the puppet/static/Live2D distinctions.

## 0.1.2-prototype — 2026-12-24

### Changed

- Default pet scale is now **60%** (fresh config and current config), so the pet
  opens at a friendlier size instead of filling the fixed-height window.
- Minimum scale lowered from 60% to **25%**, adjustable in 5% steps from
  25%–100% in Settings. The photo renderer accepts the full new range.
- Existing config keeps an explicit saved scale except the current machine's
  test configuration, which is reset to 0.6 for this build.

## 0.1.1-prototype — 2026-12-24

### Fixed

- Moving the cursor over the opaque part of the pet made the character disappear.
  Root cause: the overlay cleared `WS_EX_TRANSPARENT` on WebView2 child windows
  when turning interaction back on; WebView2's transparent composition needs
  that child-window bit. Now only the layered top-level window toggles
  `WS_EX_LAYERED | WS_EX_TRANSPARENT`; WebView2 children keep their style.
  Reproduced with a window capture (black after hover) and verified after the
  fix (rendered again, including with the new photo skin).

### Added

- Two photo-test skins built directly from the user's two JPG reference sheets:
  primary standing dog (first sheet) and backup lying dog (second sheet).
  Each is an alpha-cutout static renderer with a subtle breathe/bob; it does
  not claim Live2D gaze, blink or expression features.
- Settings can switch between the two photo-test skins and the Haru Live2D sample;
  switching reloads the pet with the selected renderer.
- Source references are preserved under `references/source/`; the cutout-building
  script is `scripts/build_photo_cutouts.py`.
- Default skin for fresh configuration is now the primary photo-test dog.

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
