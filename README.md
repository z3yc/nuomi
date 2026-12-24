# 糯米桌宠 · Windows 桌面宠物技术样机

一个使用 **Tauri 2 + 官方 Live2D Cubism SDK for Web** 的 Windows 透明桌面宠物样机。

当前默认显示**由第一张参考 JPG 直接抠图的穿衣小狗照片测试皮肤**，先用来验证桌宠窗口与鼠标交互。
`Haru` 官方 Live2D 样例仍保留在设置里，用于验证呼吸、眨眼、视线跟随、物理等 Live2D 能力。

![两个照片测试皮肤：第一张与第二张参考 JPG 抠图](docs/evidence/photo-test-preview.png)

> 上图是两个真实渲染的透明帧合成到演示背景上的预览，**不是 Live2D 绑定模型，也不是整屏截图**。
> 原始透明帧见 [`photo-primary-alpha.png`](docs/evidence/photo-primary-alpha.png)、
> [`photo-cozy-alpha.png`](docs/evidence/photo-cozy-alpha.png)，设置页见
> [`settings.png`](docs/evidence/settings.png)。

## 当前状态（v0.1.2-prototype）

开发机：Windows 10 家庭中文版 19045 x64。目标安装机器是 Windows 11 家庭中文版 26H2 x64
（用户截图中的 build 26300.10251）；**本机验证不能替代 Win11 实机验收**。

已经实现并验证：

- 透明、无边框、置顶、不显示在任务栏的宠物窗口
- **两张参考图的照片测试皮肤**：`photo-primary`（穿衣站立小狗，默认）与 `photo-cozy`（趴卧小狗，
  备用）；透明抠图，带轻微呼吸和上下浮动
- `haru-sample`：官方 Cubism Web SDK 渲染，待机动作、呼吸、自动眨眼、表情、物理、全局视线跟随
- 按当前帧 alpha 判断命中：透明处穿透，角色身体上可点击；**仅切换顶层窗口的穿透样式，WebView2
  子窗口保持透明样式**（修复 v0.1.0 鼠标移到角色上后角色消失的问题）
- 左键拖动、松开保存位置、启动恢复位置、右下角复位
- 左键点击气泡反馈；Haru 额外触发官方表情/动作。照片测试皮肤不伪造眨眼/视线/表情
- 托盘图标与菜单、宠物右键菜单命令
- 设置页：宠物大小 **25%–100%，默认 60%**；始终置顶、开机自启、调试信息、5 项皮肤清单；切换皮肤后即时重载
- 皮肤状态：两个照片测试 + Haru 为“已安装”；两个正式绑定条目为“模型未安装”占位
- JSON 设置保存（临时文件原子替换、Windows 短暂占用重试）、单实例、退出清理

尚未就绪：

- 两套贵宾犬的正式分层 PSD、Cubism 绑定和 `.moc3`
- Windows 11 目标机安装/运行复验；修复后的真实物理鼠标操作复验
- 全屏应用避让、自动更新、安装包代码签名

本次修复的根因、复现证据和验收见
[`docs/verification/2026-12-24-v0.1.1-photo-skins.md`](docs/verification/2026-12-24-v0.1.1-photo-skins.md)；
大小调整与最终 v0.1.2 验收见
[`docs/verification/2026-12-24-v0.1.2-default-size.md`](docs/verification/2026-12-24-v0.1.2-default-size.md)；
首版本机验证归档见
[`docs/verification/2026-12-24-local-runtime.md`](docs/verification/2026-12-24-local-runtime.md)。

## 照片测试皮肤（直接从 JPG）

用户提供的两张原始 JPG 保存在 [`references/source/`](references/source/)。[`scripts/build_photo_cutouts.py`](scripts/build_photo_cutouts.py)
使用 GrabCut、亮度阈值、边缘羽化和背景色去污染，裁出正面小狗并生成：

- [`public/models/photo-primary/dog.png`](public/models/photo-primary/dog.png)
- [`public/models/photo-cozy/dog.png`](public/models/photo-cozy/dog.png)

