# 本机运行验证记录

日期：2026-12-24（Asia/Shanghai）

## 环境

- 开发机：Windows 10 家庭中文版 x64，build 19045
- 目标机：用户截图中的 Windows 11 家庭中文版 26H2 x64，build 26300.10251（本机未运行过）
- WebView2 Runtime：159.0.4402.78
- Rust 1.100.1（GNU host）+ winlibs GCC 16.2.0
- Node.js 22.22.2 / pnpm 11.22.0
- 显示：系统缩放 125%，宠物窗口 Tauri 逻辑尺寸 380×540，实际 client 475×675 物理像素

## 构建与自动测试

`.\scripts\verify.ps1` 结果（2026-12-24）：

- `pnpm test`：3 个测试文件、15 个测试全部通过
- `pnpm typecheck`：通过
- `cargo test`：13 个测试全部通过；GNU 链接提示 `multiple non-default manifests` 警告（不阻止运行）
- `pnpm build`：通过，输出 index.html、settings.html 及 assets

## 运行时观察

| 项目 | 观察与证据 |
|---|---|
| 模型加载 | `stage-status.json` 写入 `ready`；CDP 快照 `ready=true, fatal=false`；Haru 正常显示 |
| 透明帧 | CDP 透明截图 475×675 RGBA；alpha 范围 0–255；透明 270,963、全不透明 43,989、半透明 5,673 像素；非透明包围盒约 (171,34)–(305,632) |
| 渲染循环 | 显示器 165 Hz；未限帧时 rAF 约 165 fps；加入 60 fps 上限后快照约 53–55 fps，窗口更新约 18 ms |
| 实际窗口内容 | release exe 在 LAYERED/TRANSPARENT 样式生效时，用 Win32 `PrintWindow(PW_RENDERFULLCONTENT)` 捕获自身窗口成功；图形和动画帧正常，窗口外的透明区域在 PrintWindow 中显示为黑色；证据 `docs/evidence/pet-window-printwindow.png` |
| 蒙版 | 64×96 alpha 网格；约 920–935 个点达到阈值（约 15%），`maskLastError` 为空 |
| 透明处穿透 | 调试光标注入到透明点后，顶层 exstyle `0x80c01b8` 包含 `WS_EX_LAYERED`、`WS_EX_TRANSPARENT`、`WS_EX_TOPMOST`、`WS_EX_TOOLWINDOW`、`WS_EX_NOACTIVATE`；WRY_WEBVIEW 至 WebView2 各子窗口均有 `WS_EX_TRANSPARENT` |
| 不透明处可交互 | 光标注入到身体实心点后，顶层 exstyle `0x8040198`：LAYERED/TRANSPARENT 清除，TOPMOST/TOOLWINDOW/NOACTIVATE 保留；所有子窗口的 TRANSPARENT 清除 |
| 点击 | 在身体点派发指针按下/抬起，出现气泡“好舒服呀！” |
| 拖动 | 调试光标 + 指针事件：窗口从 (1421,331) 移到 (1370,272)，气泡“哇，要飞起来啦！”；松手后“安全着陆～”，`settings.json` 保存该坐标；`reset_position` 后回到 (1421,331) |
| 视线 | 调试光标在左/右两侧的透明帧差异覆盖角色区域，差异像素 20,115（最大通道差 >12）；对比图见 `docs/evidence/gaze-compare.png`，可见头部/眼睛方向不同 |
| 设置 | 通过设置页实际 DOM 操作：保存后宠物立即接收 scale/debug；置顶关闭时顶层 topmost 位清除，重新开启恢复，且 TOOLWINDOW/NOACTIVATE 保留 |
| 自启动 | 开启后 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` 出现“糯米桌宠”且指向本次运行的 exe；关闭后该项被移除。验证后已关闭 |
| 默认状态 | 最终配置恢复为 scale=1.0、alwaysOnTop=true、autoStart=false、debug=false、skinId=haru-sample |

关于资源占用：完成 60 fps 上限后，对根进程及全部 WebView2 子进程做 8 秒窗口观察，合计 CPU 平均约
1.64%（按 16 个逻辑核占整机比例计，约 26% 的单核），Working Set 合计约 468.9 MB，Private 合计约
302.8 MB。这是包含共享内存重复计数的粗略值，不是性能验收结论；常驻内存偏高主要来自 WebView2。

## Release 构建与安装包

- `pnpm tauri build --target x86_64-pc-windows-gnu` 退出码 0；首次 release 编译约 3 分 53 秒，
  格式化完成后的最终重建为增量编译约 47 秒。
- NSIS 安装包：`糯米桌宠_0.1.0_x64-setup.exe`，最终 8,684,410 字节；归档到
  `artifacts/v0.1.0-prototype/Nuomi-Pet-0.1.0-prototype-x64-setup.exe`（SHA-256
  `51040e601502cc9b6501b7734707511bd9a6e7bdc6f0defebd5716279461ff46`）。
- 便携版归档 `Nuomi-Pet-0.1.0-prototype-x64-portable.zip` 最终 10,838,251 字节（包含
  `nuomi-pet.exe` 29,744,818 字节与 `WebView2Loader.dll` 160,880 字节）。
- 运行最终归档中的 release exe：CDP 页面地址为 `http://tauri.localhost/`，快照 `ready=true,
  fatal=false, fps=53, maskSolidCells=945, scale=1, debug=false`；更早一次运行确认窗口样式为
  `0x80c01b8`（透明/分层/置顶/工具栏/不激活
  样式齐全）。release 中调试光标入口不再可用。
- release 同样做 8 秒资源观察：合计 CPU 平均 1.84%（16 逻辑核占整机）、Working Set 470.1 MB、
  Private 323.5 MB；与 debug 接近，主要开销来自 WebView2 进程组。
- 静默安装 `...setup.exe /S` 退出码 0，安装位置为 `%LOCALAPPDATA%\糯米桌宠`，存在
  `nuomi-pet.exe`、`WebView2Loader.dll`、`uninstall.exe`，卸载注册表项 DisplayVersion=0.1.0；
  随后 `uninstall.exe /S` 退出码 0，安装目录与卸载项均已移除。
- 本机没有在安装后的副本上再次成功执行 CDP 快照读取（测试命令工作目录问题），但同一构建的
  release 便携版已完成上面的就绪验证。

## 未完成或未证明

- **没有在本机实际用物理鼠标操作**：CUA 访问新应用时审批超时，不能把未获得授权的桌面截图或合成输入当作
  实机手测。上述命中/拖动通过应用内 debug 光标测试入口驱动同一条原生路径完成；仍需在真实桌面用鼠标验证。
- **没有获取整屏桌面截图**：README 预览是 WebView CDP 透明帧到演示背景的合成图，并已明确标注。
- 上面补做的 `PrintWindow` 只捕获本应用自己的窗口内容，证明分层窗口实际有渲染，不是整屏或透明叠加效果截图。
- **托盘和右键菜单没有完成物理点击验收**：托盘图标窗口已创建，菜单事件代码与右键菜单创建编译通过；
  CUA 不可用，无法做真实托盘点击。设置页通过测试用 Tauri 命令打开并验证。
- **Windows 11 26H2 未测试**：当前机器是 Win10 19045；目标机安装包必须复验。
- **未验证全屏应用避让、睡眠唤醒、热插拔多显示器、真实高 DPI 混合多屏**；纯函数已覆盖负坐标显示器
  与窗口复位逻辑，固定尺寸样机的缩放上限锁定为 100% 以避免裁切。
- **GNU 构建 manifest 警告**未消除；正式发行前建议 MSVC 重新构建并做目标机 DPI 测试。
- **正式 Live2D 美术未开始绑定**：目前只有两张三视图 JPG。当前皮肤清单用 disabled 条目占位。
- 安装包尚未在 Windows 11 目标机安装/卸载验证；自动更新、代码签名不在本阶段。
