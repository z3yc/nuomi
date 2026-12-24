# 糯米桌宠 · Windows 桌面宠物技术样机

基于 **Tauri 2 + 官方 Live2D Cubism SDK for Web + Canvas 2D** 的 Windows 透明桌面宠物样机。

当前主皮肤 **穿衣站立小狗** 是用用户第一张参考 JPG 制作的 **2.5D 照片木偶**：会眨眼、
眼球/头部跟随鼠标、轻微呼吸与摆动、耳朵随头部轻摆；点头部会眯眼享受摸头，点身体会跳一下，
右键或托盘可让它用三视图侧身素材沿桌面底部散步。
它仍然不是 `.moc3`；`Haru` 官方 Live2D 样例保留在设置里用于验证 Live2D 能力，
第二张 JPG 抠出的趴卧小狗作为静态备用测试皮肤。

![2.5D 照片小狗：睁眼跟随与眨眼](docs/evidence/puppet-preview.png)

![摸头、侧身散步和点击身体反应](docs/evidence/pet-interactions-preview.png)

> 上图是真实 Canvas 透明帧合成到演示背景上的预览，不是整屏截图。
> 毛发抠图对比见 [`photo-test-preview.png`](docs/evidence/photo-test-preview.png)，
> 设置页见 [`settings.png`](docs/evidence/settings.png)。

## 当前状态（v0.1.5-prototype）

开发机：Windows 10 家庭中文版 19045 x64。目标安装机器是 Windows 11 家庭中文版 26H2 x64
（用户截图 build 26300.10251）；**本机验证不能替代 Win11 实机验收**。

已实现并验证：

- 透明、无边框、置顶、不显示在任务栏的宠物窗口；默认大小 **60%**，设置范围 **25%–100%**
- **2.5D 照片木偶（photo-primary，默认，标签“2.5D 可动”）**
  - 自然眨眼：自动间隔 2.6–5.3 秒、180ms；中段闭眼弧线，无眼球残影
  - 眼球随全局光标平滑移动，头部绕颈部枢轴倾斜/轻移；耳朵随头部层轻摆
  - 呼吸、低频身体摆动；点击后上跳并晃动头部，沿用“好舒服呀！”气泡
  - **摸头**：点头部（或右键/托盘“摸摸头”）闭眼享受、轻靠头颅并晃一下；持续约 1.9 秒
  - **散步**：右键/托盘“去散步”，切换三视图的侧身狗图（向左走自动镜像），
    以约 4.4Hz 起伏/摇摆沿桌面底部行走约 5 秒；只在当前显示器工作区内水平移动，
    结束保存新位置；途中点击会停下并回到正面木偶
  - 精确透明轮廓：鼠标在透明处穿透，在狗身上交互（v0.1.1 修复继续有效）
- **趴卧小狗（photo-cozy，“照片测试”）**：精细毛发抠图、静态照片 + 轻微呼吸/上下浮动
- **Haru（haru-sample，“官方示例”）**：官方 Cubism Web SDK 渲染，待机动作、呼吸、眨眼、
  表情、物理与全局视线跟随
- 左键拖动、松开保存位置、启动恢复位置、右下角复位
- 设置**不用点保存**：滑块、复选框、皮肤单选和开机自启变化后自动写盘并立即生效；状态显示“已生效”
- 面板：5 项皮肤清单（含 2 个“模型未安装”正式绑定占位）；切换后宠物立即重载
- 托盘图标与菜单、宠物右键菜单、开机自启、始终置顶、调试 HUD、单实例
- JSON 设置（原子替换、Windows 占用重试）

尚未就绪：

- 两套贵宾犬的正式分层 PSD、Cubism 绑定和 `.moc3`
- Windows 11 26H2 目标机安装/运行复验；真实物理鼠标的最终观感复验
- 全屏应用避让、自动更新、安装包代码签名

修复与验证记录：
[v0.1.5 摸头与散步](docs/verification/2026-12-24-v0.1.5-interactions.md) ·
[v0.1.4 即时设置](docs/verification/2026-12-24-v0.1.4-live-settings.md) ·
[v0.1.3 照片木偶](docs/verification/2026-12-24-v0.1.3-photo-puppet.md) ·
[v0.1.2 默认大小](docs/verification/2026-12-24-v0.1.2-default-size.md) ·
[v0.1.1 悬停消失修复](docs/verification/2026-12-24-v0.1.1-photo-skins.md) ·
[首版本机验证](docs/verification/2026-12-24-local-runtime.md)。

## 精细毛发抠图

原图在 [`references/source/`](references/source/)：第一张 `maltese-primary.jpg`（1920×1280）、
第二张 `maltese-cozy.jpg`（1722×1280）。[`scripts/build_photo_cutouts.py`](scripts/build_photo_cutouts.py)
重新生成两个透明素材：