[`src/photo-stage.ts`](src/photo-stage.ts) 在 2D canvas 上绘制这些透明 PNG，加入很轻的呼吸与上下浮动，
复用同一套 alpha 穿透、点击、拖动、气泡逻辑。它们是**静态照片测试皮肤，不是 Live2D 模型**：
不做眨眼、眼神跟随或表情，三视图的侧面/背面也不会旋转。正式 Live2D 仍需要分层原画与
Cubism Editor 绑定。

抠图脚本的 Python 依赖为 Pillow、numpy、opencv-python-headless，只在生成素材时需要：

```powershell
python scripts/build_photo_cutouts.py
```

## 仓库位置与版本管理

`windres` 无法读取含中文字符的路径，因此仓库实际位于纯英文路径，工作区入口为目录联接：

```text
F:\小红书\live2d-pet  ──junction──▶  F:\nuomi-live2d-pet
```

请使用 `F:\nuomi-live2d-pet` 运行命令行工具。独立 Git 仓库不会修改父项目
`F:\小红书` 的分支、暂存区或历史。当前分支 `main`，标签 `v0.1.2-prototype`。

## 开发与运行

当前机器工具链：

| 工具 | 版本/位置 |
|---|---|
| Node.js / pnpm | 22.22.2 / 11.22.0 |
| Rust | 1.100.1，host `x86_64-pc-windows-gnu` |
| C 工具链 | winlibs GCC 16.2.0（`%USERPROFILE%\tools\winlibs\mingw64\bin`） |
| WebView2 | 159.0.4402.78（本机已安装） |
| 应用标识 | `com.nuomipet.desktop` |

```powershell
cd F:\nuomi-live2d-pet
. .\scripts\env.ps1
pnpm install
pnpm tauri dev
```

`scripts/env.ps1` 只在当前 PowerShell 进程中调整 PATH 和 Cargo 输出目录，不改系统环境变量。
配置保存在 `%APPDATA%\com.nuomipet.desktop\settings.json`。

> 本机没有 VS C++ Build Tools，所以当前用 GNU 工具链构建；链接时有
> `multiple non-default manifests` 警告。正式发行建议在 Windows 11 用 Rust MSVC +
> Visual Studio Build Tools 重建并复验 DPI manifest。

### 测试与检查

```powershell
. .\scripts\env.ps1
.\scripts\verify.ps1
```

该脚本执行 `pnpm test`、`pnpm typecheck`、`cargo test`、`pnpm build`。v0.1.2 最新结果：

- Vitest：22 个测试通过（视线、命中、气泡、皮肤清单、照片呼吸曲线）
- Cargo：14 个测试通过（蒙版采样、窗口摆放、设置校验与持久化、皮肤白名单）
- TypeScript 类型检查通过；Vite 生产构建通过（含 `index.html` 与 `settings.html`）

### 调试与运行时探针

```powershell
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9222 --remote-allow-origins=*'
pnpm tauri dev
node scripts/cdp-eval.mjs "window.__NUOMI_PET__.getSnapshot()" --screenshot out.png --transparent
```

`getSnapshot()` 返回就绪、FPS、缩放、蒙版覆盖点、全局光标、视线目标、当前皮肤与气泡状态。
`debug_set_cursor_override` 仅在 debug 构建生效，用来在不移动真实系统鼠标的情况下测试穿透、拖动；
release 构建会拒绝该调用。真实鼠标交互仍需人工复验。

## 本机测试安装包

当前有效产物在 `artifacts/v0.1.2-prototype/`，**不纳入 Git 源码历史**，对应源码标签
`v0.1.2-prototype`。旧版安装包已被取代，不要继续使用。

| 文件 | 说明 |
|---|---|
| `Nuomi-Pet-0.1.2-prototype-x64-setup.exe` | Windows x64 NSIS 安装包，按当前用户安装 |
| `Nuomi-Pet-0.1.2-prototype-x64-portable.zip` | 解压后直接运行 `nuomi-pet.exe` 的便携版 |
| `SHA256SUMS.txt` | 上述两个文件的 SHA-256 |

