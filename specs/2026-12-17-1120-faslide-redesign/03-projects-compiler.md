# 03 · 项目加载、多文件、编译与能力策略

## 1. 项目模型

```text
project/
  deck.ts                入口（默认导出 defineDeck）
  theme.ts               可选
  pages/*.ts             可选；默认导出 slide({...}) 或返回 SlideSpec 的函数
  components/*.ts        可选
  assets/*               图片/自定义字体
```

- 项目根 = 解析后入口文件所在目录。`faslide build deck.ts`、`faslide build projectDir`（目录解析 `deck.ts`）、`faslide studio projectDir|file` 都归一到一个入口。
- 所有本地 asset/font 路径相对项目根；禁止绝对路径、`..` 逃逸、指向项目根外的 symlink。
- TypeScript/ESM 原生 import 是唯一模块机制，不引入字符串页面 manifest、不自动扫描页面。主文件显式 import 并排序；section 可在主文件或模块中。
- `deck.ts` 可单文件写全部内容；多文件不改变 API，只是把 `slide(...)`、`section(...)`、组件放到模块中。
- 不认识 `.json` 为 deck 输入；`deck.doc.json` 不再被发现或解析。
- 页面模块可以在模块求值时做纯数据计算，但不得依赖读取文件产生不可重现内容；资源路径字符串仍由 compiler 加载。

## 2. 加载流程

`loadDeckEntry(entry) -> LoadedAuthorDeck { source: DeckSpec, entryPath, rootDir }`

1. 解析入口路径；目录取 `deck.ts`（后续 `deck.ts` 必需，无 `.js/.mjs/.json` 回退，避免多入口歧义）。
2. 使用现有 tsx 运行环境加载默认导出。模块可以是 `DeckSpec` 或 `{default: DeckSpec}`（为 ESM 互操作宽容，不扩展语义）。
3. 只做入口形状检查：存在、default 是 SDK 标记的 DeckSpec。其他 semantic validation 交给 compiler。
4. `compileProject(entry)`：load → compiler normalization/resolve/layout/capabilities → Scene + fonts/assets。无文档序列化。
5. 资产路径按 rootDir 加载，字体文件按 rootDir；不在各页面目录重新解析。

### 多文件热更新 / 缓存

- 每次 Studio 变更要得到干净模块图。禁止只对入口 URL 加 query 而让静态页面 import 命中旧缓存。
- 最低实现：Studio 编译在隔离的新 worker/子进程中重新加载整个入口图，把纯数据 DeckSpec 传回主进程编译（或整个 compile 在子进程），然后替换 SSE 快照。编译失败保留上次成功快照并附诊断。
- CLI build 单次进程加载即可。测试必须覆盖修改被主文件 import 的 page 模块后重新加载得到新内容。
- 不做按页增量编译；顺序/id/资源全局一致性每次完整校验。

## 3. 规范化与编译管线

公开 `compileDeck(source: DeckSpec, context)` 只在 compiler 接受作者声明（不直接收旧 DeckDoc）。内部：

### A. 规范化 Normalize（pure）
输入 DeckSpec + theme。
- 物化主题：解析 token 引用/样式、构建 ResolvedTheme/字体 faces；验证颜色、字体引用、chart palettes。
- 规范化文档默认值：size（16:9 1280x720，4:3 1024x768，自定义 >0 有限且宽高有效）、背景、meta、section/slide ids、默认背景优先级、notes/transition。
- 节点转换：作者结构 -> 内部 normalized node（保留现有 core 类型的内部表示可复用，但不向 SDK 暴露）。解析样式继承，生成 text body/runs、style role/marks 的内部等价值、shape geometry/paint、motion inline 收集成内部 motion 绑定到节点。
- 内容错误诊断：未知主题引用/跨主题、非法颜色/字号/数值/枚举、缺失显式 box、未知 type/effect/style/asset 等。收集多个错误，不因单个失败中断（可行范围）。
- 多文件组合已在此前完成，所以这里统一校验 section/slide id 全局唯一、显式节点 id 页内唯一。

### B. Layout / Shape / Charts
- 沿用现有编译器排版、字体 shaping、公式 measure、表布局、图表解析、示意图生成、分组/布局算法；改为输入规范化模型。
- 组合组：先让子项（包括嵌套 stack/row/grid）以画布坐标布局，再算 group 实际 bounds，转局部坐标/子 frame；原生 group 对象仍是 Scene group。排版溢出/组结构等诊断保持。
- `combo` 的 `axis:"secondary"` 作为无法稳定补齐的可选修饰：接受声明、不报错，统一在 Scene 前按主轴绘制；预览与 PPTX 一致，不提供双轴。后续若补齐双轴需同时更新 Scene/ChartML/预览与契约。
- Waterfall 仍降成现有 stacked bar native approximate；diagram 仍生成原生 shape group / schematic resolved chart，逐项保留旧能力。

