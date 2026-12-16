---
name: faslide
description: 用 FaSlide TypeScript SDK 编写 deck.ts，通过 faslide CLI 校验并生成原生可编辑 PPTX，在 Studio 中预览与本地编辑。
---

# FaSlide 制作手册

FaSlide 用 `@faslide/sdk` 的 TypeScript SDK 描述演示稿，由 `faslide` CLI 编译为原生可编辑 PPTX。本页是主入口；签名、字段与选型细节按需读 `references/`。

## 1. 适用范围

用 `@faslide/sdk` 描述演示稿，由 `faslide` CLI 编译为原生可编辑 PPTX；适合制作原生文字与图文排版、预置形状与 Lucide 图标、表格、图片、块级/行内公式、16 类图表、整页切换与对象动画，并在 Studio 中本地预览与编辑。

## 2. 交付约定

- 代码项目交付 **`deck.ts` + 项目内 `assets/` + `.pptx`**，使用 `@faslide/sdk` 与内置 `atelierTheme` / `signalTheme`。
- 只用打包的 `faslide` CLI；`scene` 仅调试非交付；Studio 预览或自动保存成功不等于验收。
- 以目标 PowerPoint 打开实际 `.pptx` 验收版式、字体、图片、公式与动画；如实区分已验与未验项。

## 3. 推荐步骤

1. **受众与场景**：谁看、多久、要记住或决定什么；选一个主场景（[design.md](references/design.md)、[scenarios.md](references/scenarios.md)）。
2. **页面地图**：一行一页；判断句 + 主要证据 + 来源/口径，删掉不服务论证的页。
3. **主题**：只用 `atelierTheme`（`paper`/`midnight`）或 `signalTheme`（`daylight`/`navy`），一稿一套。
4. **写 `deck.ts`**：`export default defineDeck(...)`；先骨架与唯一 `id`，再逐页实现；坐标用 1280×720 画布 px（[api.md](references/api.md)）。
5. **资产/字体**：图片只放项目内 PNG/JPEG/GIF，路径相对入口；离线/跨机前用 `faslide fonts <字体名>` 预热缓存（§7）。
6. **构建**：运行 `faslide build deck.ts -o deck.pptx`。若有错误会清楚列出并阻止写出；修复后重跑同一条命令。报错查 [troubleshooting.md](references/troubleshooting.md)。
7. **预览验收**：`faslide studio <dir>` 看真实字体、排版与基础动效；可视化改稿只用 Studio 新建的托管演示；最终用目标 PowerPoint 验收。

## 4. 最小可运行示例

保存为项目中的 `deck.ts`（如 `decks/kickoff/deck.ts`），用 §6 的 `build` 运行；首次运行按需缓存主题字体：

```ts
import { atelierTheme, defineDeck, rect, section, slide, text } from "@faslide/sdk";

export default defineDeck(
  { title: "2026 启动会", theme: atelierTheme, language: "zh-CN" },
  [
    section("opening", {}, [
      slide({ id: "cover" }, [
        text("KICKOFF / 启动会", { id: "cover-eyebrow", box: [88, 112, 720, 32], role: "eyebrow" }),
        text("把复杂的事，\n讲清楚。", { id: "cover-title", box: [88, 176, 900, 200], role: "display" }),
        text("一页一判断，让证据服务判断。", { id: "cover-lead", box: [88, 408, 780, 56], role: "lead" }),
        rect({ id: "cover-rule", box: [88, 520, 120, 6], fill: "accent.base" }),
      ]),
    ]),
  ],
);
```

## 5. 能力地图

