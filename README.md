# 糯米桌宠 · Live2D Windows 桌面宠物技术样机

一个使用 **Tauri 2 + 官方 Live2D Cubism SDK for Web** 的 Windows 透明桌面宠物样机。
当前渲染的 **Haru 是官方样例角色，仅用于技术验证**，不是最终贵宾犬角色。

![透明帧合成预览（演示背景，不是系统截图）](docs/evidence/pet-preview.png)

> 上图是把真实 WebView2 透明帧合成到演示背景上的预览；原始透明帧在
> [`docs/evidence/pet-render-alpha.png`](docs/evidence/pet-render-alpha.png)，设置页见
> [`docs/evidence/settings.png`](docs/evidence/settings.png)。

## 当前状态

第一版技术样机已完成本机实现（开发机：Windows 10 家庭中文版 19045 x64）。目标安装机器是
Windows 11 家庭中文版 26H2 x64（用户截图中的 build 26300.10251）；**本机无法替代 Win11 实机验收**。

已经实现并在本机运行验证：

- 透明、无边框、置顶、不显示在任务栏的宠物窗口
- 官方 Cubism Web SDK 渲染、待机动作、呼吸、自动眨眼、表情和物理
- 全局鼠标视线跟随（光标离开宠物窗口、位于桌面其他位置时仍然生效）
- 按当前帧 alpha 判断命中：透明处鼠标穿透，角色身体上可接收点击；WebView2 子窗口同步穿透
- 左键拖动宠物窗口、松开保存位置、启动恢复位置、右下角复位
- 左键点击触发官方表情/动作及气泡反馈
- 托盘中创建图标与菜单（显示/隐藏、设置、复位、退出）；宠物右键菜单命令
- 设置页：宠物大小（60%–100%）、始终置顶、开机自启、调试信息、皮肤清单
- 皮肤清单已列出“Haru 官方示例（已安装）”“穿衣站立小狗（模型未安装）”“趴卧小狗（模型未安装）”
- JSON 设置保存（原子替换、Windows 短暂占用重试）、单实例、退出清理

尚未就绪：

- 两套贵宾犬正式模型的分层原画、Live2D 绑定和 `.moc3` 导出
- Windows 11 目标机上的安装/运行复验、真实物理鼠标的人工操作复验
- 全屏应用检测避让、自动更新、安装包代码签名

完整证据、资源粗测和限制见
[`docs/verification/2026-12-24-local-runtime.md`](docs/verification/2026-12-24-local-runtime.md)。

## 仓库位置与版本管理

实际情况是：`windres` 无法读取带中文字符的路径，所以仓库文件实际放在纯英文路径，工作区入口是指向它的目录联接：

```text
F:\小红书\live2d-pet  ──junction──▶  F:\nuomi-live2d-pet
```

请使用 `F:\nuomi-live2d-pet` 执行命令行工具。`docs/` 下另有设计范围与实施计划。Git 仓库独立于
`F:\小红书` 的父项目，不会修改父项目的分支、暂存区或历史。

## 开发与运行

当前机器的环境：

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
应用配置保存在 `%APPDATA%\com.nuomipet.desktop\settings.json`。

> 本机没有 VS C++ Build Tools，因此当前构建使用 GNU 工具链。链接时有
> `multiple non-default manifests` 警告；应用在本机运行正常，但正式发行建议在
> Windows 11 上用 Rust MSVC + Visual Studio Build Tools 重新构建并复验 DPI manifest。

### 自动化测试与检查

```powershell
. .\scripts\env.ps1
.\scripts\verify.ps1
```

该脚本执行 `pnpm test`、`pnpm typecheck`、`cargo test`、`pnpm build`。2026-12-24 的最新结果：

- Vitest：15 个测试通过（视线映射、alpha 命中纯逻辑、气泡文本）
- Cargo：13 个测试通过（蒙版采样、窗口摆放/可见性、设置校验与持久化）
- TypeScript 类型检查通过；Vite 生产构建通过，生成 `index.html` 与 `settings.html`

