# 糯米桌宠 · Windows 桌面宠物技术样机

基于 **Tauri 2 + Canvas 2D + 官方 Live2D Cubism SDK for Web** 的 Windows 透明桌面宠物样机。

当前默认皮肤是 **小白（XiaoBai）比熊犬**：白色卷毛、粉色胸背带的小狗，使用
[bhunter0921/XiaoBai-Public](https://github.com/bhunter0921/XiaoBai-Public) 的 **Apache-2.0
开源逐帧动画**。待机时眨眼摇尾，点头部会转头伸爪，点身体会小跳，拖动时四肢悬空轻摆，
“去散步”会播放自然步态并沿桌面走动。消息气泡现在固定在角色头顶正上方并带向下的小尾巴。

原先的穿衣照片小狗保留为非默认的 2.5D 照片木偶（只保留较克制的眨眼、视线跟随、呼吸和基础点击）；
Haru、静态趴卧小狗继续作为对照。小白是**逐帧 2D 卡通动画，不是 Live2D**。

![小白比熊的开源动画与锚定气泡预览](docs/evidence/xiaobai-preview.png)

> 以上是真实 Canvas 透明帧合成到演示背景上的预览，不是整屏截图。
> 毛发抠图对比见 [`photo-test-preview.png`](docs/evidence/photo-test-preview.png)，
> 设置页见 [`settings.png`](docs/evidence/settings.png)。

## 当前状态（v0.1.6-prototype）

开发机：Windows 10 家庭中文版 19045 x64。目标安装机器是 Windows 11 家庭中文版 26H2 x64
（用户截图 build 26300.10251）；**本机验证不能替代 Win11 实机验收**。

已实现并验证：

- 透明、无边框、置顶、不显示在任务栏的窗口；默认大小 **60%**，范围 **25%–100%**
- **默认：小白 · 比熊犬（xiaobai-bichon，“开源逐帧动画”）**
  - `idle`：9 帧、1620ms 循环，眨眼、呼吸和轻微摇尾
  - `roam`：16 帧、1440ms 的自然四足步态；“去散步”时向右走原画，向左走水平镜像
  - `click-left`：18 帧、1230ms 的转头伸爪回应，按点击侧向镜像（等价上游 click-right）
  - `double-jump`：21 帧、1920ms，点身体时的小跳反应
  - `drag`：48 帧、1920ms，拖动时的悬空轻摆循环
  - `look-around`：15 帧、2670ms，安静待机一段时间后偶尔探头张望
- **气泡跟随**：取实际渲染 alpha 掩模的最上方有效像素作为锚点，气泡底边悬在其上方 10px，
  带向下尾巴；跳跃/转头/走路时随轮廓重新定位，窗口移动时随窗口一起走
- **2.5D 照片木偶（photo-primary，非默认）**：包含完整耳缘的精细软毛 cutout、眨眼、
  眼神/头部微跟随、呼吸和基础点击，不再执行 v0.1.5 的照片侧身行走/闭眼摸头方法
- **趴卧小狗（photo-cozy）**：第二张照片的精细毛发抠图，静态 + 轻微呼吸/浮动
- **Haru（haru-sample）与原有 Live2D 加载器**：呼吸、眨眼、物理、表情、视线对照
- 左键拖动、松开保存位置、启动恢复位置、右下角复位；双屏/负坐标显示器 clamp
- 设置**不用保存**：滑块、复选框、皮肤单选、开机自启均立即生效并落盘；皮肤切换即时重载
- 托盘与右键菜单“摸摸头”“去散步”“设置…”“回到右下角”“退出”；单实例
- 设置页：6 项皮肤清单（小白、穿衣照片、趴卧照片、Haru、两个正式绑定占位）

尚未就绪：

- 用户两只贵宾犬的正式分层 PSD、Cubism 绑定和 `.moc3`
- Windows 11 26H2 目标机安装/运行复验；真实物理鼠标最终观感复验
- 全屏应用避让、自动更新、安装包代码签名

修复与验证记录：
[v0.1.6 小白与气泡](docs/verification/2026-12-24-v0.1.6-xiaobai-and-bubbles.md) ·
[v0.1.5 摸头与散步（照片木偶，已被本期替代）](docs/verification/2026-12-24-v0.1.5-interactions.md) ·
[v0.1.4 即时设置](docs/verification/2026-12-24-v0.1.4-live-settings.md) ·
[v0.1.3 照片木偶](docs/verification/2026-12-24-v0.1.3-photo-puppet.md) ·
[v0.1.2 默认大小](docs/verification/2026-12-24-v0.1.2-default-size.md) ·
[v0.1.1 悬停消失修复](docs/verification/2026-12-24-v0.1.1-photo-skins.md) ·
[首版验证](docs/verification/2026-12-24-local-runtime.md)。

## 小白：开源动画与许可

- 上游：<https://github.com/bhunter0921/XiaoBai-Public>，作者 **bhunter0921**
- 许可证：**Apache-2.0**；使用提交 `491ee5a9e6aa79193f76701a0f8ea7ebd8ac3d0f`（v0.2.0 RC1）
- 本机使用其中的 6 段 APNG（`idle`、`roam`、`d02-click-left-v0.1`、`d01-drag-v0.1`、
  `d06-double-jump-v0.1`、`c01-look-around-v0.1`）；未重画帧，只重打包为无损 WebP 图集并保留
  原始逐帧时长。来源哈希、帧时和循环标记见
  [`public/models/xiaobai-bichon/manifest.json`](public/models/xiaobai-bichon/manifest.json)。
- 许可与 NOTICE：[`licenses/XiaoBai-Apache-2.0.txt`](licenses/XiaoBai-Apache-2.0.txt)、
  [`licenses/XiaoBai-NOTICE.txt`](licenses/XiaoBai-NOTICE.txt)、
  [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。
- 重新生成：

  ```powershell
  python scripts/build_xiaobai_sprites.py --source C:\path\to\XiaoBai-Public
  ```

  `src/xiaobai-stage.ts` 用 Canvas 2D 按 `durations` 选取图集帧；
  `src/pet-core/sprite-animation.ts` 负责循环回绕与单次末帧。状态机：
  `idle` ↔ `look-around`（安静待机 9–15.5s 后） / `click-left` / `double-jump` / `drag` / `roam`。
- 散步速度 100% 时 112 窗口像素/秒，随显示缩放变化；复用 Rust
  `walk_margins` / `move_pet_by` / `finish_walk`，只横向移动当前显示器工作区内，结束时保存位置。
- 调研过并放弃：Live2D 官方 Wanko（Free Material License，红碗卡通白狗，离照片较远，未打包）；
  `matafei/live2d-dog`（没有 LICENSE，不使用）；Petdex 多个白狗（作者/许可需逐一确认）。
  没有引入任何来源不明或许可不清的动画。

## 消息气泡修复

旧实现把 `#bubble` 固定在窗口的 `top:5.5%; left:50%`，所以 25% 大小或角色位于窗口下部时，
气泡远远挂在窗口顶部；也没有指向角色的尾巴。

现在：

- `publishMask` 同时从实际 alpha 掩模求最上方有效行和中心 x，记作 `speechAnchor`
- `positionBubble()` 把气泡底边放在锚点上方 10px（空间不够时夹在窗口内），底部添加 CSS 三角形尾巴
- 每次掩模更新（约 110ms）和每帧都重新定位；窗口内 DOM 随原生窗口移动
- 因锚点来自实际轮廓，对小白、起跳/转头/侧身散步、照片木偶和 Haru 同样有效

证据：`docs/evidence/xiaobai-petting-alpha.png`（摸头气泡带尾巴位于头顶）、
`xiaobai-jump-alpha.png`、`xiaobai-walking-alpha.png`（气泡贴着行走的侧身小白）。

## 保留的照片素材

- 原图在 `references/source/`；`scripts/build_photo_cutouts.py` 用 U2Net 软 alpha 抠图，
  穿衣小狗保留完整耳缘/头顶绒毛并做颜色去污染；趴卧小狗用亮度加权 U2Net 毛尖边去掉沙发灰晕。
  预览 [`photo-test-preview.png`](docs/evidence/photo-test-preview.png)。
- `scripts/build_photo_puppet.py` 生成 base/head/eye 图层和 `puppet.json`。
  v0.1.5 的照片侧走与闭眼摸头已从 `PhotoPuppetStage` 移除，避免不自然的变形；
  `photo-primary` 仍可切换，但不再是默认。
- 素材准备依赖见 [`scripts/requirements-assets.txt`](scripts/requirements-assets.txt)；
  仅生成素材需要，首次 U2Net 运行会下载模型权重。
- Haru 属 Live2D 官方样例数据，仅用于开发验证；商业发布前需替换为有合适许可的模型。

## 仓库位置与版本管理

`windres` 不能读取含中文的路径，因此实际仓库在纯英文路径，工作区入口是目录联接：

```text
F:\小红书\live2d-pet  ──junction──▶  F:\nuomi-live2d-pet
```

请使用 `F:\nuomi-live2d-pet` 执行工具。独立 Git 仓库不修改父项目分支/历史。
当前分支 `main`，标签 `v0.1.6-prototype`。

## 开发与测试

```powershell
cd F:\nuomi-live2d-pet
. .\scripts\env.ps1
pnpm install
pnpm tauri dev
.\scripts\verify.ps1
```

v0.1.6 验证结果：

- Vitest：**36 通过**（新增 sprite-animation 4、XiaoBai 默认皮肤 1）
- Cargo：**14 通过**（蒙版、窗口摆放、设置持久化、默认皮肤白名单）
- `pnpm typecheck` 与 `pnpm build` 通过；GNU 链接的 `multiple non-default manifests` 警告仍存在；
  正式发行建议使用 MSVC 重建并复验 manifest。

调试：`__NUOMI_PET__.getSnapshot()`、`forceBlink()`、`triggerReaction()`、`triggerPetting()`、
`walk()`、`startWalk(dir, ms)`、`stopWalk()`、`setDragging(bool)`、`debugSetScale(scale)`。
`getSnapshot().puppet` 对小白实际是动画状态 `{animation, frame, frameCount, mirrored, walking, dragging}`。

## 本机测试安装包（v0.1.6）

有效产物在 `artifacts/v0.1.6-prototype/`，不纳入 Git 源码历史，对应标签 `v0.1.6-prototype`：

| 文件 | 大小 | SHA-256 |
|---|---|---|
| `Nuomi-Pet-0.1.6-prototype-x64-setup.exe` | 17,514,421 字节 | `038bbbf9c5cb7b0c3f97052ad99086bbbd8d7f856a0f2029707dcca3a80d0fca` |
| `Nuomi-Pet-0.1.6-prototype-x64-portable.zip` | 19,663,039 字节 | `1bc991b89cbdf08f0bcd9be5df2646f2f3f0f9d5c11a3ca49133c9a03e5aa3ec` |

便携版含 `nuomi-pet.exe` 38,607,478 字节、`WebView2Loader.dll` 160,880 字节；
小白资源总大小约 6.3MB。**未签名、未在 Windows 11 实机验证；仅用于本阶段本机测试**。
本机已验证静默安装/卸载（v0.1.6，退出码 0）；release 已验证小白默认加载、点头部伸爪、
气泡随头顶定位、短散步移动并保存位置。

本机保存的缩放已恢复为 **60%**（小白默认更清楚），位置 (993,0) 来自运行验证；新装默认 60%，
范围 25%–100%。安装验证后本机未留下已安装应用。

## 正式 Live2D 皮肤接入

`src/skins.ts` 的 `SKINS` 是运行时清单。正式 `.moc3` 到位后：放到
`public/models/<skin-id>/`，在清单把对应 `not-installed` 条目的 `status` 改为 `installed`、补全
`modelDir`/`modelJson`/`gaze`，按模型参数表核对视线与动作组，更新 `THIRD_PARTY_NOTICES.md`。
三视图本身不能直接生成 `.moc3`；小白的逐帧动画也不能替代正式 Live2D 绑定。

## 目录结构

```text
src/
  main.ts                  透明舞台、蒙版发布、锚定气泡、指针交互
  xiaobai-stage.ts         小白动画状态机 + WebP 图集渲染器（默认）
  photo-puppet-stage.ts    简化后的 2.5D 照片木偶（非默认）
  photo-stage.ts           静态照片备用渲染器
  pet-core/                视线、命中、气泡、puppet-motion、sprite-animation（含测试）
  live2d/                  官方 Cubism SDK 加载/渲染适配
src-tauri/src/             overlay、walk 命令、tray、settings.rs
public/models/
  xiaobai-bichon/          6 张无损 WebP 图集 + manifest.json + NOTICE
  photo-primary/           精细 cutout + puppet 图层
  photo-cozy/              精细 cutout
  Haru/                    官方 Live2D 样例（仅验证）
licenses/                   Live2D 与 XiaoBai Apache-2.0 / NOTICE
scripts/                    env、verify、CDP、抠图、照片木偶、小白图集构建
docs/evidence/              预览与截图；docs/verification/ 验收记录
```

## 许可摘要

- XiaoBai / 小白：Copyright 2026 bhunter0921，Apache-2.0，需保留 LICENSE、NOTICE 与修改说明；
  本项目不是 XiaoBai 官方产品。
- Live2D Cubism SDK / Core / Haru 样例：见 `licenses/` 与 `THIRD_PARTY_NOTICES.md`；
  正式发布须按 <https://www.live2d.com/en/sdk/license/> 确认适用条款，不得将 Haru 作为自有模型发布。
- 两张贵宾犬参考 JPG 由用户提供用于本机抠图；正式发行前确认图片与角色改编使用权。
