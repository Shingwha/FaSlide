# FaSlide 架构

> 0.1.0 核心能力补全版，以当前源码为准。制作 API 与工作流见 `skill/faslide/`。

## 1. 数据流

```text
deck.ts（TS SDK）/ projects/<name>/deck.doc.json + 项目内资产
  → @faslide/compiler
      project 加载/校验/资产边界 → DeckDoc schema=1
      layout+fonts+charts+formula → Scene（静态画面唯一真值）
  → @faslide/pptx → 原生可编辑 PPTX（唯一交付格式）
  → @faslide/scene-web → DOM/SVG/MathML 浏览器投影 → Studio 编辑覆盖层
```

不变量：编译期唯一排版，浏览器不重排；PPTX writer 只消费 Scene；不支持能力显式诊断；相同输入确定性输出；旧 open-pptd 不被运行时 import（仅 MIT 公式/字体经验与数据参考）。

## 2. 第一方包（7）

| 包 | 职责 |
|---|---|
| `@faslide/core` | 类型、单位、诊断、Theme/颜色、Atelier/Signal 预设；`./zip` 为 Node zlib 自研 ZIP 读写 |
| `@faslide/fonts` | TTF/OTF 解析、HarfBuzz 整形、TTF 子集、EOT 嵌入、27 字体注册表与缓存/镜像下载（无内置字体二进制） |
| `@faslide/compiler` | 项目加载、Scene 编译、排版、16 类图表、block/inline 公式、motion 校验与解析、内置 themes |
| `@faslide/pptx` | 原生 OOXML writer：形状/线/组合/表格/图片/图表/OMML/过渡/p:timing/字体/备注 |
| `@faslide/sdk` | `defineDeck`、节点/容器/组件/样式 helper、motion、81 预置形状、Lucide 导出 |
| `@faslide/scene-web` | 浏览器只读 DOM/SVG/MathML 投影（字体、动画等由 Studio 使用） |
| `@faslide/studio-server` | HTTP/SSE、字体库 API、托管文档事务、PPTX 导出、CLI（`src/cli.ts`, `src/bin.ts`） |

`apps/studio` 为 React 19 + esbuild 本地工作台。运行时第三方：fontkit、harfbuzzjs、react/react-dom；无 Playwright/pdf-lib/npm katex/lucide-static。

## 3. SDK 作者模型

- `defineDeck({title,theme,language,...}, sections)` → DeckDoc；`section`、`slide/defineSlide` 组织章节页面。
- 节点：`text`/`shape|rect|roundRect|ellipse|path`/`line|connector`/`presetShape`/`libraryIcon`/`image`/`table`/`chart`/`formula`；布局容器 `stack/row/grid`；原生自由组合 `group(id,box,children)`（子坐标相对组合左上角，可含自由定位的 shape/image/table/chart/formula/子group，不可含 stack/row/grid；组透明度低于1时不支持内含 table/chart/formula）。
- 颜色必须用语义角色 `surface.*/ink.*/accent.*/border.*/status.*/data.*`（当前 scheme 内）；`solid/gradient/stroke/shadow/background` 为样式 helper。
- 文字：`textBody/p/run/strong/em/accent/muted/code`，行内公式 `formulaRun/inlineFormula` 或 `\(...\)`；块级 `formula(latex,{box,fontSize,color,align})`。
- 图标：`@faslide/sdk/icons` `libraryIcon(name,{box,color,strokeWidth,...})`，394 Lucide 原生描边路径。
- 图表 `chart(spec,{id,box})`：完整字段/约束见 `skill/faslide/references/charts.md`。
- SDK 契约：`solid`/`gradient` 在 SDK 阶段校验语义角色与数值；`presetShape` 显式 `fill:null`/`stroke:null`、`metricCard` 显式 `fill:null` 保留无填充/无描边，仅 `undefined` 用默认；不再暴露无效果的 `StackOptions.opacity`、`MetricCardProps.accentEdge/textColor`、`FooterProps.inverse`。
- 动效：`motion(target,effect,{start,duration,delay,...})`/`animate`，`slide({transition,animations})`；允许目标为原生 shape/line/image/table(plain)/chart/group；含 `mc:AlternateContent` 的公式/含公式文字/含公式表格不能作为动画目标（编译期 `MOTION_TARGET_UNSUPPORTED`），因 PowerPoint 会将该 p:timing 视为损坏。组合动画目标通过 grpSp id 绑定。

## 4. 排版、样式与资源

- 布局：固定 1280×720（可配置 4:3），HarfBuzz/fontkit shaping 后按行盒确定换行/行高/容器/表格行高；行内公式使用结构度量撑开行高。
- 主题仅内置 `atelierTheme`（paper/midnight）与 `signalTheme`（daylight/navy），41 个语义色角色、文字角色、marks、阴影；暂不做用户主题注册/主题库。
- 形状：rect/roundRect/ellipse/path/line；81 预置路径分为 basic/flow/arrows/callouts/stars/decorative，均为原生 `a:custGeom`/SVG path；线条有 triangle/stealth/diamond/oval 起止箭头。
- 图片：PNG/JPEG/GIF，项目目录净路径约束；fit cover/contain、crop、alt、opacity、radius/shape 蒙版、border、shadow；输出原生 `p:pic`。
- 表格：原生 `a:tbl`；独立行列/合并拆分/列宽/最小行高/填充/对齐，扩展每格四边 borders/padding、表级 border/padding/headerFill/bodyFill/stripeFill/stripeRows；含公式表格输出 `mc:AlternateContent`。
- 字体：registry 27+12；全部按 `FASLIDE_HOME`/`~/.faslide/assets/fonts` 缓存下载，无随包字体；TTF 子集/OTF 全量 EOT。Office 采用嵌入字体与否依环境，历史仅 Alimama 确认生效，必须真实 PowerPoint 验收。

