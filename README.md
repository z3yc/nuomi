# 糯米桌宠 · Windows 桌面宠物

项目总览与架构说明见 [PROJECT.md](PROJECT.md)。

基于 **Tauri 2 + Canvas 2D** 的 Windows 透明桌面宠物。应用内置 **10 只可交互的逐帧动画伙伴**：
默认的 **小白 · 比熊犬**（Apache-2.0 开源）；另外 4 只 Petdex 社区小狗
**元元 · 泰迪**、**胖球 · 奶油小狗**、**蒲公英 · 萨摩耶**、**洛奇 · 柯基**；
以及 5 只 **开源小猫** **团团 · 橘白小猫**（MIT，JbBom）、**天花花 · 三花小猫**（MIT，D1a0y1bb）、
**点点 · 虎斑小猫**（MIT，LLLucasXU）、**Mimi · 银虎斑**（MIT，Jerry/Spacebody）、
**耄耋 · 橘白猫**（美术 CC BY 4.0，Octane0411）。
原来的两个照片狗、Haru 示例和两个“模型未安装”
占位卡片已全部移除，不再是内置皮肤。

![五只应用自带小狗：小白、蒲公英、元元、胖球、洛奇](docs/evidence/dogs-5-preview.png)

![五只开源猫咪：团团、天花花、点点、Mimi、耄耋](docs/evidence/cats-5-preview.png)

> 图片是真实 Canvas 透明帧合成到演示背景上的预览，不是整屏截图。
> 设置页见 [`docs/evidence/settings.png`](docs/evidence/settings.png)。

## 当前状态（v0.1.15-prototype）

开发机：Windows 10 家庭中文版 19045 x64。目标安装机器是 Windows 11 家庭中文版 26H2 x64
（用户截图 build 26300.10251）；**本机验证不能替代 Win11 实机验收**。

已实现并验证：

- 透明、无边框、置顶、不显示在任务栏的窗口；**打开默认 30%**，范围 **25%–100%**
- **十只内置伙伴全部已安装、可交互**（5 只狗 + 5 只开源猫；奇多·约克夏已移除）：
  - 点头部 → “摸摸头～”，播放各角色的挥手/伸爪回应（单次）
  - 点身体 → 小跳一下，显示“好舒服呀！”
  - 右键或托盘“去散步” → 用各自原画步态沿桌面底部实际行走约 5 秒，点击可停；结束时保存位置
  - 安静待机 9–15.5 秒会随机出现张望（小白）或原画额外动作（其余伙伴）
  - **额外动作**：右键/托盘“换个动作”播放各角色原有动作；Petdex 格式的 4 只狗和 5 只猫都有
    `failed`（委屈一下）、`running`（忙起来）、`review`（检查一下）三种原画动作（逐帧、
    原速、一次后回 idle），也会随机混入安静待机的变化。小白没有未使用的原始动作。
  - 原素材包**没有睡觉动作**，因此没有伪造 sleep；Mimi/Maodie 的 16 方向 look 是注视姿态，
    不是独立动作，未作为动作接入。
  - 小白拖动时四肢悬空轻摆；其余 Petdex 格式伙伴没有拖动专属动作，拖动时保持待机，不伪造动作
- **消息气泡跟随**：按实际渲染 alpha 掩模的最上方有效像素定位，底边悬在宠物上方约 10px，
  带向下尖角；跳起/挥手/走动时随轮廓更新，原生窗口移动时随窗口一起走
- **设置即时生效，不用保存**：大小、置顶、自启、皮肤单选均立即写盘并应用
- 皮肤清单只有 10 只内置狗猫，无照片测试、Live2D 示例或未安装占位；
  小猫标签为 `MIT 开源` / `CC BY 4.0 开源`
- **导入小狗**（设置页）：从本地选 `.zip`；仅支持 Petdex/Codex 宠物包或糯米动画包，
  不支持类型会在选择前后明确提示并拒绝
- **安装版可一键卸载**：设置页“卸载”卡片点“卸载糯米桌宠”→ 确认 → 启动 Windows
  卸载程序并关闭桌宠；开始菜单有“卸载糯米桌宠”快捷方式，Windows“应用和功能”也有条目。
  便携版点该按钮只提示“直接删除解压文件夹”，不会退出。
