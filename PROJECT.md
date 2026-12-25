# 糯米桌宠（Nuomi Pet）

> 一个运行在 Windows 桌面上的本地优先透明桌宠：10 只可交互的逐帧动画小狗和小猫，支持导入自定义动画包、多种原画额外动作、喝水提醒、自动保存设置与一键卸载。

[GitHub 仓库](https://github.com/z3yc/nuomi) · [最新版本 v0.1.15-prototype](https://github.com/z3yc/nuomi/releases/tag/v0.1.15-prototype) · [更新日志](CHANGELOG.md) · [第三方声明](THIRD_PARTY_NOTICES.md)

![五只开源猫咪](docs/evidence/cats-5-preview.png)

## 项目简介

糯米桌宠是一个用 **Tauri 2 + Rust + TypeScript + Canvas 2D** 写的 Windows 透明桌宠。
它没有服务器依赖，所有素材都在本地，设置、位置、导入的宠物包都保存在当前用户目录。
默认打开时是一只 **30% 大小的白色比熊犬“小白”**。

应用内置 **10 只逐帧动画伙伴**（没有未安装占位卡片，没有 Live2D 皮肤）：

| 类型 | 名称 | 素材 / 许可 |
|---|---|---|
| 小狗（默认） | 小白 · 比熊犬 | [XiaoBai-Public](https://github.com/bhunter0921/XiaoBai-Public)，**Apache-2.0** |
| 小狗 | 蒲公英 · 萨摩耶 | [Petdex](https://petdex.dev/pets/dandelion)，作者 Jason D.，商业可用声明* |
| 小狗 | 洛奇 · 柯基 | [Petdex](https://petdex.dev/pets/rocky-4)，作者 Ken H.，商业可用声明* |
| 小狗 | 元元 · 泰迪 | [Petdex](https://petdex.dev/pets/yuanyuan-work)，作者 yubin g.，商业可用声明* |
| 小狗 | 胖球 · 奶油小狗 | [Petdex](https://petdex.dev/pets/pangqiu)，作者 mingke z.，商业可用声明* |
| 小猫 | 团团 · 橘白小猫 | [JbBom/tuantuan-codex-pet](https://github.com/JbBom/tuantuan-codex-pet)，**MIT** |
| 小猫 | 天花花 · 三花小猫 | [D1a0y1bb/Tian-Hua-Hua-Codex-Pet](https://github.com/D1a0y1bb/Tian-Hua-Hua-Codex-Pet)，**MIT** |
| 小猫 | 点点 · 虎斑小猫 | [LLLucasXU/diandian-codex-pet](https://github.com/LLLucasXU/diandian-codex-pet)，**MIT** |
| 小猫 | Mimi · 银虎斑 | [Spacebody/mimi-codex-pet](https://github.com/Spacebody/mimi-codex-pet)，**MIT** |
| 小猫 | 耄耋 · 橘白猫 | [Octane0411/maodie-codex-pet](https://github.com/Octane0411/maodie-codex-pet)，**美术 CC BY 4.0**（代码 MIT） |

> \* Petdex 的 `commercial=1` 只代表提交者向 Petdex 声明了可商用许可（CC0 / CC-BY / CC-BY-SA 之一），
> 公共接口不返回具体类型；对外商业再分发前请向作者或来源页确认。
> 明确开源的是小白（Apache-2.0）和五只猫（4 MIT + Maodie CC BY 4.0）。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
> 与 [licenses/](licenses/)。

![五只内置小狗](docs/evidence/dogs-5-preview.png)

## 功能特性

- **透明无边框桌宠**：始终置顶、窗口透明、鼠标可穿透空白区域，只在宠物实际像素上响应点击。
- **10 只内置逐帧动画**：默认 30% 大小（可调 25%–100%）；点头部/摸头、点身体小跳、右键或托盘“去散步”；
  小白有独立的拖动悬空动画，其余角色拖动时保持待机。
- **更多原画动作**（v0.1.15）：4 只 Petdex 格式小狗和 5 只猫各有 `failed`（委屈一下）、
  `running`（忙起来）、`review`（检查一下）三个额外原画动作；右键/托盘“换个动作”随机播放，
  安静待机也会随机混入；逐帧、原速、播完回 idle。当前原素材里没有 sleep，因此没有伪造睡觉；
  小白原画 6 段动作已全部使用，无额外动作。用户反馈“太丑”的奇多·约克夏已删除。
- **拖动到屏幕边缘**：按渲染出的可见轮廓 clamp，而不是整个透明窗口矩形；左右能贴到物理屏幕边缘，
  复位/散步也用同一套可见轮廓边界。
- **消息气泡**：气泡锚定到实际 alpha 轮廓最高像素，随跳跃/挥手/散步移动，带指向宠物的小尾巴。
- **导入 `.zip` 动画包**：设置页选择 zip；只支持两种格式，并明确提示不支持的文件类型：
  - Petdex / Codex 宠物包：`pet.json` + `spritesheet.webp`/`.png`（标准 8 列 × 192×208 单元格）；
  - 糯米动画包：`manifest.json`（带 `roles`）+ WebP/PNG 图集。
  - **不支持** Live2D `.moc3`/`.model3.json`、PSD、视频、GIF、单张图片。导入项有“已导入”标签和“删除”按钮。
- **喝水提醒**（v0.1.13）：
  - 默认每天 **2 L（2000 ml）**、每 **90 分钟**提醒一次、默认只在 **08:00–22:00** 提醒；
  - 每日目标、间隔、开始/结束时间均可在设置页修改，保存后从当前时间重新计时；
  - 到点桌宠气泡显示“该喝水啦～今天目标 2 L（2000 ml）”；点击气泡或桌宠即关闭，
    不点击则 **5 分钟自动消失**；关闭后下一次提醒 +90 分钟；
  - 只提醒，不追踪实际饮水量。
- **设置即时生效**：大小、始终置顶、开机自启、调试信息、皮肤、喝水设置全部自动保存，无保存按钮。
- **一键卸载（安装版）**：设置页“卸载糯米桌宠”按钮、开始菜单“卸载糯米桌宠”快捷方式、
  Windows“设置 → 应用”卸载项；卸载器由 NSIS 生成。
- **系统托盘 / 右键菜单**：摸摸头、去散步、换个动作、设置…、回到右下角、退出；开机自启可选。
- **本地化存储**：配置保存在 `%APPDATA%\com.nuomipet.desktop\settings.json`，
  导入的宠物保存在同目录 `imports/`；不联网、不上传用户数据。


## 界面预览

| 设置页（喝水提醒 / 外观） | 喝水提醒气泡 | 卸载入口 |
|---|---|---|
| ![设置页](docs/evidence/settings-hydration.png) | ![喝水提醒](docs/evidence/hydration-reminder.png) | ![卸载](docs/evidence/settings-uninstall.png) |

> 以上截图和 alpha 预览来自 Windows 10 x64 开发机（1920×1080，125% 缩放）。
> 目标 Windows 11 26H2 实机尚未最终复验。

## 下载与运行

### 普通用户

前往 [Releases](https://github.com/z3yc/nuomi/releases) 下载最新安装包或便携包：

| 文件 | 说明 |
|---|---|
| `Nuomi-Pet-0.1.15-prototype-x64-setup.exe` | **推荐**：Windows x64 安装包，安装后可卸载/自启 |
| `Nuomi-Pet-0.1.15-prototype-x64-portable.zip` | 免安装便携版：完整解压后运行 `nuomi-pet.exe`（需与 `WebView2Loader.dll` 放在一起） |

系统要求：**64 位 Windows 10 / Windows 11**；需要 Microsoft Edge **WebView2 Runtime**
（Windows 11 通常自带，Windows 10 可从微软官网安装 Evergreen Runtime）。

当前安装包**未做代码签名**，SmartScreen 可能提示；确认来源可信后选择“更多信息 → 仍要运行”。
便携版没有卸载器，删除解压目录即可。

### 从旧版本升级（不用手动卸载）

**已实测从 v0.1.14 直接安装 v0.1.15：旧文件被替换、卸载登记版本更新、开始菜单卸载快捷方式保留、
设置与导入的宠物数据不变。** 因此最省事的做法就是直接双击新版安装包——不需要先去“应用和功能”
卸载旧版。

如果希望一键完成并自动校验，Release v0.1.15 还附带了升级脚本：

- `upgrade-nuomi.cmd`（双击入口）+ `upgrade-nuomi.ps1`（逻辑，兼容 Windows PowerShell 5.1）
- 把两个脚本和新版 setup 放在同一文件夹，双击 `upgrade-nuomi.cmd`：
  自动检测已安装版本 → 关闭运行中的桌宠 → 运行同目录最新版 setup（静默、当前用户）→
  校验卸载登记版本 → 启动新版；设置/导入数据不会被删除。
- 安装版本不低于安装包时提示“已安装”并退出；`-Force` 可强制重装，
  `-NoLaunch` 可不自动启动，`-InstallerPath <exe>` 可指定安装包。
- 不调用旧卸载器；旧版文件由新版安装包原地覆盖（保留 `%APPDATA%\com.nuomipet.desktop`）。
- 详细实测见 [UPGRADE 验证文档](docs/verification/2026-12-25-v0.1.15-upgrade.md)。

### 从源码运行

需要 Node.js 20+、pnpm、Rust、Tauri CLI 依赖，以及 Tauri 在 Windows 上的构建依赖。

```powershell
git clone https://github.com/z3yc/nuomi.git
cd nuomi
pnpm install
pnpm tauri dev
```

构建安装包（当前开发机使用 GNU 工具链）：

```powershell
. .\scripts\env.ps1
pnpm tauri build --target x86_64-pc-windows-gnu
```

验证：

```powershell
.\scripts\verify.ps1
```

## 项目结构

```text
src/
  main.ts                     主舞台：窗口、透明 Canvas、指针交互、拖动、散步、气泡、喝水提醒调度
  sprite-pet-stage.ts         逐帧动画状态机（角色 roles：idle/walk/pet/reaction/idleVariety/drag）
  pet-core/
    sprite-animation.ts       逐帧时长 → 当前帧索引
    hydration.ts              喝水提醒时间计算、默认值、格式化、清洗
    bubble.ts, gaze.ts, hit.ts ...  纯逻辑单元
  settings-main.ts            设置页交互、自动保存、导入/删除、卸载入口
settings.html / index.html    设置页 / 透明舞台入口
src-tauri/src/
  main.rs                     Tauri 命令注册、设置事件、launch_uninstaller
  overlay.rs / overlay_logic.rs  Win32 点击穿透、拖动、可见轮廓边界、散步 clamp、额外可点矩形
  settings.rs                 设置持久化、皮肤白名单、HydrationSettings 清洗
  imports.rs                  zip 导入校验（安全路径/大小）、Petdex→Nuomi 清单转换、data URL 加载
  tray.rs                     托盘、右键菜单
  nsis-hooks.nsh              NSIS 安装钩子：创建开始菜单“卸载糯米桌宠”
public/models/                8 套内置图集 + manifest + NOTICE/LICENSE
scripts/                      verify / env / CDP 验证 / 图集重建 / 资源构建
licenses/                     第三方许可证全文与声明
docs/                         验证文档、截图/alpha 证据
```

### 数据流（简述）

1. 启动：`main.ts` 读取 `get_settings` → 按 `skinId` 加载 `public/models/<id>/manifest.json` → 创建
   `SpritePetStage`。
2. 指针：Rust `overlay.rs` 用最新 alpha 蒙版 + 可选额外点击矩形决定窗口是否穿透；点击在 Web 层触发角色动作。
3. 拖动/散步：Rust 用蒙版可见边界（`visible_bounds`）clamp 窗口位置；`walk_margins` / `move_pet_by`
   同步驱动真实窗口移动，结束时保存位置。
4. 设置：Web 设置页 `save_settings` → Rust store 写盘并发出 `pet-settings-changed` → 主窗口即时应用；
   更换皮肤时主 WebView reload。
5. 喝水：主窗口 `pet-core/hydration.ts` 计算 nextAt，写入 localStorage 并在到点时显示气泡；
   气泡和桌宠均可点击关闭，5 分钟自动消失。

## 喝水提醒默认值与规则

| 字段 | 默认值 | 允许范围 |
|---|---|---|
| 每日目标 `dailyMl` | 2000 ml（2 L） | 500–6000 ml |
| 提醒间隔 `intervalMinutes` | 90 分钟 | 15–360 分钟 |
| 提醒开始 `start` | 08:00 | 24 小时制 `HH:MM` |
| 提醒结束 `end` | 22:00 | 必须晚于开始时间 |

下一提醒 = 本次关闭（点击或 5 分钟自动消失）时间 + 间隔；如果超过当天结束时间则顺延到下一个
开始时间。应用关闭期间错过的提醒不补发。仅提醒，不记录实际喝水量。

## 导入动画包格式

### 1. Petdex / Codex 宠物包（`.zip`）

- `pet.json` + 同目录 `spritesheet.webp` 或 `spritesheet.png`
- 标准 8 列、每格 192×208（至少 7 行）
- 导入后映射为 6 个状态：idle（0）、run-right（1）、run-left（2）、wave（3）、
  jump（4）、waiting（6）

### 2. 糯米动画包（`.zip`）

- `manifest.json`（version 1/2，canvas、roles、animations、durations）
- roles 至少包含 `idle` 与 `walkRight`；可选 `walkLeft`、`pet`、`reaction`、`drag`、idleVariety`
- 可选 `extras: [{animation,label}]`，让导入的糯米动画包也提供额外一次性动作
- 图集为同目录的 `.webp` / `.png`

安全限制：zip 最大 40MB、解压总量 90MB、单文件 30MB、最多 200 项；拒绝 `..` 等危险路径。
导入保存为 `imported-<hash>` 并自动切换；当前皮肤被删除时自动回默认小白。

## 开发与测试

- 前端单元测试：**Vitest 41 项通过**（动画时间、皮肤清单、喝水调度、气泡、命中、gaze 等）
- Rust 单元测试：**Cargo 24 项通过**（窗口边界、可见轮廓、导入校验、设置/喝水默认值与清洗等）
- `pnpm typecheck`、`pnpm build`、`scripts/verify.ps1`、`pnpm tauri build` 通过
- Release 人工冒烟：10 个皮肤（5 狗 + 5 猫）；新猫加载；`failed/running/review` 额外动作
  通过 API/“换个动作”逻辑播放并回 idle；喝水弹窗与点击关闭；v0.1.15 安装/卸载冒烟
- 修正：v0.1.15 的发行包由本机 Windows 10 x64 构建；未在所有发行物上重跑全部人工冒烟项
- 已知环境：开发机 Windows 10 19045 x64；目标 Windows 11 26H2 尚未实机最终验收；
  真实物理鼠标手感与 5 分钟无人等待未复验（自动消失回调用缩短计时器验证，常量 300000ms 由单测锁定）
- GNU 工具链链接时会有 `multiple non-default manifests` 警告；正式发布建议用 MSVC 工具链重建并复验

详细验证记录：
[v0.1.15 五猫与额外动作](docs/verification/2026-12-25-v0.1.15-more-cats-and-extras.md) ·
[v0.1.14 MIT 猫与文案](docs/verification/2026-12-25-v0.1.14-mit-cats.md) ·
[v0.1.13 喝水提醒](docs/verification/2026-12-25-v0.1.13-hydration-reminder.md) ·
[v0.1.12 点击卸载](docs/verification/2026-12-25-v0.1.12-click-uninstall.md) ·
[v0.1.11 四猫（已替换）](docs/verification/2026-12-25-v0.1.11-built-in-cats.md) ·
[v0.1.10 奶油色小狗](docs/verification/2026-12-25-v0.1.10-more-cream-dogs.md) ·
[v0.1.9 默认 30% 与导入](docs/verification/2026-12-25-v0.1.9-import-and-30-percent.md) ·
[v0.1.8 屏幕边缘拖动](docs/verification/2026-12-25-v0.1.8-edge-drag.md) ·
[v0.1.7 四只内置狗](docs/verification/2026-12-25-v0.1.7-built-in-dogs.md) ·
[更早记录](docs/verification/)。

## 许可与署名

- **代码**：本仓库自身代码目前没有单独声明开源许可证；如要再分发/商用，请先补充 LICENSE。
- **XiaoBai / 小白**：Copyright 2026 bhunter0921，**Apache-2.0**；保留
  `licenses/XiaoBai-Apache-2.0.txt`、`licenses/XiaoBai-NOTICE.txt`。
- **团团 / 天花花 / 点点 / Mimi**：© 2026 JbBom / D1a0y1bb / LLLucasXU / Jerry (Spacebody)，
  **MIT License**；保留完整 MIT 文本。
- **耄耋**：© 2026 Octane0411，美术素材 CC BY 4.0、上游代码 MIT；保留 `LICENSE-ASSETS`、
  `NOTICE.md`（含非官方同人/角色权利提示；商业复用需另行确认肖像/名称相关权利）。
- **4 只 Petdex 小狗**：作者 Jason D. / Ken H. / yubin g. / mingke z.；
  Petdex 可商用声明（具体许可类型需向作者确认）。
- **已移除**：Cheeto（lydia-kim，约克夏）、v0.1.11 的四只 Petdex 猫、Arya（MIT 但用户不喜欢）。
- 未随仓库发布的旧人像/贵宾犬原图仍保存在 `references/source/`（仅素材记录，未用于内置皮肤）。
- 第三方完整说明：[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)、
  [licenses/](licenses/)。

## 当前边界 / Roadmap

- [ ] Windows 11 26H2 实机安装与运行验收（当前只在 Windows 10 开发机验证）
- [ ] 真实物理鼠标拖到屏幕边缘的手感复验
- [ ] MSVC 签名发布、全屏应用避让、自动更新
- [ ] 用户贵宾犬的正式分层 PSD / Cubism `.moc3` 绑定（不是当前阶段范围）
- [ ] 导入包的作者/许可元数据展示与更多格式

## 版本与历史

当前源码版本：**v0.1.15-prototype**（2026-12-25）。
版本标签从 `v0.1.7-prototype` 到 `v0.1.15-prototype` 均保留在 Git 中；
完整迭代见 [CHANGELOG.md](CHANGELOG.md)。