### C. 能力收敛 Capability pass（Scene 冻结前）
对已布局/解析的对象树逐属性决定：
- 若后端不能原生无损表达某可选修饰，则忽略该修饰（不放入 Scene/不输出），不得失败。
- 具体版本优先补齐：
  - 组合内布局与自动坐标（A/B 已结构性解决）。
  - 主题自定义值/样式/字体、图表/表格样式。
  - 组/表/图表的整体透明度需栅格化或拆散原生对象，故不纳入无损补齐，按下一节忽略。
- 默认忽略（至少）：
  - 公式节点、包含公式的 shape/table/group 上的运动动画；保留静态外观。
  - 原生 group 内部子对象单独运动动画（整组可动画）；布局展开后仍可对最终可视子对象自身声明 motion。
  - 原生图表与表格的整对象透明度；含原生 table/chart/formula 的组合透明度；路径 `fillRule:"evenodd"`（仅按非零环绕规则绘制，属性移除）；
  - inline span 的 `size/tracking`（公开类型不暴露；动态强传也忽略）；
  - combo 的次坐标轴请求（按主轴绘制）。
- 忽略只在最终 Scene 产生前进行；正常运行不输出 warning/error。compiler 选项可请求 `ignoredCapabilities` 报告用于调试/测试，不改变成功结果。
- 内容错误仍产生诊断并阻止写文件；不能把无效数据当“忽略”。

### D. Scene finalize
- Scene 是现有 `@faslide/core` 的 Scene 结构/新版本内部契约；scene-web 与 pptx 仅读它。
- Motion 绑定/顺序由 author traversal 归一化产生，resolved motion 携带最终 Scene target key（内部，不要求作者写 id）。
- 最后 Scene 不包含未支持的 optional 属性；PPTX 写出过程不得再因这些属性抛能力错误。writer 仍可对真正内部 invariant 异常抛出。

## 4. 诊断与错误策略

| 情况 | 级别/结果 |
|---|---|
| 图片格式/缺失、字体解析/下载失败、非法 LaTeX、图表数据长度/负数等、无效合并、空 columns/rows、未知枚举、无效颜色格式/引用、缺 box | error，阻止 build/导出 |
| 主题/样式/列宽等有限数值范围错误 | error（除已有明确 clamp 语义如 radius/lineHeight 超过合理范围可规范化但需记录） |
| 合法可选修饰后端不能表达 | 默认忽略，正常成功；调试可按需报告 |
| 未引用样式中的无效值（例如主题定义了从未使用的错误 token） | 主题是作者声明的一部分，显式定义非法颜色/字体应报错；未引用的合法值不改变输出 |

- 构造器不提前做语义 throw；编译器诊断带 `pageId`/`nodeId`（来自 author）与稳定 code。核心错误 codes 保持兼容语义（如 `DOC_MISSING_FRAME`, `LAYOUT_OVERFLOW`, `TABLE_INVALID_STRUCTURE`, `THEME_UNKNOWN_ROLE`, `FORMULA_INVALID`, `CHART_*`, `MOTION_*`, `ASSET_*`）可新增必要 codes。
- CLI `build` 只在 errors 时阻断；成功原子写 PPTX。`--explain-capabilities`（名称实现可调）只打印被忽略项且不影响 exit 0；默认不输出 ignored 噪音。
- SDK 类型层尽量阻止无效组合；运行时动态输入由 compiler 校验。

## 5. OOXML/公式/图表归属

- compiler 保留主题/图表/公式的语义解析、布局、Scene 表示与必要中间数据（ChartML 模型、ResolvedChartSpec）。
- 原 compiler 的 `buildChartParts/chartFrameXml` 与 `mathmlToOmml` 等输出字节/XML 的模块迁移至 `@faslide/pptx`（或由 pptx 独立实现）：
  - `@faslide/pptx` 不 import `@faslide/compiler`；只 import core Scene types/fonts/shared geometry。
  - `@faslide/compiler` 不 import `@faslide/sdk` 的产品 starter；可以依赖 SDK 公开作者类型（或移动共享纯类型到 core，需避免反向依赖）。
- 公式：compiler 输出包含 MathML/layout/measure 的 Scene；pptx 将 MathML 转 OMML；scene-web 渲染 MathML 预览。保留无法转换/非法 LaTeX 的 diagnostics。

## 6. 多文件与单文件等价性

- 一个定义在主文件内的 DeckSpec 与把部分 slide import 进来的 DeckSpec，规范化后应有相同的内部标记/Scene（除内部 provenance 可忽略字段）。
- 项目根资源解析不因拆页面而改变；不支持相对页面自身的 `../assets` 语义，文档必须明确写 `assets/foo.png`。
- 诊断能定位到 pageId/nodeId；模块语法错误由加载器转用户可读构建错误。