## 5. 图表

| 表示 | 类型 | 输出 |
|---|---|---|
| 原生 classic | column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick (OHLC/HLC) | 原生 ChartML + 内嵌 xlsx + SVG |
| 原生组合 | combo（column/line/area，共享主坐标轴） | 多 chart group 同轴 + xlsx |
| native-approx | waterfall（单系列，累计/负值色） | stacked bar 透明占位近似 + xlsx |
| schematic | heatmap, treemap, sunburst, sankey | compiler 输出原生 Scene shapes/group 示意图；PPTX 原生可编辑形状，不是数据图表；无图例/色标等 |

`ChartSpecDef` 字段、各类约束与完整验证矩阵见 SKILL `references/charts.md`。未实现的 funnel/map/3D 等明确 `CHART_UNSUPPORTED_TYPE`。

## 6. 动效

- 整页切换：`fade/push/wipe/cover/dissolve/zoom`，输出 `p:transition`。
- 对象动画 14 效果：入场 appear/fadeIn/flyIn/wipe/zoom；强调 pulse/grow/spin；退出 fadeOut/disappear/flyOut/wipeOut/zoomOut；motionPath（L/C segments）。开始条件 onClick/withPrevious/afterPrevious，delay/duration 毫秒、路径相对坐标；compiler 校验生成 `ScenePage.motion`，pptx `timingXml` 输出原生 `p:timing`，稳定 node→shape id（含 group id）。Studio 用 WAAPI 基础预览，无完整时间线编辑器。
- **安全约束**：`mc:AlternateContent` 包裹节点不能 p:timing 引用（否则 PowerPoint 打不开），compiler 对含公式 shape/table/formula 节点给出 `MOTION_TARGET_UNSUPPORTED`；组合透明度 <1 时原生 table/chart/formula 输出报 `PptxUnsupportedError`。无音视频。

## 7. CLI、Studio 与存储

- CLI：`scripts/build-cli.mjs` 用 esbuild 打包第一方代码为 `dist/cli/faslide.mjs`（`bin.faslide`）；`fontkit/harfbuzzjs/tsx` external；打包入口注册 tsx 仅用于加载用户 `deck.ts`。公开业务命令 `faslide build <entry.ts> [-o out.pptx]`、`faslide studio [dir] [--port n] [--no-open]`、`faslide fonts [name...]`，另有一次性环境配置 `faslide skill install [--dir <skills父目录>]`；`build` 只以 error 阻断：任何 error 列出可读诊断并阻止写出，成功后原子写文件；`fonts` 无参数只读，带名称仅写入用户缓存；成功退出0/失败1，无额外 flags。`check/scene` 仅作为内部 Node 调试 API 保留在源码 `cli.ts`，不出现在公共 CLI。路径识别兼容源码、dist/cli 与安装后的 runtime/bin。诊断只保留 error；重叠/对比度/单行超宽等视觉启发式不再发射。打包入口还通过 Node resolve hook 将 @faslide/sdk/core 映射到随 CLI 分发的 TS 源码。
- 项目：任意目录 `deck.ts`；资产相对入口目录且必须位于其真实路径内。托管文档 `projects/<name>/deck.doc.json` schema=1，Studio 自动保存（原子 rename + baseHash 409 冲突保留本地草稿/下载/显式重载；编译错误422不落盘）。`out/` 为导出目录。
- Studio 功能：Home 项目列表/搜索/新建托管；源码不再硬编码 `examples/` 内置示例，显式 `faslide studio <dir>` 可把外部代码项目作为 `current` 只读打开；代码只读 SSE 热更新+诊断；多选/框选/吸附参考线/对齐分布/批量样式/图层/透明度；文字段落+行内 marks/公式 run 保留；表格网格编辑及表级样式部分控件；图表编辑器支持10类原生图表字段并无损保留未知字段；81形状+Lucide394图标搜索/插入；图片替换/资源库/alt/fit/crop；Design 主题/配色/文字角色/字体/切换；页面/备注/撤销重做/放映（切换与基础 WAAPI 动画预览）；导出原生 PPTX。无 PNG/ZIP/PDF/HTML 导出、fork、制作会话。
- 服务仅 127.0.0.1 本地单用户；写请求带 Origin 时校验同源 loopback；无鉴权/多租户。

## 8. 验证与发布

- `npm run check` = typecheck + build CLI + build Studio + Vitest；测试统一在 `tests/{unit,integration,e2e,manual,helpers,fixtures}`，`npm test` 只跑 unit/integration；`npm run test:e2e` = build studio + 零第三方 CDP 本机 Chrome 冒烟（临时夹具服务器）；`scripts/verify-pptx.ps1` 真实 PowerPoint 打开渲染（人工/发布验收工具，不随运行时依赖）；`npm run package:runtime` 生成当前平台自包含 runtime zip（含生产 node_modules/Studio dist/SDK/core/SKILL/字体注册表，不含字体二进制）；`npm run package:release` 生成源码+预构建 CLI 的 source 归档。安装脚本 `install.ps1`/`install.sh` 只安装 CLI runtime/启动器，不调用 npm；`faslide skill install` 从内置 skill 复制到用户 Agent 目录。
- 开发/测试/打包细节见 [DEVELOPMENT.md](DEVELOPMENT.md)；发布实测见 [VERIFICATION.md](VERIFICATION.md)；制作规范见 [skill/faslide/SKILL.md](../skill/faslide/SKILL.md)。