### 调试与运行时探针

开发时可设置 WebView2 远程调试：

```powershell
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9222 --remote-allow-origins=*'
pnpm tauri dev
```

```powershell
node scripts/cdp-eval.mjs "window.__NUOMI_PET__.getSnapshot()" --screenshot out.png --transparent
```

`__NUOMI_PET__.getSnapshot()` 返回就绪、FPS、缩放、蒙版覆盖点、全局光标、视线目标、气泡等状态。
`debug_set_cursor_override` 是仅在 debug 构建中生效的测试入口，用来在不移动真实系统鼠标的情况下验证
穿透和拖动；release 构建会拒绝该调用。真实鼠标的物理穿透、拖动仍需在目标机手工复验。

## 正式皮肤接入清单

当前运行时通过 [`src/skins.ts`](src/skins.ts) 的清单加载模型。正式模型到位后：

1. 将导出的模型目录放到 `public/models/<skin-id>/`，至少包含
   `.moc3`、`.model3.json`、贴图、`.physics3.json`、`.cdi3.json`、动作与表情文件。
2. 在 `SKINS` 中把对应条目的 `status` 改为 `installed`，补全 `modelDir`、`modelJson`、
   `gaze`（窗口归一化的脸部锚点与水平/垂直最大跟随范围）。
3. 依据模型参数表核对 `ParamEyeBallX/Y`、`ParamAngleX/Y/Z`、`ParamBodyAngleX` 是否存在。
   `src/live2d/lapplive2dmanager.ts` 中当前按官方样例的 Head / Body 命中区和 Idle / TapBody 动作组调用；
   正式模型的动作组名或可用表情不同，应在 `SKINS` 增加动作能力声明后再放开，而不是假设动作组一定存在。
4. 移除或禁用 `haru-sample`，更新 `THIRD_PARTY_NOTICES.md`，确认美术、Live2D SDK 与模型授权。
5. 第二套趴卧小狗皮肤是独立模型条目，不替换主形态贴图；不要求具备站立/拖动动作，通过能力声明降级。

正式美术仍需要以第一张 JPG 为参考、重绘正面分层原画并在 Cubism Editor 中完成绑定。三视图本身不能直接
转换出可用的 `.moc3`。

## 目录结构

```text
src/
  main.ts                 透明宠物舞台、蒙版发布、指针交互、气泡
  settings-main.ts        设置窗口
  skins.ts                皮肤清单（唯一运行时来源）
  pet-core/               纯逻辑：视线、命中、气泡（含测试）
  live2d/                 基于官方 Demo 适配的模型加载与渲染
  vendor/cubism-framework 官方 Cubism SDK for Web 5-r.5 框架源码
src-tauri/
  src/overlay.rs          Win32 全局光标、alpha 命中、穿透、拖动、位置
  src/overlay_logic.rs    纯几何与蒙版采样（含测试）
  src/settings.rs         设置校验、JSON 持久化（含测试）
  src/tray.rs             托盘与菜单事件
  src/main.rs             应用入口、命令、菜单、设置窗口、自启动
public/
  core/                   官方 Cubism Core 5-r.5 + 类型声明 + 许可
  models/Haru/            官方样例 Haru（仅验证）
  shaders/WebGL/          官方 shader
scripts/                  env、verify、CDP 调试、图标生成
docs/                     设计、计划、证据与复验说明
```

## 许可

- Live2D Cubism SDK for Web 5-r.5：`licenses/CubismSdkForWeb-5-r.5-LICENSE.md`、
  `licenses/CubismCore-LICENSE.md`、`src/vendor/cubism-framework/LICENSE.md`。
- Haru 样例数据：见 `THIRD_PARTY_NOTICES.md` 与 Live2D 样例数据条款；**仅用于开发验证**。
- Live2D 个人/小规模事业者的发布许可例外、Expandable Application 等以官方
  <https://www.live2d.com/en/sdk/license/> 为准。正式发行前须重新核对。

本项目是技术样机，不是 Live2D Inc. 的官方产品或背书项目。