| 能力（链接为详情） | 常用入口（均从 `@faslide/sdk` 导入）与关键边界 |
|---|---|
| [文档/分节/页面](references/api.md) | `defineDeck`、`section`、`slide`/`defineSlide`；`title`/`theme` 必填，默认 1280×720（`"4:3"` 或自定义），各 `id` 唯一；`notes` 按需。 |
| [文本/marks](references/api.md) | `text`、`p`、`textBody`、`run`、`strong/em/accent/muted/code`、`formulaRun`；颜色仅来自 `role`/marks（无 `text.color`）；固定高度装不下报错，`fit:"growShape"` 仅增高自身；文字优先内嵌承载 Shape。 |
| [形状/路径/线条](references/api.md) | `rect`、`roundRect`、`ellipse`、`shape`、`path`、`line`、`connector`；原生几何；`line` 仅直线，箭头只对线生效。 |
| [预置形状](references/shapes.md) | `presetShape`、`PRESET_SHAPE_NAMES`、`PRESET_SHAPE_GROUPS`；81 个原生路径六组；`null` 语义见 §9。 |
| [图标](references/icons.md) | `libraryIcon`、`LIBRARY_ICON_NAMES`（`@faslide/sdk/icons` 或根入口）；仅 Lucide 394 个 kebab-case 原生描边路径；同页重复使用给唯一 `id`。 |
| [布局/组合](references/api.md) | `stack`/`row`/`grid` 透明容器，展开为独立对象；`group(id, box, children)` 原生组合，子节点用相对组左上角的局部坐标，只可含自由定位可视节点。 |
| [图片/背景](references/api.md) | `image(asset, opts)`、`background`、`gradient`；仅项目内 PNG/JPEG/GIF（§7）；`fit` 默认 `cover`、可 `contain`；信息性图片写 `alt`。 |
| [表格](references/api.md) | `table`、`cell`、`tableBorder`；原生可编辑；`rowHeights` 为最小行高，内容会撑高行。 |
| [公式](references/api.md) | 块级 `formula(latex, opts)`；行内 `formulaRun`/`inlineFormula` 或文字里的 `\(latex\)`；LaTeX→OMML 原生公式；`color` 用角色名；非法报 `FORMULA_INVALID`。 |
| [图表](references/charts.md) | `chart(spec, opts)`；16 类：11 类原生/组合可改数据，`waterfall` 近似，4 类 schematic 为形状示意、非数据图表（§9）。 |
| [动效/切换](references/api.md) | `motion(target, effect, opts?)`/`animate`；`slide({ animations, transition })`；14 种对象效果、6 种切换，严格校验参数；目标见 §9。 |
| [辅助组件](references/api.md) | `metricCard` 单 Shape 指标卡；`footer` 返回节点数组；`pt()` 点数→px；`tone` 角色别名。 |

## 6. CLI 速查

```text
faslide build <deck.ts> [-o <out.pptx>]   校验并生成原生 PPTX
faslide studio [dir] [--port <n>] [--no-open]   本地预览与编辑
faslide fonts [name...]                   查看缓存；带名称则预热字体
faslide skill install [--dir <skills目录>] 一次性：把内置 SKILL 安装到 Agent 目录（默认 ~/.agents/skills）
```

- `build` 是制作入口：先校验，**任何 error 都阻止写出**；通过后原子写入 PPTX。`-o` 可省（默认入口同目录同名 `.pptx`）；路径相对 cwd；失败不写新文件也不删除旧产物。
- 成功退出码 `0`，失败 `1`；错误、修复提示与输出路径直接打印在终端，无需额外参数。诊断包含 `code/severity/message/pageId/nodeId`。
- `fonts` 不带参数列出 27 款状态（`cached/downloadable/missing`）与缓存路径；带 key/family/file 名称时按需下载到 `$FASLIDE_HOME/assets/fonts`（默认 `~/.faslide/assets/fonts`）。
- `studio` 默认自动打开浏览器；`--port`、`--no-open` 按需使用。`skill install` 仅用于首次配置/升级 Agent 中的手册，`--dir` 指定 skills 父目录；详见 [cli.md](references/cli.md)。

## 7. 文件、资产与字体规则

- **入口/路径**：`deck.ts` 必须 `export default defineDeck(...)`；图片相对入口文件目录解析（非 cwd），与 `assets/` 同目录存放。
- **图片**：仅 PNG/JPEG/GIF（按字节/尺寸识别，不看扩展名）；SVG/WebP/EMF 等不可用，矢量用原生 `path`/预置/图标。必须真实位于项目目录内，`../`、目录外绝对路径或越界符号链接均被拒绝。
- **字体**：不随包分发。两套内置主题共用 `SourceHanSerifCN.ttf`、`LXGWXinXiHei.ttf`、`AlimamaShuHeiTi-Bold.ttf`；27 款可缓存 + 12 款仅对照系统字体。缓存 `$FASLIDE_HOME/assets/fonts`（非空优先）或 `~/.faslide/assets/fonts`。
- **离线缓存**：冷缓存编译或 Studio 选字体时按需下载、校验并缓存，命中不联网。离线前联网运行 `faslide fonts SourceHanSerifCN.ttf LXGWXinXiHei.ttf AlimamaShuHeiTi-Bold.ttf`，离线机复用同一 `FASLIDE_HOME`；缺失或下载失败阻断构建。
- **托管文档**：`projects/<name>/deck.doc.json` 由 Studio「新建演示」创建维护（`schema=1`，内含完整 Theme）；勿手写，不是 `deck.ts` 替代，两者不同步。

## 8. Studio 边界

- **代码项目只读**：`faslide studio <目录>` 实时预览并自动重编译；失败保留上次成功画面与诊断；Studio 不写源码/资产，改稿直接改 `deck.ts`。
- **托管文档可编辑**：Home「新建演示」生成 `deck.doc.json` 后可基础可视化编辑；保存经预检原子写盘，版本冲突保留本地草稿。waterfall/combo/schematic、复杂公式/动画仍用 SDK；无时间线编辑器。
- **本地工具**：仅 `127.0.0.1`、无鉴权，勿暴露公网；只导出 PPTX 到项目 `out/`，无 PNG/ZIP/PDF/HTML 导出；Studio 导出只拦 error；需要严格质量门禁时以 `faslide build` 为准。

