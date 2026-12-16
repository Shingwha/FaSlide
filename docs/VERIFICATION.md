# FaSlide 验证记录

> 最近更新：2026-12-16 22:45（Asia/Shanghai），0.1.0 CLI 精简、warning 清理与无 npm 运行时安装后。环境 Windows / Node 24.21 / Chrome / PowerPoint 16。以下仅记录实际运行与真实产物结果；保真限制另行标明。

## 自动门禁

| 命令 | 结果 |
|---|---|
| `npm run typecheck` | 通过，0 TS 错误 |
| 视觉启发式 warning | 已移除 `LAYOUT_OVERLAP`、`CONTRAST_LOW`、Shape/表格横向 `LAYOUT_OVERFLOW` warning、`THEME_CONTRAST_LOW` warning；诊断只保留阻断性 error；重叠文本夹具可正常构建、warnings 为空。布局高度/容器溢出等错误仍阻断。 |
| `npm test` / `npm run check` | **38 个测试文件 / 377 条测试全过**（全部位于 `tests/unit` 与 `tests/integration`）；`build:cli` 生成 `dist/cli/faslide.mjs` ~1.1 MB；Studio 构建通过（main.js ~438KB、CSS ~74KB） |
| `npm run test:e2e` | **8 项真实 Chrome CDP 冒烟全过**，无未捕获 JS 异常；不再依赖源码 `examples/`，用 `tests/fixtures/projects/signal-review` 临时只读项目 + 临时托管项目 |
| 打包 CLI 真实子进程 | `tests/integration/cli.test.ts`：`node dist/cli/faslide.mjs build <smoke> -o <tmp>` 退出0、可读 `✓ 已生成…`、输出有效PPTX；`fonts` 列出27款；`studio tests/fixtures/projects/smoke --port 0 --no-open` 启动后 `/api/health` ok、首页200；重叠文本夹具构建成功、不再产生 warning；`check/scene/--strict/--json` 被明确拒绝 |
| `faslide fonts`（打包 CLI） | 通过：人类可读列出27内置/12系统参考，状态 cached/downloadable/missing；带名称可预热 |
| SDK 契约回归 | `solid/gradient` 提前拒绝 hex/非法角度；`presetShape`/`metricCard` 显式 `null` 保留；组合动画；含公式组/表拒绝 |
| `faslide build`（打包 CLI） | 通过；Smoke 夹具4页输出有效PPTX；公式夹具在真实 PowerPoint 16 打开渲染3页 |
| 自包含 Runtime（无 npm 用户安装） | `npm run package:runtime`：`dist/release/faslide-runtime-win32-x64.zip` 约7.0 MB /241条目（构建生成 `SHA256SUMS`），含打包CLI、仅生产 node_modules、Studio dist、SDK/core TS源码、skill、字体注册表；不含字体二进制。 |
| Windows 安装脚本 | `install.ps1 -ArchivePath <zip> -InstallHome <tmp> -NoPath` 退出0、SHA256校验通过、写 `versions/0.1.0`、`current.txt`、`faslide.cmd`；不调用npm、不装skill/fonts。经 `.cmd` launcher 在独立目录对仓库外用户 `deck.ts` 构建成功；安装 runtime 后运行 `skill install --dir <tmp>` 复制9个内置文件；runtime Studio `/api/health` ok、首页200；生成的1页PPTX经真实PowerPoint16打开渲染通过。 |
| `npm run package:release` | 通过：源码发布归档含预构建 `dist/cli/faslide.mjs`、安装脚本、精简 SKILL；不含 examples/specs/字体；独立临时目录 `npm ci --ignore-scripts` 后 `npm exec -- faslide fonts`、`faslide build <deck.ts> -o out.pptx` 冒烟成功。最终用户使用上面的 runtime zip 时无需 npm（验证后生成物按要求删除） |

`npm run test:e2e` 覆盖：Home 夹具项目 + 托管项目真实 Scene 封面；Signal 只读预览（DOM 文字/表格/SVG 图表）；托管项目舞台点选 + ArrowRight 微调 + 自动保存重编译；PPTX 导出与旧 PNG/ZIP/PDF/HTML 入口/API 移除；插入选择器 81 形状 + Lucide394 图标搜索/插入 rocket；Design 切换 7 项写文档/Scene/放映；多选 Shift+click、分组、排版、批量不透明度/填充/描边/阴影保存；ChartEditDialog scatter/bubble/radar/OHLC 字段回显、无损应用、X通道修改、非法气泡/股价校验。字体测试依赖本机预热 `~/.faslide/assets/fonts`（本机从旧缓存复制，不入库）。

## 代表性真实 PowerPoint 证据

- 历史人工验收（产物已按整理要求删除，可从对应提交找回）：12 页能力验收样张、6 页动效样本、公式/图表/元素等真实 PowerPoint 16 打开渲染均通过。本轮整理后另在仓库外临时目录用打包 CLI 构建夹具并通过真实 PowerPoint 验收。
- **动画**：`tests/motion/motion-powerpoint.ts` 生成 6 页样本，PowerPoint COM 回读效果数、EffectType、触发、时长、延迟、路径与 authored 一致，另存后保持；**组合动画**另用最小 deck 验证，PowerPoint 打开成功（`p:spTgt` 指向 grpSp id）。
- **公式**：3 页公式示例真实 PowerPoint 16 渲染通过，含行内文字+分式、块级分式/根号/上下标/矩阵/积分、表格单元格公式。
- **图表**：area/doughnut 2页、scatter/bubble/radar/candlestick 4页、waterfall/combo/heatmap/treemap/sunburst/sankey 6页分别经真实 PowerPoint 打开渲染；column/bar/line/pie 在早期 6 页示例中验证。
- **组件/样式**：线条箭头、嵌套组合、表格独立边框/合并/斑马纹、圆角/星形图片蒙版/边框/阴影 2 页样本真实 PowerPoint 通过。

### 保真与已知限制

- 字体嵌入：历史真实验证仅 Alimama ShuHeiTi 明确按嵌入轮廓渲染；LXGW/思源宋体等可能回退。未对全部 27 款逐一字形身份验证；跨机交付需目标 PowerPoint 实测。浏览器预览始终用实际下载的 TTF/OTF。
- 不可靠组合已防护：**含公式的 Shape/Table/Formula 节点被 `mc:AlternateContent` 包裹，PowerPoint 会拒绝引用其中的对象动画**。曾复现“公式表格+动画”导出无法打开；现 compiler 在写文件前给出 `MOTION_TARGET_UNSUPPORTED`，不会产出坏文件。无公式的普通表格/图表/组合可动画。
- 组合透明度 <1 时包含 table/chart/formula 报 `PptxUnsupportedError`；不支持的能力不伪造输出。
- 图表：combo 次坐标轴未实现；waterfall 为 stacked bar native-approx 单系列；heatmap/treemap/sunburst/sankey 为 Scene 原生形状示意图，不是原生数据图表、无图例色标；funnel/map/3D 等未实现。
- 仅 Lucide 单色描边图标；81 预置路径形状，不是旧版187全量；仅内置 Atelier/Signal 主题；无音视频/模板素材库/PPTX/PPTD 导入。
- Studio 部分新控件与公式编辑尚未全部可视化；无完整动画时间线编辑器；导出仅 PPTX。跨平台 Office/LibreOffice 未验证；大 deck 性能未专门压测。
