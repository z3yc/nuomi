# Live2D 桌面宠物技术样机实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在本机实现一个可运行的 Tauri 2 + 官方 Live2D Web SDK 透明桌面宠物样机，为后续正式模型和 Windows 11 安装包保留接口。

**Architecture:** WebView2 负责官方 Cubism SDK 的 WebGL 渲染、眨眼、呼吸、物理与表情；Rust 负责 Win32 透明置顶窗口、全局光标、透明度命中、穿透与拖动；纯函数放在 `src/pet-core` 与 Rust 模块中，用单元测试固定行为。

**Tech Stack:** Tauri 2.13、TypeScript 5.9、Vite 8、Vitest、Rust GNU 工具链、官方 Cubism Web SDK（主版本与样例仓库固定提交）、Haru 官方样例、Win32。

**Spec:** `docs/superpowers/specs/2026-12-24-live2d-pet-prototype-design.md`

## Global Constraints

- 项目独立于父目录已有项目；实际仓库位于纯英文路径 `F:\nuomi-live2d-pet`，工作区入口 `F:\小红书\live2d-pet` 为目录联接。
- 当前机器 Windows 10 19045；目标 Windows 11 26H2 x64；不把本机结果冒充实机 Win11 结果。
- 运行时纯本地，不引用远程模型或脚本；正式美术资源未到位前只用官方 Haru 样例。
- 所有正式实现遵循测试先行；用户已明确要求本机开始实现，采用当前会话直接执行。
- 每次提交前运行相关测试；最终再跑完整测试、类型检查与构建。

## Review Focus

- 光标在透明像素上时必须落到下方窗口，在角色内部时必须由宠物接收；半透明边缘按 alpha 阈值稳定处理。
- 光标移出宠物窗口甚至位于另一块显示器时，头部和眼睛仍应跟随，并避免目标值跳跃。
- 拖动期间命中区域变化或窗口移动不能中断拖动；位置不能保存到已断开的显示器。
- 官方样例没有绑定时，皮肤选择不能假装可切换；UI 必须明确显示为未安装。
- 设置写入失败、模型加载失败或 WebView2 不可用时应给出可见错误，而不是呈现看似成功的空白窗口。

---

### Task 1: 仓库、官方资产和可构建骨架

**Files:** `package.json`、`tsconfig.json`、`vite.config.ts`、`index.html`、`src/vendor/cubism-framework/`、`public/core/`、`public/shaders/WebGL/`、`public/models/Haru/`、`THIRD_PARTY_NOTICES.md`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json`、`src-tauri/build.rs`。

**Interfaces:** `@framework/*` 指向 vendored 官方框架源码；Haru 资源路径 `/models/Haru/Haru.model3.json`；Tauri 窗口标签 `pet`。

- [ ] 复制官方框架、Core 可再分发文件、WebGL shader 和 Haru 资源，记录来源提交和许可。
- [ ] 配置 Vite、TypeScript 和 Tauri 窗口，运行 `pnpm install`、`pnpm build`、`cargo check`。
- [ ] 首次提交 `chore: bootstrap Tauri Live2D pet workspace`。

### Task 2: 可测试的视线、命中与位置纯逻辑

**Files:** `src/pet-core/gaze.ts`、`src/pet-core/hit.ts`、`src/pet-core/bubble.ts`、`src/pet-core/__tests__/`、`src-tauri/src/overlay_logic.rs`。

**Interfaces:**
- `computeGaze(uv: CursorUv, calibration: GazeCalibration): GazeTarget`，返回 clamp 后的 `x/y`（右与上为正）。
- `isHit(mask: Uint8Array, maskWidth: number, maskHeight: number, u: number, v: number, threshold: number): boolean`，越界与无效尺寸返回 false。
- `chooseBubble(kind: "head" | "body" | "drag" | "drop"): string`。
- Rust `sample_mask(mask, width, height, rel_x, rel_y, width_px, height_px) -> bool` 与 `place_window(work, size, margin) -> (i32,i32)`。

- [ ] 对每个行为先写失败测试并运行确认失败；再实现最小代码并跑全套测试。
- [ ] 提交 `feat: add tested pet gaze and hit-testing primitives`。

### Task 3: Rust 原生覆盖层

**Files:** `src-tauri/src/overlay.rs`、`src-tauri/src/main.rs`、`src-tauri/src/settings.rs`。

**Interfaces:** Tauri commands `update_hit_mask`、`begin_drag`、`drag_to_cursor`、`end_drag`、`reset_position`；事件 `pet://cursor`，`pet://settings-changed`，`pet://stage-status`。

- [ ] 启动时读取设置、恢复或重置窗口位置；主线程安装 `NOACTIVATE`/`TOOLWINDOW`，透明窗口始终置顶。
- [ ] 后台按约 30Hz 轮询全局光标并发送相对窗口的坐标；按前端透明度蒙版切换顶层及 WebView2 子窗口的鼠标穿透。
- [ ] 拖动期间锁定互动；拖动改用屏幕坐标增量移动窗口，松开时保存位置。
- [ ] 提交 `feat: implement native overlay hit-testing and drag`。

### Task 4: 官方 Live2D 接入和交互舞台

**Files:** `src/live2d/`（基于官方 Demo，保留版权头并记录改动）、`src/main.ts`、`src/styles.css`、`index.html`。

- [ ] 复用官方 Demos 的模型加载、动作/表情/眨眼/呼吸/物理更新，清屏改为完全透明，移除背景和示例 UI。
- [ ] 渲染后以小分辨率 2D 画布采集 alpha 蒙版，约 10Hz 发给 Rust；显示真实加载失败信息。
- [ ] 将全局光标映射为 `CubismTargetPoint`，驱动官方 Look 更新器；点击触发官方 TapBody/表情并显示气泡。
- [ ] 提交 `feat: render official Cubism sample with gaze and reactions`。

### Task 5: 托盘、设置、皮肤清单和持久化

**Files:** `src/settings.ts`、`src/skins.ts`、`src/settings-window.ts`、`src/settings.css`、`src-tauri/src/main.rs`。

- [ ] 托盘菜单：显示/隐藏、设置、重置位置、退出；右键宠物打开原生菜单。
- [ ] 设置页：宠物大小、始终置顶、开机自启、调试 HUD；写盘失败要显示错误。
- [ ] 皮肤清单启用 Haru，并显示两个 `not installed` 的正式/备用贵宾犬占位条目；运行时完全由清单决定模型路径。
- [ ] 提交 `feat: add tray settings and skin manifest`。

### Task 6: 本机端到端验证、文档和便携打包准备

- [ ] 启动应用，CUA 截图检查透明显示；用窗口样式与桌面点击测试验证穿透/不透明命中/拖动。
- [ ] 用 WebView2 远程调试或前端状态证据确认模型完成加载、眨眼/呼吸/视线跟随有动态变化；记录空闲资源占用。
- [ ] 修复验证中发现的问题，补回归测试并分别提交。
- [ ] 运行 `pnpm test`、`pnpm typecheck`、`pnpm build`、`cargo test`；记录证据。
- [ ] 写 `README.md`，包括启动/构建命令、文件结构、正式皮肤替换清单、Windows 11 打包步骤与尚未验证事项。
