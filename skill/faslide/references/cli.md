# CLI 使用参考

`faslide` 是打包后的命令行工具；制作演示只使用下面三条命令。

```text
faslide build  <deck.ts> [-o <out.pptx>]     校验并生成原生可编辑 PPTX
faslide studio [dir] [--port <n>] [--no-open] 打开本地预览/编辑工作台
faslide fonts  [name...]                     查看字体缓存或预热字体
faslide skill  install [--dir <skills目录>]  把内置 SKILL 安装到 Agent 目录
faslide --help                               查看命令摘要
```

## build

- `<deck.ts>` 是入口，必须 `export default defineDeck(...)`；相对 cwd 解析。
- `-o <路径>` / `--output <路径>` / `--output=<路径>` 指定输出；省略时写到入口同目录同名 `.pptx`（`deck.ts` → `deck.pptx`）。父目录自动创建。
- **先校验再写出**：任何 error 都会列出并阻止构建；不写新文件，也不删除原有旧文件。修复后重跑同一条命令即可。重叠、对比度、密度等视觉质量由预览图与真实 PowerPoint 验收。
- 写出采用“同目录临时文件 → 原子重命名”。成功退出 `0`，终端打印类似：

```text
✓ 已生成 C:\decks\kickoff\deck.pptx · 5 页 · 182.3 KB
```

- 失败退出 `1`，错误写到 stderr。示例：

```text
build 失败（1 errors）
  ✗ LAYOUT_OVERFLOW: 文字超出 Shape cover-title 高度…
```

- 常见诊断码：`LAYOUT_OVERFLOW`、`THEME_UNKNOWN_ROLE`、`THEME_UNKNOWN_TYPE/MARK`、`ASSET_MISSING`、`ASSET_UNSUPPORTED`、`FONT_MISSING`、`FORMULA_INVALID`、`CHART_UNSUPPORTED_TYPE`、`CHART_INVALID_DATA`、`GROUP_UNSUPPORTED_CHILD`、`MOTION_INVALID`、`MOTION_TARGET_MISSING`、`MOTION_TARGET_UNSUPPORTED`、`MOTION_EFFECT_UNSUPPORTED`、`MOTION_PARAM_INVALID`、`TRANSITION_UNSUPPORTED`、`CAPABILITY_UNSUPPORTED`。按 `pageId` / `nodeId` 定位修复；构建通过后仍需看预览图检查视觉质量。
- 运行时异常（入口不存在/语法错、字体下载失败、写出器不支持等）打印 `错误：…` 并退出 `1`。详见 [troubleshooting.md](troubleshooting.md)。

## studio

```powershell
faslide studio                  # 纯托管/空白工作台，可视化新建与编辑
faslide studio path/to/project  # 只读预览含 deck.ts 的外部项目，自动热重编译
faslide studio . --port 4170 --no-open
```

- 只监听 `127.0.0.1`；默认自动打开浏览器。长驻到 `Ctrl+C`，启动信息写 stderr，退出码 `0`；启动失败退出 `1`。
- `--port <0–65535>` 指定端口（`0` 由系统分配）；`--no-open` 不自动开浏览器。
- **代码项目**：Studio 不写 `deck.ts`/资产，保存源码后自动重新编译；编译失败保留上次成功画面并显示诊断。需要可视化改稿时在 Home 新建托管演示，或直接修改源码。
- **托管项目**：`projects/<name>/deck.doc.json`（`schema=1`，Studio 自动维护，不需要也不建议手写）；保存前预检原子写盘；冲突保留本地草稿、撤销栈并允许重载。`out/` 存放导出的 PPTX。
- Studio「导出 PPTX」与 `faslide build` 使用同一编译校验，只按 error 阻断；交付前用 `faslide build` 与预览图验收。无 PNG/ZIP/PDF/HTML 导出。

## fonts

- `faslide fonts`：只读列出 27 款内置字体缓存状态与 12 款系统参考字体（不嵌入）；不联网、不写文件。每行含状态（`cached` / `downloadable` / `missing`）、名称、key、字体文件。

```text
字体库：27 款内置（按需下载/缓存） · 12 款系统参考（不嵌入）
  cached      Source Han Serif CN  思源宋体 · SourceHanSerifCN.ttf
  …
```

- `faslide fonts 思源宋体`、`faslide fonts "Source Han Serif CN"`、`faslide fonts SourceHanSerifCN.ttf` 均可按 key / family / file 解析并预热到缓存；可一次传多个名称。未知名称、仅系统参考字体或下载失败退出 `1`。
- 缓存目录 `$FASLIDE_HOME/assets/fonts`；未设 `FASLIDE_HOME` 时 `~/.faslide/assets/fonts`。字体不从仓库/发布包分发。
- **离线**：联网机与离线机使用同一个 `FASLIDE_HOME`。联网机提前预热主题所需三款：
  `faslide fonts SourceHanSerifCN.ttf LXGWXinXiHei.ttf AlimamaShuHeiTi-Bold.ttf`；之后断网构建命中缓存不联网。Studio 选用其他字体时同样会按需下载。

