# 糯米桌宠 · Windows 桌面宠物技术样机

基于 **Tauri 2 + Canvas 2D** 的 Windows 透明桌面宠物。应用内置 **10 只可交互的逐帧动画伙伴**：
默认的 **小白 · 比熊犬**（Apache-2.0 开源）；另外 5 只 Petdex 社区小狗
**元元 · 泰迪**、**胖球 · 奶油小狗**、**蒲公英 · 萨摩耶**、**奇多 · 约克夏**、**洛奇 · 柯基**；
以及 4 只 Petdex 社区小猫 **大圣 · 暹罗小猫**、**Tisha · 长毛猫**、**奶球 · 英短小猫**、**胖福 · 狸花猫**。
原来的两个照片狗、Haru 示例和两个“模型未安装”
占位卡片已全部移除，不再是内置皮肤。

![六只应用自带小狗：小白、元元、胖球、蒲公英、奇多、洛奇](docs/evidence/dogs-preview.png)

![四只新内置猫咪：大圣、Tisha、奶球、胖福](docs/evidence/cats-preview.png)

> 图片是真实 Canvas 透明帧合成到演示背景上的预览，不是整屏截图。
> 设置页见 [`docs/evidence/settings.png`](docs/evidence/settings.png)。

## 当前状态（v0.1.13-prototype）

开发机：Windows 10 家庭中文版 19045 x64。目标安装机器是 Windows 11 家庭中文版 26H2 x64
（用户截图 build 26300.10251）；**本机验证不能替代 Win11 实机验收**。

已实现并验证：

- 透明、无边框、置顶、不显示在任务栏的窗口；**打开默认 30%**，范围 **25%–100%**
- **十只内置伙伴全部已安装、可交互**（6 只狗 + 新增 4 只猫：大圣、Tisha、奶球、胖福）：
  - 点头部 → “摸摸头～”，播放各角色的挥手/伸爪回应（单次）
  - 点身体 → 小跳一下，显示“好舒服呀！”
  - 右键或托盘“去散步” → 用各自原画步态沿桌面底部实际行走约 5 秒，点击可停；结束时保存位置
  - 安静待机 9–15.5 秒会随机出现张望（小白）或 wait 动画（Petdex 伙伴）
  - 小白拖动时四肢悬空轻摆；其余 Petdex 狗猫没有拖动专属动作，拖动时保持待机，不伪造动作
- **消息气泡跟随**：按实际渲染 alpha 掩模的最上方有效像素定位，底边悬在宠物上方约 10px，
  带向下尖角；跳起/挥手/走动时随轮廓更新，原生窗口移动时随窗口一起走