- **喝水提醒**（设置页“喝水提醒”卡片）：默认每日 **2 L（2000 ml）**、每 **90 分钟**提醒、
  默认只在 **08:00–22:00** 提醒；可改目标 ml、间隔分钟和开始/结束时间。
  到点桌宠气泡显示“该喝水啦～今天目标 2 L（2000 ml）”，**点击气泡或桌宠**即关闭；
  不点击则 **5 分钟自动消失**。修改后从当前时间重新计时；只提醒，不记录实际饮水量。
- 左键拖动、松开保存位置、启动恢复位置、右下角复位；**按可见小狗轮廓 clamp，能拖到屏幕左右端**
  （透明窗口留白可伸出屏幕，不再被整个窗口矩形挡住）；散步/复位同样按可见轮廓计算；单实例
- 托盘与右键菜单：“摸摸头”“去散步”“设置…”“回到右下角”“退出”

尚未就绪：

- 用户两只贵宾犬的正式分层 PSD / Cubism `.moc3` 绑定（本期不提供 Live2D 皮肤）
- Windows 11 26H2 目标机安装/运行复验；真实物理鼠标最终手感复验
- 全屏应用避让、自动更新、安装包代码签名

验证记录：
[v0.1.15 旧版升级脚本](docs/verification/2026-12-25-v0.1.15-upgrade.md) ·
[v0.1.15 五猫与额外动作](docs/verification/2026-12-25-v0.1.15-more-cats-and-extras.md) ·
[v0.1.14 MIT 开源猫与去掉“技术样机”](docs/verification/2026-12-25-v0.1.14-mit-cats.md) ·
[v0.1.13 喝水提醒](docs/verification/2026-12-25-v0.1.13-hydration-reminder.md) ·
[v0.1.12 点击卸载](docs/verification/2026-12-25-v0.1.12-click-uninstall.md) ·
[v0.1.11 内置四只猫](docs/verification/2026-12-25-v0.1.11-built-in-cats.md) ·
[v0.1.10 再添两只奶油小狗](docs/verification/2026-12-25-v0.1.10-more-cream-dogs.md) ·
[v0.1.9 默认 30% 与导入](docs/verification/2026-12-25-v0.1.9-import-and-30-percent.md) ·
[v0.1.8 可见轮廓边界拖动](docs/verification/2026-12-25-v0.1.8-edge-drag.md) ·
[v0.1.7 四只内置狗](docs/verification/2026-12-25-v0.1.7-built-in-dogs.md) ·
[v0.1.6 小白与气泡](docs/verification/2026-12-24-v0.1.6-xiaobai-and-bubbles.md) ·
[v0.1.5 照片木偶（已移除）](docs/verification/2026-12-24-v0.1.5-interactions.md) ·
[更早版本记录](docs/verification/)。

## 从旧版本升级（无需手动卸载）

**实测 v0.1.14 已安装时直接运行 v0.1.15 setup `/S` 即可原地升级**：文件被替换、
`DisplayVersion` 变为 0.1.15、卸载快捷方式保留、设置和导入数据不变。普通用户直接双击新版安装包即可。

也可以使用升级脚本（Release v0.1.15 附件）：
把 [`scripts/upgrade-nuomi.cmd`](scripts/upgrade-nuomi.cmd)、
[`scripts/upgrade-nuomi.ps1`](scripts/upgrade-nuomi.ps1) 和新版 setup 放同一文件夹，
双击 `.cmd`；自动检测已装版本 → 关闭运行中的桌宠 → 静默安装/升级 → 校验版本 → 启动新版。
脚本不会调用旧卸载器、不会删除用户数据；已在旧版 v0.1.14 上实测升级到 v0.1.15。
详见 [升级验证文档](docs/verification/2026-12-25-v0.1.15-upgrade.md)。

## 导入小狗（v0.1.9）

设置页的“导入小狗”卡片只接受 **.zip 动画包**：