**安装包未在 Windows 11 实机安装，且未签名，仅用于本阶段验证；正式分发前请重新构建并检查代码签名。**
目标机运行需要 x64 Windows 10/11 与 WebView2 Runtime（Windows 11 通常已自带）。当前本机没有留下
已安装应用，最新配置为 `photo-primary`、scale=0.6、alwaysOnTop=true、autoStart=false、debug=false。

## 正式皮肤接入清单

运行时由 [`src/skins.ts`](src/skins.ts) 的 `SKINS` 清单决定皮肤。正式模型到位后：

1. 将导出的模型目录放入 `public/models/<skin-id>/`，包含 `.moc3`、`.model3.json`、贴图、
   `.physics3.json`、`.cdi3.json`、动作与表情。
2. 在 `SKINS` 把对应“正式绑定”条目的 `status` 改为 `installed`，补全 `modelDir`、`modelJson`、
   `gaze`（脸部锚点与视线跟随范围），并移除对应照片测试条目或保留为对比。
3. 按模型参数表核对 `ParamEyeBallX/Y`、`ParamAngleX/Y/Z`、`ParamBodyAngleX`。目前
   `src/live2d/lapplive2dmanager.ts` 按 Haru 的 Head / Body 命中区和 Idle / TapBody 动作组调用，
   正式模型应在清单增加动作能力声明后适配，不能假设动作组名相同。
4. 更新 `THIRD_PARTY_NOTICES.md`，确认角色、参考图片与 Live2D 授权。若仍保留 Haru，需保留样例声明。

第二套趴卧小狗是独立皮肤，不替换主形态贴图；不要求具备站立/拖动动作。三视图本身不能直接转出
`.moc3`，仍需正面分层原画和 Cubism 绑定。

## 目录结构

```text
src/
  main.ts                 透明舞台、蒙版发布、指针交互、气泡
  photo-stage.ts          静态照片测试皮肤渲染器
  pet-renderer.ts         Live2D / 照片测试共用接口
  settings-main.ts        设置窗口
  skins.ts                皮肤清单（默认 photo-primary）
  pet-core/               纯逻辑：视线、命中、气泡、照片呼吸（含测试）
  live2d/                 官方 SDK 的模型加载与渲染适配
  vendor/cubism-framework 官方 Cubism SDK for Web 5-r.5 框架源码
src-tauri/
  src/overlay.rs          Win32 全局光标、穿透、拖动、窗口样式
  src/overlay_logic.rs    纯几何与蒙版采样（含测试）
  src/settings.rs         设置校验、JSON 持久化（含测试）
  src/tray.rs             托盘与菜单事件
  src/main.rs             应用入口、命令、菜单、设置窗口、自启动
public/
  core/                   官方 Cubism Core 5-r.5 + 类型声明 + 许可
  models/Haru/            官方样例 Haru（仅验证）
  models/photo-primary/   第一张参考 JPG 的透明抠图
  models/photo-cozy/      第二张参考 JPG 的透明抠图
  shaders/WebGL/          官方 shader
references/source/        用户的两张原始 JPG
scripts/                  env、verify、CDP 调试、图标、抠图脚本
docs/                     设计、计划、证据与复验记录
```

## 许可

- Live2D Cubism SDK for Web 5-r.5：`licenses/CubismSdkForWeb-5-r.5-LICENSE.md`、
  `licenses/CubismCore-LICENSE.md`、`src/vendor/cubism-framework/LICENSE.md`。
- Haru 样例数据：见 `THIRD_PARTY_NOTICES.md`；**仅用于开发验证**。Live2D 发布许可例外、Expandable
  Application 等以 <https://www.live2d.com/en/sdk/license/> 为准。
- 两张贵宾犬参考图由用户提供并仅用于本机测试抠图；正式发行前确认图片与角色改编使用权。

本项目是技术样机，不是 Live2D Inc. 的官方产品或背书项目。