- **穿衣站立小狗**：`rembg` U2Net 连续软 alpha，保留完整耳缘、头顶和脚边绒毛；
  再用最近实心前景色替换半透明边缘颜色，消除奶白背景光晕。
- **趴卧小狗**：亮度核心 + U2Net 边界 + 亮度权重绒毛边（轮廓外 14px 内只保留比沙发亮的毛尖），
  再做背景色去污染，减少灰沙发光晕并保留蓬松毛尖。

对比图：[`docs/evidence/photo-test-preview.png`](docs/evidence/photo-test-preview.png)。
纯色/棋盘格工作预览在 `references/work/`（不进 Git）。
素材准备依赖见 [`scripts/requirements-assets.txt`](scripts/requirements-assets.txt)（仅生成素材时需要，
不是运行时依赖）；首次运行 U2Net 会下载模型权重。

```powershell
python -m pip install -r scripts/requirements-assets.txt
python scripts/build_photo_cutouts.py
python scripts/build_photo_puppet.py
python scripts/build_photo_walk.py
```

## 2.5D 照片木偶结构

[`scripts/build_photo_puppet.py`](scripts/build_photo_puppet.py) 从精细 cutout 生成
`public/models/photo-primary/puppet/`：

- `base.png`：身体/毛衣/围巾 + 领口 8px 重叠带
- `head.png`：头/耳朵/围巾上缘；原始眼睛用周围毛色修补成眼窝
- `eye-left.png`、`eye-right.png`：原照片眼睛加羽化椭圆的软边层
- `walk-side.png`：从第一张图中间侧身狗精细抠出的散步静帧；向左时在 Canvas 中镜像
- `puppet.json`：颈部枢轴 (386,435)、眼睛裁切框与下眼睑参考线

静止时 head+eye 层与 base 层重建原始 cutout 的预乘 RGB 平均绝对误差为 `0.00013`。
[`src/photo-puppet-stage.ts`](src/photo-puppet-stage.ts) 每帧在离屏 Canvas 合成头和眼睛，
再以颈部枢轴旋转/平移头部；身体和头部一起做呼吸、摆动、点击上跳。运动参数集中在
[`src/pet-core/puppet-motion.ts`](src/pet-core/puppet-motion.ts)，有 9 项单元测试。

木偶不是 Live2D 导出模型，不含 `.moc3`、网格绑定或 Live2D 物理；正式 Live2D 仍需要分层原画和
Cubism Editor 绑定。

## 仓库位置与版本管理

`windres` 无法读取含中文的路径，因此实际仓库在纯英文路径，工作区入口是目录联接：

```text
F:\小红书\live2d-pet  ──junction──▶  F:\nuomi-live2d-pet
```

请使用 `F:\nuomi-live2d-pet` 执行工具。独立 Git 仓库不修改父项目分支/历史。
当前分支 `main`，标签 `v0.1.5-prototype`。

## 开发与运行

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

`scripts/env.ps1` 只在当前 PowerShell 进程调整 PATH 和 Cargo 输出目录；配置保存在
`%APPDATA%\com.nuomipet.desktop\settings.json`。

> 本机没有 VS C++ Build Tools，当前使用 GNU 工具链；链接时有
> `multiple non-default manifests` 警告。正式发行建议在 Windows 11 用 Rust MSVC + Visual Studio
> Build Tools 重建并复验 DPI manifest。

### 测试

```powershell
. .\scripts\env.ps1
.\scripts\verify.ps1
```

v0.1.5 结果：

- Vitest：**31 通过**（含 puppet-motion 9、照片呼吸 3、皮肤清单 4）
- Cargo：**14 通过**（蒙版、窗口摆放、设置持久化、皮肤白名单）
- `pnpm typecheck` 通过；`pnpm build` 通过（`index.html`、`settings.html`）

### 调试与探针

```powershell
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9222 --remote-allow-origins=*'
pnpm tauri dev
node scripts/cdp-eval.mjs "window.__NUOMI_PET__.getSnapshot()" --screenshot out.png --transparent
```

`getSnapshot()` 返回就绪、FPS、缩放、蒙版、光标、皮肤、`puppet` 状态。`__NUOMI_PET__` 还提供
`forceBlink()`、`triggerReaction()`、`triggerPetting()`、`walk()`、`startWalk(direction, ms)`、
`stopWalk()`、`debugSetScale(scale)` 调试入口。
`debug_set_cursor_override` 仅在 debug 构建接受，用于在不移动真实鼠标的情况下验证穿透、拖动和注视。

