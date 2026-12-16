# 排障手册

先复现：运行 `faslide build deck.ts -o deck.pptx`，查看退出码与终端诊断（含 `code/severity/message/pageId/nodeId`）；任何 error 都会阻止写出。编译问题以诊断呈现；入口/加载/字体库/写出/IO 异常会直接打印可读错误信息。命令见 [cli.md](cli.md)，字段见 [api.md](api.md)；不要手改 PPTX XML。

## 1. 诊断码速查

| 诊断码（级别） | 触发与修复 |
|---|---|
| `DOC_INVALID` / `DOC_DUPLICATE_ID`（error） | schema≠1、title 空、宽高非正、空 slide id；或 section/slide/同页节点 id 重复。用合法 `defineDeck` 参数与唯一显式 id。 |
| `DOC_MISSING_FRAME`（error） | 顶层可视节点或 group 子项缺合法 frame（x/y/width/height 有限且宽高 >0）；补 `box` 或合法局部坐标。 |
| `LAYOUT_OVERFLOW`（error） | 带字 Shape 固定高度装不下，或 Stack/Grid 内容高、Row 子项宽超容器。精简、加宽加高、换 `role`/`inset`；`fit:"growShape"` 只增高本 Shape。横向单行超宽/表格列宽、重叠与对比度不由编译器告警，请看预览人工检查。 |
| `TABLE_INVALID_STRUCTURE`（error） | 无列/行、列宽和超容器、行列数不匹配、合并越界或重叠；调列宽/列数/合并。 |
| `THEME_UNKNOWN_ROLE` / `THEME_UNKNOWN_SCHEME`（error） | hex/拼错/缺失角色（fill/stroke/shadow/formula.color/图表 color 等）；或方案不在当前主题（Atelier `paper`/`midnight`，Signal `daylight`/`navy`）。 |
| `THEME_UNKNOWN_TYPE` / `_MARK` / `_SHADOW`（error） | role、marks、阴影 token 拼错；内置 marks `strong/em/accent/muted/code/underline`，阴影 `soft`/`lifted`。 |
| `THEME_INVALID` / `THEME_MISSING_ROLE` / `THEME_INVALID_COLOR` / `THEME_UNKNOWN_FONT` / `THEME_CONTRAST_LOW`（error） | 只在改/造 Theme 时出现（空名、缺角色、非法色值、字体栈/face 错、核心对比不足）；只用内置主题，不篡改 Theme。 |
| `FONT_MISSING` / `FONT_MISSING_GLYPH`（error） | face 未加载/找不到 face（冷缓存异常常先表现为运行时错误，见 §2.2）；或缺字（生僻字、emoji、特殊符号）：换用常规宋体/黑体，图标用 `libraryIcon`。 |
| `ASSET_MISSING` / `ASSET_UNSUPPORTED`（error） | 图片路径错、缺失、越出项目目录/符号链接越界、无效字节被跳过；或资源不是图片/缺尺寸。修路径或转项目内 PNG/JPEG/GIF。 |
| `FORMULA_INVALID`（error） | 块级 `formula` 或行内 `formulaRun`/`\(...\)` 为空、非法或不受支持；检查 TS 转义（`String.raw` 或双反斜杠），拆小并真实 PowerPoint 实测。 |
| `CHART_UNSUPPORTED_TYPE` / `CHART_INVALID_DATA`（error） | 类型不在 16 类（拼错、`line3D/funnel/map/stock3D` 等）；或数据形状非法，见 §2.4。`CAPABILITY_UNSUPPORTED`：经典图表 `opacity≠1`（保持 1）。 |
| `TRANSITION_UNSUPPORTED`（error） | `slide.transition` 非 `fade/push/wipe/cover/dissolve/zoom`；不需要就省略。 |
| `MOTION_INVALID` / `MOTION_TARGET_MISSING`（error） | `animations` 非数组/元素非对象/target 空；或 target 不在本页可视节点（拼错、跨页、组内子项）。 |
| `MOTION_TARGET_UNSUPPORTED`（error） | 目标是 `stack/row/grid` 容器，或命中公式禁区（§2.1）。 |
| `MOTION_EFFECT_UNSUPPORTED` / `MOTION_PARAM_INVALID`（error） | 效果不在 14 种；未知/不适用字段、非法枚举、瞬时效果带 `duration`、超范围、`motionPath` 结构错。参数查 [api.md](api.md)。 |
| 写出 `PptxUnsupportedError` | 非编译诊断：CLI 打印错误并退出 1，Studio 为 `ERR_EXPORT_UNSUPPORTED`。常见于组 `opacity<1` 含原生 table/chart/formula 或表格 `opacity<1`；`build` 报告后调整结构，仅对 shape/image 等受支持对象透明。 |
| Studio/HTTP | `READ_ONLY_PROJECT` 403；`DOCUMENT_CONFLICT` 409；`DOCUMENT_NOT_FOUND`；`DOCUMENT_INVALID` 422（校验/预检 error 未写盘）；`ERR_EXPORT_BLOCKED` 409；`ERR_EXPORT_UNSUPPORTED` 422；`UNSUPPORTED_IMAGE` 415；`PAYLOAD_TOO_LARGE` 413（上传≤10MB）；`CROSS_ORIGIN_FORBIDDEN` 403；`STUDIO_START_FAILED`；其余 `BAD_REQUEST/BAD_JSON/NOT_FOUND/INTERNAL_ERROR` 为请求/内部错误。字体 API：`ERR_FONT_NOT_FOUND`/`ERR_FONT_SYSTEM_ONLY`/`ERR_FONT_DOWNLOAD_DISABLED`/`ERR_FONT_DOWNLOAD_FAILED` 等；CLI `fonts` 打印字体操作失败信息。 |