1. **Petdex / Codex 宠物包**：`pet.json` + `spritesheet.webp` 或 `spritesheet.png`（标准
   8 列、每格 192×208，至少 7 行）。导入时转换为 6 状态清单（idle / run-right / run-left /
   wave / jump / waiting）。
2. **糯米动画包**：`manifest.json` + WebP/PNG 图集，`manifest.json` 需包含 `roles`
   （至少 `idle`、`walkRight`），animations 字段格式与内置清单相同。

**不支持**：Live2D `.moc3` / `.model3.json`、PSD、视频、GIF、单张图片。选错类型时设置页会显示
中文原因。导入包上限 40MB、解压上限 90MB；保存到应用配置目录的 `imports/`，自动以
`imported-<hash>` 为 id 加入皮肤列表并切换；导入项有“已导入”标签和“删除”按钮。
实现：`src-tauri/src/imports.rs`（zip 校验、Petdex 转换、data URL 清单、删除），
`src/settings-main.ts` / `settings.html`（导入卡片与文件选择）。

## 内置小狗与小猫

| 皮肤 | 角色与作者 | 来源 / 许可 | 专属动画 |
|---|---|---|---|
| `xiaobai-bichon`（默认）**小白 · 比熊犬** | 白色卷毛、粉色胸背带；bhunter0921 | [XiaoBai-Public](https://github.com/bhunter0921/XiaoBai-Public)，commit `491ee5a`，**Apache-2.0** | 9 帧 idle、16 帧 roam（左右镜像）、18 帧 click-left/right（伸爪）、21 帧 double-jump、48 帧 drag、15 帧 look-around |
| `dandelion-samoyed` **蒲公英 · 萨摩耶** | 奶油白长毛萨摩耶；**Jason D.** | [Petdex / dandelion](https://petdex.dev/pets/dandelion)，声明可商用许可* | idle 6 帧、run-right/left 各 8 帧、wave 4 帧、jump 5 帧、waiting 6 帧 |
| `rocky-corgi` **洛奇 · 柯基** | 黑棕白大耳卡迪根柯基、蓝眼、手绘粗描边；**Ken H.** | [Petdex / rocky](https://petdex.dev/pets/rocky-4)，声明可商用许可* | 同上 |
| `yuanyuan-teddy` **元元 · 泰迪** | 奶油白卷毛小泰迪、粉项圈、吐舌；**yubin g.** | [Petdex / yuanyuan-work](https://petdex.dev/pets/yuanyuan-work)，声明可商用许可* | 同上 |
| `pangqiu-cream` **胖球 · 奶油小狗** | 奶油色毛茸茸小狗、棕耳卷尾；**mingke z.** | [Petdex / pangqiu](https://petdex.dev/pets/pangqiu)，声明可商用许可* | 同上 |
| `tuantuan-kitten` **团团 · 橘白小猫** | 橘白短毛、圆脸大眼；**JbBom** | [JbBom/tuantuan-codex-pet](https://github.com/JbBom/tuantuan-codex-pet)，**MIT License** | idle 6 帧、run-right/left 各 8 帧、wave 4 帧、jump 5 帧、waiting 6 帧 |
| `tianhuahua-calico` **天花花 · 三花小猫** | 圆滚滚的三花、困困眼神、像素风；**D1a0y1bb** | [D1a0y1bb/Tian-Hua-Hua-Codex-Pet](https://github.com/D1a0y1bb/Tian-Hua-Hua-Codex-Pet)，**MIT License** | 同上 |
| `diandian-tabby` **点点 · 虎斑小猫** | 棕灰虎斑加白、眯眼休息的温和表情；**LLLucasXU** | [LLLucasXU/diandian-codex-pet](https://github.com/LLLucasXU/diandian-codex-pet)，**MIT License** | 同上 |
| `mimi-silver-tabby` **Mimi · 银虎斑** | 银虎斑美短小猫、亮绿色眼睛；**Jerry (Spacebody)** | [Spacebody/mimi-codex-pet](https://github.com/Spacebody/mimi-codex-pet)，**MIT License** | 同上 |
| `maodie-orange` **耄耋 · 橘白猫** | 圆头飞机耳、粉鼻眯眼、凶萌倔强的橘白猫；**Octane0411** | [Octane0411/maodie-codex-pet](https://github.com/Octane0411/maodie-codex-pet)，**美术 CC BY 4.0**（代码 MIT） | 同上 |

\* 四只 Petdex 狗通过 Petdex `commercial=1` 筛选选出，该筛选只包含作者声明了
CC0 / CC-BY / CC-BY-SA 等可商用许可的宠物；Petdex 公共接口不返回具体是哪一个许可类型。
在对外商业再分发前请向来源页/作者确认确切许可。详见
[`licenses/Petdex-dogs-NOTICE.txt`](licenses/Petdex-dogs-NOTICE.txt)、
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) 及各宠物目录里的 `NOTICE.txt`。
五只猫有作者原仓库明确许可：团团、天花花、点点、Mimi 为 MIT，耄耋为 CC BY 4.0（保留 NOTICE）。
完整文本见
[`licenses/Tuantuan-MIT.txt`](licenses/Tuantuan-MIT.txt)、
[`licenses/TianHuaHua-MIT.txt`](licenses/TianHuaHua-MIT.txt)、
[`licenses/Diandian-MIT.txt`](licenses/Diandian-MIT.txt)、
[`licenses/Mimi-MIT.txt`](licenses/Mimi-MIT.txt)、
[`licenses/Maodie-CC-BY-4.0.txt`](licenses/Maodie-CC-BY-4.0.txt) 和各猫目录的 `LICENSE.txt`。

- 小白动画取自上游 6 段 APNG，逐帧时长保持原样；原始文件未重画。
- Petdex 格式图集 8 列 × 11 行、每格 192×208；保留原画 9 个动作行
  （idle / run-right / run-left / wave / jump / failed / waiting / running / review），
  重打包为无损 WebP（1536×1872），不重画角色、不改帧像素。
  `scripts/build_petdex_dogs.py` 和 `scripts/build_mit_cats.py` 可重现。
- 许可文件：`licenses/XiaoBai-Apache-2.0.txt`、`licenses/XiaoBai-NOTICE.txt`、
  `licenses/Petdex-dogs-NOTICE.txt`。

## 逐帧动画状态机

[`src/sprite-pet-stage.ts`](src/sprite-pet-stage.ts) 的 `SpritePetStage` 统一渲染十只狗猫：

- 每个皮肤的 `manifest.json` 用 `roles` 指定：
  `idle`、`walkRight`、`walkLeft`（可选，没有则镜像右行）、`pet`（点头部/摸摸头）、
  `reaction`（点身体）、`drag`（可选）、`idleVariety`（安静待机随机）以及 `petMirror`
- `animations` 记录图集名、帧数、帧宽高、列数、`rowOffset`、每帧时长、循环标记；
  共享图集和独立图集都支持
- [`src/pet-core/sprite-animation.ts`](src/pet-core/sprite-animation.ts) 的 `frameAt`
  按原始逐帧时长选帧（非等长、循环回绕、单次末帧）；4 项单元测试
- 散步复用 Rust `walk_margins` / `move_pet_by` / `finish_walk`：只横向移动当前显示器
  工作区内，40ms 合批，结束时保存一次位置；速度 100% 时 112 窗口像素/秒，随缩放变化
- 无 `drag` role 的皮肤拖动时保持待机，不伪造悬空姿态
- 小白的 `roles.petMirror=true`，Petdex 的 `petMirror=false`（原图已有对应状态）
- `extras` 是可选的原始额外动作列表（`{animation,label}`）；当前 4 只 Petdex 狗和 5 只猫都有
  `failed` / `running` / `review` 三个一次性动作，托盘或右键“换个动作”随机播放一个，
  安静待机时也会随机混入；界面源素材没有 sleep 动作，不伪造。XiaoBai 无未使用原动作。

### 小白（XiaoBai）

上游 6 段 APNG 已转成无损 WebP 图集并保留原始帧时长，来源元数据在
`public/models/xiaobai-bichon/manifest.json`。重建：

```powershell
python scripts/build_xiaobai_sprites.py --source C:\path\to\XiaoBai-Public
```

### 四只 Petdex 狗与五只开源猫

`scripts/build_petdex_dogs.py --source-dir <下载并解压的四个 Petdex dog zip>` 会生成
`public/models/{dandelion-samoyed,rocky-corgi,yuanyuan-teddy,pangqiu-cream}/`
下的 `sheet.webp`、`manifest.json`、`NOTICE.txt`。
`scripts/build_mit_cats.py --codex-dir <五只猫原目录>` 生成
`public/models/{tuantuan-kitten,tianhuahua-calico,diandian-tabby,mimi-silver-tabby,maodie-orange}/`
与各自的许可证/notice。
图集尺寸 1536×1872；十只狗猫合计约 16MB。保留全部 9 个动作行；额外动作通过 `extras` 暴露。

```powershell
python scripts/build_petdex_dogs.py --source-dir C:\path\to\petdex-dogs
```

依赖只有 Pillow，见 `scripts/requirements-assets.txt`。

## 消息气泡

`src/main.ts` 在每次发布 alpha 掩模（约 110ms）时求最上方有效像素行及中心 x，作为
`speechAnchor`。`positionBubble()` 把气泡底边放到锚点上方 10px，并限制在窗口内；CSS 三角尾巴
指向宠物。因锚点来自真实轮廓，对十只狗猫、起跳、挥手、步态和窗口移动都生效。

证据：`docs/evidence/xiaobai-petting-alpha.png`、`docs/evidence/xiaobai-walking-alpha.png`、
`docs/evidence/dandelion-wave-alpha.png`、`docs/evidence/dogs-5-preview.png`、
`docs/evidence/cats-5-preview.png`。

## 已移除内容

v0.1.7 从皮肤清单、白名单和安装资源中移除了：
`photo-primary`（穿衣照片小狗）、`photo-cozy`（趴卧照片小狗）、`haru-sample`、
`maltese-primary` / `maltese-cozy`（未安装占位），以及相应
`public/models/photo-primary`、`photo-cozy`、`Haru` 资源目录。Git 历史与旧标签保留；
历史照片抠图/木偶脚本和未使用的 Live2D 运行时代码仍在仓库中作为存档，但没有任何内置皮肤引用，
不进入设置清单。Wanko 评估资源已删除。
v0.1.15 又移除了用户反馈“太丑”的奇多·约克夏（Cheeto）；v0.1.11 的 4 只 Petdex 猫和
开发中试用过的 Arya 也已移除。

## 开发与测试

```powershell
cd F:\nuomi-live2d-pet
. .\scripts\env.ps1
pnpm install
pnpm tauri dev
.\scripts\verify.ps1
```

v0.1.15 验证结果：

- Vitest：**41 通过**（原 35 + hydration 6：默认/清洗/时段/跨日/文字/5 分钟常量）
- Cargo：**24 通过**（原 21 + hydration 设置 2 + 额外点击矩形 1）
- `pnpm typecheck`、`pnpm build` 通过；GNU 链接的 `multiple non-default manifests`
  警告仍在；正式发行建议使用 MSVC 重建并复验 manifest

调试接口：`__NUOMI_PET__.getSnapshot()`（`puppet` 字段实际为帧动画状态
`{animation, frame, frameCount, mirrored, walking, dragging}`）、`forceBlink()`（仅小白）、
`triggerReaction()`、`triggerPetting()`、`walk()`、`startWalk(dir, ms)`、`stopWalk()`、
`setDragging(bool)`、`debugSetScale(scale)`、`getExtraActions()`、
`playExtraAction(id)`、`playRandomExtraAction()`。

## 本机测试安装包（v0.1.15）

有效产物在 `artifacts/v0.1.15-prototype/`，不纳入 Git 历史，对应标签 `v0.1.15-prototype`：

| 文件 | 大小 | SHA-256 |
|---|---|---|
| `Nuomi-Pet-0.1.15-prototype-x64-setup.exe` | 27,871,403 字节 | `c3d9e210e458785762ec6b07b49c8c657aa93b7979d6b342424ba53ec024de4d` |
| `Nuomi-Pet-0.1.15-prototype-x64-portable.zip` | 29,994,596 字节 | `bd76bd6627d0eb71ca4c89d5008f392500dda8ffc102cff5dd075b063685fecd` |

便携版含 `nuomi-pet.exe` 49,388,152 字节、`WebView2Loader.dll` 160,880 字节。
**未签名、未在 Windows 11 实机验证。** 本机已验证 10 只伙伴、5 只开源猫加载；
额外动作 `failed/running/review` 可播放并回 idle；没有伪造 sleep。
最终本机选择 **团团·橘白小猫**、30%、hydration 默认值、导入目录为空。
详见 [v0.1.15 验证文档](docs/verification/2026-12-25-v0.1.15-more-cats-and-extras.md)、
[五猫预览](docs/evidence/cats-5-preview.png)、[五狗预览](docs/evidence/dogs-5-preview.png)
与 [设置页](docs/evidence/settings.png)。

## 目录结构

```text
src/
  main.ts                  透明舞台、alpha 掩码、气泡锚点、指针交互、walk IPC
  sprite-pet-stage.ts      通用逐帧动画状态机（10 只内置狗猫共用；支持 extras）
  pet-core/sprite-animation.ts  逐帧时长→帧索引
  pet-core/__tests__/      动画时间、皮肤清单、气泡等测试
  skins.ts                 十只内置狗猫的单一清单来源
src-tauri/src/
  overlay.rs               Win32 光标/穿透/拖动 + walk_margins/move_pet_by/finish_walk
  settings.rs              设置持久化；SUPPORTED_SKINS 为十只内置狗猫
  tray.rs / main.rs        托盘、右键菜单、pet-command（pet/walk/extra）
public/models/
  xiaobai-bichon/          Apache-2.0 开源动画图集 + manifest + NOTICE
  dandelion-samoyed/       萨摩耶（Petdex）图集 + manifest + NOTICE
  rocky-corgi/             柯基（Petdex）
  yuanyuan-teddy/          泰迪（Petdex）
  pangqiu-cream/           奶油小狗（Petdex）
  tuantuan-kitten/         团团·橘白小猫（MIT，JbBom）
  tianhuahua-calico/       天花花·三花小猫（MIT，D1a0y1bb）
  diandian-tabby/          点点·虎斑小猫（MIT，LLLucasXU）
  mimi-silver-tabby/       Mimi·银虎斑（MIT，Jerry/Spacebody）
  maodie-orange/           耄耋·橘白猫（CC BY 4.0，Octane0411）
licenses/                  XiaoBai、Petdex 狗声明、Live2D SDK 存档许可
scripts/                   env、verify、CDP、小白/Petdex 图集重建；旧照片脚本仅存档
docs/evidence/             阵容与互动截图；docs/verification/ 验收
```

## 许可摘要

- **XiaoBai / 小白**：Copyright 2026 bhunter0921，Apache-2.0；保留 LICENSE、NOTICE 和修改说明。
- **Petdex 狗**：Dandelion © Jason D.、Rocky © Ken H.、
  元元 © yubin g.、胖球 © mingke z.；均经 Petdex 的
  可商用声明筛选。具体许可类型未由公共 API 返回，商业再分发前需确认；请保留作者署名与来源链接。
- **开源猫**：团团 © 2026 JbBom、天花花 © 2026 D1a0y1bb、点点 © 2026 LLLucasXU、
  Mimi © 2026 Jerry（Spacebody）均为作者原仓库 **MIT**；耄耋 © 2026 Octane0411，
  美术素材 **CC BY 4.0**、上游代码 MIT（保留 `LICENSE-ASSETS` 与 `NOTICE.md`）。
  完整文本已随包保存。v0.1.11 的四只 Petdex 猫、Arya、奇多均不再内置。
- **Live2D SDK**：仍随依赖存档（未删除源码；无当前内置皮肤使用）。若将来重新启用 Live2D，
  须按 `THIRD_PARTY_NOTICES.md` 与 `licenses/` 中条款使用。
- 两张贵宾犬原始 JPG 仍保留在 `references/source/` 作素材记录；已不包含在任何内置皮肤中。