- **设置即时生效，不用保存**：大小、置顶、自启、皮肤单选均立即写盘并应用
- 皮肤清单只有 10 只内置狗猫，无照片测试、Live2D 示例或未安装占位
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
| `cheeto-terrier` **奇多 · 约克夏** | 棕黑毛写实风约克夏梗；**lydia-kim** | [Petdex / cheeto](https://petdex.dev/pets/cheeto-petdex-prototype)，声明可商用许可* | 同上 |
| `rocky-corgi` **洛奇 · 柯基** | 黑棕白大耳卡迪根柯基、蓝眼、手绘粗描边；**Ken H.** | [Petdex / rocky](https://petdex.dev/pets/rocky-4)，声明可商用许可* | 同上 |
| `yuanyuan-teddy` **元元 · 泰迪** | 奶油白卷毛小泰迪、粉项圈、吐舌；**yubin g.** | [Petdex / yuanyuan-work](https://petdex.dev/pets/yuanyuan-work)，声明可商用许可* | 同上 |
| `pangqiu-cream` **胖球 · 奶油小狗** | 奶油色毛茸茸小狗、棕耳卷尾；**mingke z.** | [Petdex / pangqiu](https://petdex.dev/pets/pangqiu)，声明可商用许可* | 同上 |
| `dasheng-siamese` **大圣 · 暹罗小猫** | 奶油白重点色、蓝眼、金铃铛；**Jasmine S.** | [Petdex / dasheng-2](https://petdex.dev/pets/dasheng-2)，声明可商用许可* | 同上 |
| `tisha-longhair` **Tisha · 长毛猫** | 灰白长毛、琥珀眼、蓬松大尾巴；**Dmitry I.** | [Petdex / tisha](https://petdex.dev/pets/tisha)，声明可商用许可* | 同上 |
| `milkball-british` **奶球 · 英短小猫** | 圆脸浅灰白、绿眼、慵懒软萌；**vernal m.** | [Petdex / milkball-2](https://petdex.dev/pets/milkball-2)，声明可商用许可* | 同上 |
| `pangfu-tabby` **胖福 · 狸花猫** | 灰棕狸花加白胸爪、绿眼、环纹尾巴；**wyii** | [Petdex / huahua-tabby](https://petdex.dev/pets/huahua-tabby)，声明可商用许可* | 同上 |

\* 五只 Petdex 狗与四只 Petdex 猫通过 Petdex `commercial=1` 筛选选出，该筛选只包含作者声明了
CC0 / CC-BY / CC-BY-SA 等可商用许可的宠物；Petdex 公共接口不返回具体是哪一个许可类型。
在对外商业再分发前请向来源页/作者确认确切许可。详见
[`licenses/Petdex-dogs-NOTICE.txt`](licenses/Petdex-dogs-NOTICE.txt)、
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) 及各宠物目录里的 `NOTICE.txt`。

- 小白动画取自上游 6 段 APNG，逐帧时长保持原样；原始文件未重画。
- Petdex 图集原为 8 列 × 9/11 行、每格 192×208；只保留前 7 行内的
  idle / run-right / run-left / waving / jumping / waiting 状态，重打包为无损 WebP，
  不重画角色、不改帧像素。`scripts/build_petdex_dogs.py` 可重现。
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

### 小白（XiaoBai）

上游 6 段 APNG 已转成无损 WebP 图集并保留原始帧时长，来源元数据在
`public/models/xiaobai-bichon/manifest.json`。重建：

```powershell
python scripts/build_xiaobai_sprites.py --source C:\path\to\XiaoBai-Public
```

### 三只 Petdex 狗

`scripts/build_petdex_dogs.py --source-dir <下载并解压的三个 Petdex zip>` 会生成
`public/models/{dandelion-samoyed,cheeto-terrier,rocky-corgi}/` 下的 `sheet.webp`、
`manifest.json`、`NOTICE.txt`。图集尺寸 1536×1456；十只 Petdex 狗猫合计约 9.9MB。
当前只使用 6 个状态，不启用 Petdex 的 coding-agent failed/running/review 等状态。

```powershell
python scripts/build_petdex_dogs.py --source-dir C:\path\to\petdex-dogs
```

依赖只有 Pillow，见 `scripts/requirements-assets.txt`。

## 消息气泡

`src/main.ts` 在每次发布 alpha 掩模（约 110ms）时求最上方有效像素行及中心 x，作为
`speechAnchor`。`positionBubble()` 把气泡底边放到锚点上方 10px，并限制在窗口内；CSS 三角尾巴
指向宠物。因锚点来自真实轮廓，对十只狗猫、起跳、挥手、步态和窗口移动都生效。

证据：`docs/evidence/xiaobai-petting-alpha.png`、`docs/evidence/xiaobai-walking-alpha.png`、
`docs/evidence/dandelion-wave-alpha.png`、`docs/evidence/dogs-preview.png`、
`docs/evidence/cats-preview.png`。

## 已移除内容

v0.1.7 从皮肤清单、白名单和安装资源中移除了：
`photo-primary`（穿衣照片小狗）、`photo-cozy`（趴卧照片小狗）、`haru-sample`、
`maltese-primary` / `maltese-cozy`（未安装占位），以及相应
`public/models/photo-primary`、`photo-cozy`、`Haru` 资源目录。Git 历史与旧标签保留；
历史照片抠图/木偶脚本和未使用的 Live2D 运行时代码仍在仓库中作为存档，但没有任何内置皮肤引用，
不进入设置清单。Wanko 评估资源已删除。

## 开发与测试

```powershell
cd F:\nuomi-live2d-pet
. .\scripts\env.ps1
pnpm install
pnpm tauri dev
.\scripts\verify.ps1
```

v0.1.13 验证结果：

- Vitest：**41 通过**（原 35 + hydration 6：默认/清洗/时段/跨日/文字/5 分钟常量）
- Cargo：**24 通过**（原 21 + hydration 设置 2 + 额外点击矩形 1）
- `pnpm typecheck`、`pnpm build` 通过；GNU 链接的 `multiple non-default manifests`
  警告仍在；正式发行建议使用 MSVC 重建并复验 manifest

调试接口：`__NUOMI_PET__.getSnapshot()`（`puppet` 字段实际为帧动画状态
`{animation, frame, frameCount, mirrored, walking, dragging}`）、`forceBlink()`（仅小白）、
`triggerReaction()`、`triggerPetting()`、`walk()`、`startWalk(dir, ms)`、`stopWalk()`、
`setDragging(bool)`、`debugSetScale(scale)`。

## 本机测试安装包（v0.1.13）

有效产物在 `artifacts/v0.1.13-prototype/`，不纳入 Git 历史，对应标签 `v0.1.13-prototype`：

| 文件 | 大小 | SHA-256 |
|---|---|---|
| `Nuomi-Pet-0.1.13-prototype-x64-setup.exe` | 21,783,727 字节 | `51513ab90cc78bfba8b5081b32408eb727d35fd2ff20b3ae1fd8399f09cd6bb1` |
| `Nuomi-Pet-0.1.13-prototype-x64-portable.zip` | 23,919,674 字节 | `9b9ad95974e2ab20788f2348c3e0102ba4f07113320668d092dd297278c2c82c` |

便携版含 `nuomi-pet.exe` 43,236,763 字节、`WebView2Loader.dll` 160,880 字节。
**未签名、未在 Windows 11 实机验证。** 本机已验证喝水提醒默认值、自定义设置、点击关闭、
到时触发、5 分钟常量与自动消失回调；v0.1.13 安装/卸载退出码 0，快捷方式清理正常。
最终本机保留用户选择：胖福·狸花猫、30%、hydration 默认值、导入目录为空，位置约 (1459,327)。
喝水提醒说明见 [`docs/verification/2026-12-25-v0.1.13-hydration-reminder.md`](docs/verification/2026-12-25-v0.1.13-hydration-reminder.md)
及截图 [`docs/evidence/settings-hydration.png`](docs/evidence/settings-hydration.png)、
[`docs/evidence/hydration-reminder.png`](docs/evidence/hydration-reminder.png)。

## 目录结构

```text
src/
  main.ts                  透明舞台、alpha 掩码、气泡锚点、指针交互、walk IPC
  sprite-pet-stage.ts      通用逐帧动画状态机（10 只内置狗猫共用）
  pet-core/sprite-animation.ts  逐帧时长→帧索引
  pet-core/__tests__/      动画时间、皮肤清单、气泡等测试
  skins.ts                 十只内置狗猫的单一清单来源
src-tauri/src/
  overlay.rs               Win32 光标/穿透/拖动 + walk_margins/move_pet_by/finish_walk
  settings.rs              设置持久化；SUPPORTED_SKINS 为十只内置狗猫
  tray.rs / main.rs        托盘、右键菜单、pet-command（pet/walk）
public/models/
  xiaobai-bichon/          Apache-2.0 开源动画图集 + manifest + NOTICE
  dandelion-samoyed/       萨摩耶（Petdex）图集 + manifest + NOTICE
  cheeto-terrier/          约克夏（Petdex）
  rocky-corgi/             柯基（Petdex）
  yuanyuan-teddy/          泰迪（Petdex）
  pangqiu-cream/           奶油小狗（Petdex）
  dasheng-siamese/         暹罗小猫（Petdex）
  tisha-longhair/          长毛猫（Petdex）
  milkball-british/        英短小猫（Petdex）
  pangfu-tabby/            狸花猫（Petdex）
licenses/                  XiaoBai、Petdex 狗声明、Live2D SDK 存档许可
scripts/                   env、verify、CDP、小白/Petdex 图集重建；旧照片脚本仅存档
docs/evidence/             阵容与互动截图；docs/verification/ 验收
```

## 许可摘要

- **XiaoBai / 小白**：Copyright 2026 bhunter0921，Apache-2.0；保留 LICENSE、NOTICE 和修改说明。
- **Petdex 狗**：Dandelion © Jason D.、Cheeto © lydia-kim、Rocky © Ken H.、
  元元 © yubin g.、胖球 © mingke z.；均经 Petdex 的
  可商用声明筛选。具体许可类型未由公共 API 返回，商业再分发前需确认；请保留作者署名与来源链接。
- **Petdex 猫**：大圣 © Jasmine S.、Tisha © Dmitry I.、奶球 © vernal m.、胖福 © wyii；
  同样经 Petdex 可商用声明筛选，具体许可类型需在商业再分发前确认。
- **Live2D SDK**：仍随依赖存档（未删除源码；无当前内置皮肤使用）。若将来重新启用 Live2D，
  须按 `THIRD_PARTY_NOTICES.md` 与 `licenses/` 中条款使用。
- 两张贵宾犬原始 JPG 仍保留在 `references/source/` 作素材记录；已不包含在任何内置皮肤中。