## 2. 按症状与主题排障

### 2.1 动画目标与公式禁区

- **允许**：同页可视节点的非空 `id`：shape/text/icon/line、image、无公式 table、chart、不含公式的 `group`（整组动画）。`motion(节点对象, …)` 要求调用时已带显式 `id`。
- **容器/组**：`stack/row/grid` 是透明容器，本身不可做目标（`MOTION_TARGET_UNSUPPORTED`）；其展开后带显式 `id` 的可视子节点可以。`group` 只能整组做目标，组内子项不可单独动画（`MOTION_TARGET_MISSING`）。
- **公式禁区**：`formula` 节点、含行内公式（`formulaRun`/`inlineFormula` 或 `\(...\)`）的 Shape、含公式单元格的 Table，以及任一后代含这些的 `group`，均被递归检查并以 `MOTION_TARGET_UNSUPPORTED` 在编译期拒绝。它们被 `mc:AlternateContent` 包裹，PowerPoint 无法安全绑定 `p:timing`；该保护避免生成坏 PPTX，不是误报。改为动画普通标题/卡片/无公式图表，或移除该节点动画；公式节点与公式表格静态导出正常，无需删公式。不要手改 XML、删 timing 或绕过诊断。
- 其他参数：不适用于该效果的字段一律拒绝；`appear`/`disappear` 瞬时、不接受 `duration`；完整默认值与范围见 [api.md](api.md)。

### 2.2 字体：缓存、下载与 PowerPoint 回退

- **症状**：冷缓存 `faslide build` 报缺字体/下载失败；Studio 为加载失败/`PROJECT_LOAD_FAILED`。字体不随包分发，两套内置主题默认需 `SourceHanSerifCN.ttf`、`LXGWXinXiHei.ttf`、`AlimamaShuHeiTi-Bold.ttf`。
- **定位与修复**：`faslide fonts` 查看 `cached/downloadable/missing` 与缓存路径。缓存根为 `$FASLIDE_HOME/assets/fonts`（非空优先），否则 `~/.faslide/assets/fonts`。联网机运行 `faslide fonts SourceHanSerifCN.ttf LXGWXinXiHei.ttf AlimamaShuHeiTi-Bold.ttf`（也接受 key/family）后确认 `cached`；离线机复用同一 `FASLIDE_HOME` 并预置缓存。缓存损坏删文件重下；目录不可写修权限。`FASLIDE_HOME` 一般不要指向系统目录。系统参考字体仅对照，ensure 会报错。
- **PowerPoint 字体回退**：能打开但字形/换行不同 = 字体回退，不是文件损坏。写出嵌入字体不保证 PowerPoint 采用其轮廓；历史仅部分字体（如 Alimama ShuHeiTi）确认生效，思源宋体/霞鹜新晰黑等可能回退，27 款未逐一验证。给文字留 10–15% 宽度余量并在目标机实测；必要时换可靠字体并披露风险，不承诺跨机一致。

### 2.3 图片与路径越界

- **资产根 = 入口文件所在目录**（托管文档为其目录），不是 cwd；用 `assets/photo.jpg` 等相对路径，移动入口时连同 `assets/` 一起移动。
- 图片必须真实位于项目目录内：`../` 逃逸、目录外绝对路径、经符号链接跳到目录外均被拒绝；缺失、越界或无效字节在加载时被丢弃，多报 `ASSET_MISSING`；存在但不是图片或缺尺寸为 `ASSET_UNSUPPORTED`。
- 仅接受 PNG/JPEG/GIF（按字节与尺寸）；改扩展名不能让 SVG/WebP/EMF/BMP/TIFF/HEIC/PDF 变合法，矢量用原生 `path`/预置形状/图标。GIF 仅静态处理；分辨率建议≥显示框 1.5–2 倍。Studio 上传仅托管项目可用、≤10MB，格式不符 `UNSUPPORTED_IMAGE`、过大 `PAYLOAD_TOO_LARGE`；代码项目上传/改文档 `READ_ONLY_PROJECT`。自定义字体仅接受项目内静态 TTF/OTF，同受路径约束。