## 本机测试安装包（v0.1.5）

有效产物在 `artifacts/v0.1.5-prototype/`，不纳入 Git 源码历史，对应源码标签 `v0.1.5-prototype`：

| 文件 | 大小 | SHA-256 |
|---|---|---|
| `Nuomi-Pet-0.1.5-prototype-x64-setup.exe` | 11,184,795 字节 | `ceb06ea920764b5d5a82b4afd9eca65bb13e82790a48f8e86f1e11bc6bdcf605` |
| `Nuomi-Pet-0.1.5-prototype-x64-portable.zip` | 13,388,289 字节 | `e52684274b289b1fda68e4742766ecbade5a4a3dea0920a6743999ed17b98ff5` |

安装包按当前用户安装，便携版解压即运行。**未在 Windows 11 实机安装，未签名；仅用于本阶段验证**。
本机已验证静默安装/卸载；release 便携版快照 `ready=true, fatal=false, fps=53, skinKind=photo-puppet`，
`hasWalkSide=true`；release 中已验证点头部出现“摸摸头～”、侧身散步移动并保存位置；
设置页移除保存按钮且拖动滑块后宠物与配置立即更新。
目标机需要 x64 Windows 10/11 与 WebView2 Runtime（Windows 11 通常自带）。

新配置默认缩放 60%，范围 25%–100%。本机保存的缩放为用户随后调整的 **25%**，
最后一次保存在窗口位置 (1212,95)，启动时按已保存值显示；安装验证后本机未留下已安装应用。

## 正式 Live2D 皮肤接入清单

运行时由 [`src/skins.ts`](src/skins.ts) 的 `SKINS` 决定。正式模型到位后：

1. 模型放入 `public/models/<skin-id>/`：`.moc3`、`.model3.json`、贴图、`.physics3.json`、
   `.cdi3.json`、动作、表情。
2. 在 `SKINS` 将对应正式绑定条目的 `status` 改为 `installed`，补全 `modelDir`、`modelJson`、`gaze`；
   照片木偶可保留为对照，或改回 `photo-test` 静态条目。
3. 按模型参数表核对 `ParamEyeBallX/Y`、`ParamAngleX/Y/Z`、`ParamBodyAngleX`。当前
   `src/live2d/lapplive2dmanager.ts` 使用 Haru 的 Head/Body 命中区和 Idle/TapBody 动作组，
   正式模型需要按清单增加动作能力声明。
4. 更新 `THIRD_PARTY_NOTICES.md`，确认参考图片、角色和 Live2D 授权。三视图本身不能直接生成 `.moc3`。

## 目录结构

```text
src/
  main.ts                  透明舞台、蒙版发布、指针交互、气泡
  photo-puppet-stage.ts    2.5D 照片木偶（base/head/eyes、摸头、点击、侧身散步）
  photo-stage.ts           静态照片备用渲染器
  pet-renderer.ts          共用接口
  skins.ts                 皮肤清单（默认 photo-primary）
  pet-core/                纯逻辑：视线、命中、气泡、照片呼吸、puppet-motion（含测试）
  live2d/                  官方 SDK 加载与渲染适配
  vendor/cubism-framework  官方 Cubism SDK for Web 5-r.5 源码
src-tauri/src/
  overlay.rs               Win32 全局光标、穿透、拖动、窗口样式
  overlay_logic.rs         蒙版/窗口摆放纯逻辑
  settings.rs              设置校验、JSON 持久化
  tray.rs / main.rs        托盘、菜单、窗口、自启动、命令
public/models/
  Haru/                    官方样例 Haru（仅验证）
  photo-primary/           dog.png + puppet/（base/head/eyes/walk-side/puppet.json）
  photo-cozy/dog.png       第二张参考图的精细抠图
public/core/, shaders/      官方 Cubism Core 5-r.5 与 shader
references/source/          用户的两张原始 JPG
scripts/                    env、verify、CDP 调试、图标、抠图、木偶分层脚本
docs/                       设计、计划、证据与验证记录
```

## 许可

- Live2D Cubism SDK for Web 5-r.5：`licenses/CubismSdkForWeb-5-r.5-LICENSE.md`、
  `licenses/CubismCore-LICENSE.md`、`src/vendor/cubism-framework/LICENSE.md`。
- Haru 样例数据：见 `THIRD_PARTY_NOTICES.md`；**仅用于开发验证**。发布许可例外与
  Expandable Application 等以 <https://www.live2d.com/en/sdk/license/> 为准。
- 两张贵宾犬参考图由用户提供并用于本机测试抠图/木偶；正式发行前确认图片与角色改编使用权。

本项目是技术样机，不是 Live2D Inc. 的官方产品或背书项目。