## skill install

```powershell
faslide skill install                              # 默认 → ~/.agents/skills/faslide
faslide skill install --dir C:/Users/me/.agents/skills   # → <dir>/faslide
faslide skill install --dir ~/.claude/skills       # → ~/.claude/skills/faslide
```

- `--dir` 指定 **skills 父目录**；省略时用 `~/.agents/skills`。`--dir=...` 亦可。
- 从当前 CLI 安装包内置的 `skill/faslide` 复制到目标位置；内容与当前 CLI 版本一致，不依赖网络/远程下载。
- 重复执行即覆盖升级：先复制到同目录临时文件夹，再原子替换 `faslide/`；失败会恢复旧版本。
- 成功输出 `✓ FaSlide Skill 已安装：<路径>`，退出 `0`；参数错误或内置文件缺失退出 `1`。
- 这是一次性环境配置，不参与制作流程；制作 PPT 仍只用 `build` / `studio` / `fonts`。
- CLI 安装脚本只安装运行时与 `faslide` 启动器、不自动安装 SKILL；首次使用请再执行 `faslide skill install`。

## 项目与文件

- 可放在任意目录，入口通常为 `deck.ts`；入口内导入 `@faslide/sdk`。项目需能解析该包（在 FaSlide 仓库/发行包内创建子目录最简单）。
- 图片只支持 PNG/JPEG/GIF（按字节与尺寸识别，非看扩展名）；用相对入口目录的路径引用，如 `image("assets/hero.png", { box, alt })`。资源必须真实位于项目目录内；`../`、目录外绝对路径、越界符号链接被拒绝；SVG/WebP/EMF 请改原生 path/图标。
- 字体、缓存与 `projects/` 属于用户环境/运行数据，不要提交进演示项目。
- PPTX 写出后，使用目标桌面 PowerPoint 打开验收版式、字体、图片、公式、动画/切换；Studio 预览不能替代最终验收。动效需实际放映查看。字体嵌入是否被 Office 采用依环境，详见 [design.md](design.md) 与可访问的缓存字体。

## 推荐循环

1. 写/改 `deck.ts` 与项目内资产。
2. `faslide build deck.ts -o deck.pptx`；若失败，按页/节点修完所有 error，再重跑直到退出 `0` 且出现 `✓ 已生成`；再用渲染图检查排版、对比度与可读性。
3. 需要看真实字体与互动编辑：`faslide studio <项目目录>`（代码只读）或 Home 新建托管演示。
4. 目标 PowerPoint 打开导出的 PPTX 验收；交付 `deck.ts`、所需 `assets/` 与最终 `.pptx`。

## 常见故障

| 现象 | 处理 |
|---|---|
| `缺少入口文件` / `未知命令` | 首命令只能是 `build`、`studio`、`fonts`；构建必须给入口路径 |
| `位置参数…` / `未知选项` | 只使用上表选项；输出路径用 `-o`，不要传多余参数或未知标志 |
| `入口文件不存在` / `加载入口失败` | 核对路径；入口必须 `export default defineDeck(...)` 默认导出；检查 TS 语法与 import |
| 字体缓存缺失/下载失败 | 联网执行 `faslide fonts <名称>`；离线复用已预热 `FASLIDE_HOME`；查看 `faslide fonts` 状态 |
| `LAYOUT_OVERFLOW` | 文字高度装不下或布局容器超界：增大 box/列宽、缩短文字、使用 `fit:"growShape"` 或减少内容；横向超宽看预览核对 |
| `THEME_UNKNOWN_ROLE` | 颜色只写主题角色如 `accent.base`；`solid/gradient` 不接受 `#RRGGBB` |
| `ASSET_MISSING/UNSUPPORTED` | 图片相对入口放置、不用 `../`；仅 PNG/JPEG/GIF |
| `MOTION_TARGET_UNSUPPORTED` | 布局容器、公式节点、含公式 Shape/Table/Group 不可动画；改用同页普通节点 |
| `CHART_UNSUPPORTED_TYPE` / `CHART_INVALID_DATA` | 对照 [charts.md](charts.md) 的类型和通道要求 |
| `studio` 启动后不退出 | 设计为长驻，Ctrl+C 停止；检查端口/目录错误看 stderr |
| 构建成功但 PowerPoint 显示不同 | 先核对产物路径/修改时间；区分字体回退与损坏；在最小页定位，详见 [troubleshooting.md](troubleshooting.md) |