### 2.4 图表数据与能力边界

- 通用：`type` 在 16 类内；`categories` 为非空字符串；每系列有 `name`、全有限数字 `values` 且等长（sankey 除外）；`color` 若是角色须存在；`legendPosition:"top"|"bottom"|"right"`；`radarStyle:"standard"|"marker"|"filled"` 仅 radar。
- `scatter` 须给等长数值 `xValues`；`bubble` 还须等长非负有限 `sizeValues`。`pie/doughnut`、`waterfall`、`treemap` 仅单系列；`pie/doughnut/treemap` 至少一个正数；`waterfall` 的 `values` 为带符号增量、无 `total`；`treemap` 非负；`sunburst` 固定两级（`series` 父、`categories` 子）；`sankey` 需非空 `flows`，`from`/`to` 精确匹配 `categories`、`value` 为正有限数。
- `candlestick`：`values`=close；必填等长 `highValues`/`lowValues`，`openValues` 可选但全系列同给或同省；须 high≥low、high≥max(open,close)、low≤min(open,close)。`combo` 仅 `column/line/area` 与主坐标轴，`axis:"secondary"` 报 `CHART_INVALID_DATA`；量纲不同请拆图。
- `waterfall` 为 stacked bar 近似；`heatmap/treemap/sunburst/sankey` 是原生形状示意图，**不是数据图表**：无 `ppt/charts` 或内嵌 xlsx，不可改数据，无自动图例/色标/精确标签，需正文或表格补足。经典图表 `opacity≠1` 报 `CAPABILITY_UNSUPPORTED`。

### 2.5 Studio：只读、冲突与导出

- **代码项目只读**：`READ_ONLY_PROJECT` 是设计；改 `deck.ts` 保存后自动重编译，失败保留上次成功画面与诊断。要可视化编辑，在 Home「新建演示」用托管文档 `projects/<name>/deck.doc.json`；无自动同步，不要手改 JSON 或并发脚本改写。
- **冲突 `DOCUMENT_CONFLICT`（409）**：`baseHash` 过期（多标签/外部改文件）。本地草稿与撤销栈仍保留；先下载 `deck.local-draft.json`，合并或“放弃草稿并重新加载”最新版，避免多窗口编辑同一文档。
- **`DOCUMENT_INVALID`（422）/`DOCUMENT_NOT_FOUND`**：前者为校验或编译预检仍有 error，服务器未写盘，按 `diagnostics` 修草稿再存；后者为文件被移走/删除。
- **导出被拦**：`ERR_EXPORT_BLOCKED`（409）为重新编译仍有 error；`ERR_EXPORT_UNSUPPORTED`（422）为写出阶段不支持（如透明组含原生 table/chart/formula）。Studio 导出只拦 error、只导出 PPTX 到 `out/`；交付前用 `faslide build` 完成含 warning 的严格校验。跨源写请求被拒（`CROSS_ORIGIN_FORBIDDEN`）时从 Studio 同源界面操作；Studio 无鉴权，勿暴露公网。

### 2.6 CLI 与外壳错误

CLI 将所有异常打印为可读错误并退出 `1`：入口路径错、语法/运行错误、未知图标/重复 id/`motion()` 空目标、字体失败、写出阶段不支持（如透明组含原生 table/chart/formula）、输出不可写或被 PowerPoint 占用皆可能。省略 `-o` 写入口同目录，`-o` 相对 cwd；失败不删旧产物，核对本次打印的输出路径。关闭占用后重试。

### 2.7 真实 PowerPoint 打不开 / 要求修复时的隔离

1. **确认产物新鲜**：用当前源码重新 `faslide build deck.ts -o 新路径.pptx`，核对退出 `0` 与打印的页数/大小，排除旧文件或半写文件；再用目标桌面 PowerPoint 打开（在线预览器不等价）。
2. **最小化隔离**：临时项目只留主题与 1 张纯静态文字/形状页，构建打开；能开则逐页定位，再二分恢复对象，重点查含行内公式的 Shape/表格、公式相关动画、透明组内原生对象、复杂/示意图表、嵌入字体依赖、组合 `p:timing`，保留最小复现。
3. **不绕过保护**：`MOTION_TARGET_UNSUPPORTED` 说明命中容器/公式保护，按 §2.1 改动画对象或移除，不改 XML/删 timing；公式表格要展示就放静态页。移除后仍损坏则继续隔离并留证。
4. **区分损坏与显示差异**：“打不开/要求修复”=包结构或部件问题；“能打开但字形/换行变了”=字体回退（§2.2）。仍复现则保留最小 `deck.ts`、终端诊断、CLI/PowerPoint 版本、截图与 `.pptx`，交付中列为未解决阻塞；不要声称实测通过或交付坏文件。

修复后复验：`faslide build deck.ts -o 新路径.pptx` 退出 `0` → 目标 PowerPoint 打开并检查受影响页、字体、公式与放映动画。