## 9. 核心误区与硬规则

- **颜色只用语义角色，禁 hex**：`fill:"accent.base"`、`solid("accent.base",0.12)`、`stroke("border.subtle",1)`；传 `#...` 报 `THEME_UNKNOWN_ROLE`，`solid`/`gradient` 构造即抛错（角色见 design.md）。
- **helper 形态**：`stroke()` 第三参是对象（`{ dash:"dash", endArrow:"triangle" }`），`shadow()` 第二参也是对象或直接 `shadow:"soft"|"lifted"`；`tableBorder()` 第三参才是字符串。
- **文字无颜色参数**：颜色由 `role` 或 marks 决定（如 `accent("关键词")`）；只改 `background:"surface.inverse"` 不反色，应整页/整节换 `colorScheme`。
- **null 语义**：`presetShape` 的 `fill`/`stroke` 省略用默认（`accent.soft`/细描边），显式 `null` 为无填充/描边；`metricCard` 显式 `fill:null` 透明、省略用 `surface.raised`。
- **组合**：混入 `stack/row/grid` 报 `GROUP_UNSUPPORTED_CHILD`；组 `opacity<1` 含原生 table/chart/formula 时写出会被拒绝（CLI 报错退出 / Studio `ERR_EXPORT_UNSUPPORTED`）；保持这些节点所在组及祖先透明度为 1。经典图表 `opacity` 仅能为 1。
- **动画目标**：`target` 须为同页可视节点非空 `id`；`stack/row/grid` 不可做目标（展开后带显式 `id` 的可视子节点可）；`group` 只能整组做目标，组内子项不可单独动画。**公式禁区**：`formula` 节点、含行内公式的 Shape、含公式单元格的 Table 及任一后代含这些的 `group`，均被递归检查并在编译期以 `MOTION_TARGET_UNSUPPORTED` 拒绝，避免生成 PowerPoint 拒开的坏 PPTX；改为动画普通对象或移除即可，公式静态导出正常。
- **图表**：定量数据用原生图表，不用形状或截图冒充。11 类原生/组合写 ChartML+xlsx 可改数据；`waterfall` 是单系列 stacked bar 近似（`values` 为带符号增量、从 0 累计，无 `total`）；`heatmap/treemap/sunburst/sankey` 是原生形状示意图，**非数据图表**，无内嵌数据表/图例/色标。`combo` 仅主坐标轴；不支持的类型报 `CHART_UNSUPPORTED_TYPE`。
- **嵌入≠保真，预览≠验收**：嵌入字体不保证被 PowerPoint 采用；未在真实 PowerPoint 打开过就只能陈述 CLI/Studio 结果。无 PNG/PDF/HTML/ZIP/整页截图导出；截图不能替代原生对象；`scene.json`/`deck.doc.json` 不能冒充 PPTX；Studio 非发布服务器。
- **内容真实、克制设计**：不编造数据、来源、案例、证言、logo 或评价；缺失标假设/待补，预测显式标注；避免卡片墙、彩虹渐变、光球、emoji、满页动画（[design.md](references/design.md)）。

## 10. 完成前自检

- [ ] `faslide build deck.ts -o deck.pptx` 退出 0，打印生成路径、页数、大小；没有 error。
- [ ] 一页一判断；无溢出/遮挡/截断；数字有单位、期间与来源；示例/预测/估算明确标注。
- [ ] 图片在项目内且格式合规，信息性图片有 `alt`；字体已缓存，回退风险已知。
- [ ] 原生对象非整页截图；图表匹配数据通道，schematic 未冒充数据图；公式经真实 PowerPoint 验证或标明未验。
- [ ] 含动效时：目标 PowerPoint 放映验证通过，目标不含公式，无 `MOTION_*` 诊断。
- [ ] Studio 托管改动可复现、无未解冲突；代码项目以 `deck.ts` 为唯一真相；未混入测试/草稿；交付附已验/未验说明。

## 11. 参考文档地图

| 文档 | 读它解决什么 |
|---|---|
| [cli.md](references/cli.md) | build/studio/fonts 用法、路径、Studio、字体、验收、故障 |
| [api.md](references/api.md) | SDK 签名、字段、默认值、样式、组合、公式、动效、限制 |
| [charts.md](references/charts.md) | 16 类图表字段/示例、数据通道、schematic 边界与诊断 |
| [design.md](references/design.md) | 主题/语义色、排版、页面模式、图表选型、克制、场景倾向 |
| [shapes.md](references/shapes.md) | 81 个预置形状名称、语义、用法与限制 |
| [icons.md](references/icons.md) | 394 个 Lucide 图标 API、线宽颜色规则、推荐与索引 |
| [scenarios.md](references/scenarios.md) | 九类场景受众、叙事、页面地图、元素与避免 |
| [troubleshooting.md](references/troubleshooting.md) | 诊断码、按症状修复、PowerPoint 打不开隔离 |
