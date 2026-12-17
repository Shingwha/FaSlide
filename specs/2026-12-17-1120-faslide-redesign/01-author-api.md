# 01 · 作者 API 与主题/样式契约

## 1. 唯一入口与命名

- 公开运行时/类型只从 `@faslide/sdk` 根入口取得；独立图标入口 `@faslide/sdk/icons` 只导出 `libraryIcon`、`LIBRARY_ICON_NAMES`、`LibraryIconName`，不导入 SDK 根入口。
- 不导出 `normalizeNodes`、任何 Scene/DeckDoc/Resolved* 类型、`Theme` 物化结构或旧别名。
- 根入口构造器（每个只有一个名字）：
  - 文档：`defineDeck`、`section`、`slide`
  - 主题：`defineTheme`、`defineTextStyle`、`defineSurfaceStyle`、`defineTableStyle`、`defineChartStyle`
  - 样式值：`solid`、`linearGradient`、`stroke`、`shadow`
  - 形状：`shape`、`rect`、`roundRect`、`ellipse`、`path`、`presetShape`、`line`
  - 内容：`text`、`paragraph`、`span`、`inlineMath`、`image`、`table`、`cell`、`formula`、`chart`、`diagram`
  - 布局：`stack`、`row`、`grid`、`group`
- 全部构造器只接受一个 options 对象。不再有位置参数、尾部 options 自动识别或第三参数覆盖第二参数。
- 删除：`tone`、`pt`（单位换算内部保留；作者用 px 数）、`strong/em/accent/muted/code/run/formulaRun/inlineFormula/p/textBody`、`connector`、`motion/animate`、`defineSlide`、`metricCard/footer/createStarterDeck` 的根导出、`background` 旧 helper。
- `libraryIcon` 不作为根导出；需要时从 `@faslide/sdk/icons` 导入，根 SDK 不加载图标目录。

## 2. 文档

```ts
defineDeck({
  title: string;
  theme: Theme;
  size?: "16:9" | "4:3" | { width: number; height: number };
  language?: string;
  author?: string;
  subject?: string;
  defaults?: { background?: BackgroundInput };
  sections: SectionSpec[];
}): DeckSpec

section({ id?, title?, background?, slides }): SectionSpec
slide({ id?, background?, notes?, transition?, children }): SlideSpec
```

- `defineDeck` 返回 `{ kind: "deck", ... }` 的纯作者声明；不归一化 id、不检查引用/颜色、不解析主题。
- `defineDeck` 不做 `normalizeNodes`；校验在 compiler。
- section/slide id 若显式给出，全 Deck 唯一；缺失时编译器按顺序生成内部键，不影响输出。
- 节点 id 显式给出时仅在所在 slide 内要求唯一；动画不依赖 id。`text` 等可省略 id。
- 编辑器专用 `locked/layer/tags/name` 不在任何新节点类型中。
- 顶层节点必须有可解析 `box`；组合内节点使用画布坐标，编译器计算组合包围盒与局部转换。布局子项规则见 §7。

## 3. 基础值

```ts
type HexColor = `#${string}`;                    // 运行时严格要求 /^#[0-9a-fA-F]{6}$/
type Box = { x: number; y: number; width: number; height: number };
type BoxInput = [number, number, number, number] | Box; // [x,y,width,height]
```

- 所有坐标/尺寸/字号/间距单位均为逻辑 px（96dpi）；动画时间 ms，角度 degree。
- 颜色以主题引用对象 `theme.colors.x`（`ColorRef`）或直接六位十六进制字符串给出。对象外不再使用 `"primary"` 之类魔法字符串。
- 数字 token 引用来自主题（`theme.spacing.md`、`theme.radii.card`、`theme.strokeWidths.hairline`）；数字可直接给出作局部例外。
- 图片、字体等本地路径是项目根相对路径，由项目加载/编译器解析；多文件不改变路径基准。

## 4. 主题（详细见 02）

```ts
const theme = defineTheme({
  name?: string,
  colors: { background, surface, text, muted, primary, onPrimary, border,
            accent?, onAccent?, positive?, warning?, danger?, info?, ...custom },
  fonts?: { [fontName]: string | { file: string } | { family: string; ... } },
  spacing?: Record<string, number>, radii?: Record<string, number>,
  strokeWidths?: Record<string, number>, shadows?: Record<string, ShadowInput>,
  chartPalettes?: { categorical?: HexColor[]; sequential?: HexColor[]; diverging?: HexColor[] },
  textStyles?: Record<string, TextStyleInput>,
  surfaceStyles?: Record<string, SurfaceStyleInput>,
  tableStyles?: Record<string, TableStyleInput>,
  chartStyles?: Record<string, ChartStyleInput>,
});
```

- `colors.chart` 不再是机制性特例；数据色板由 `chartPalettes` 提供，缺省由核心色推导。
- `theme` 是带类型的逻辑主题，返回 `colors/fonts/spacing/radii/strokeWidths/shadows/chartPalettes` 的 token 句柄及各类样式句柄。主题对象含唯一身份；引用带主题身份，编译器拒绝跨主题引用。
- `defineTheme` 不抛语义错误、不物化字体/色阶。它在返回对象上保留作者配置（原始定义）供 compiler 物化；`ResolvedTheme` 只在 compiler 内部。
- 颜色核心 token 仍要求七个基础键；`accent` 等有默认派生。自定义颜色键在 `theme.colors` 上返回带主题身份的 `ColorRef`；当前类型以字符串键签名暴露句柄，未知动态引用由 compiler 校验并诊断。
- 字体角色名任意；默认主题提供 `heading/body/emphasis/mono`，都指向已注册 MiSans。字体值可为注册字体引用（family/key/file/alias）或项目内 `.ttf/.otf` 文件对象。自定义字体继续走现有加载/子集/嵌入管线。
- 基础 token 可为空/缺省使用文档化默认；一旦主题定义覆盖，引用处处解析。未引用主题值不改变输出。

## 5. 样式与优先级

- 三层：基础值 token → 可复用样式配方 → 组件结构。
- 样式配方均可命名于主题，也可局部创建（`defineTextStyle(...)` 等）并直接传给元素/组件。主题句柄是命名引用，局部样式是值。
- 所有样式字段在主题定义内部可写同主题的 token 名（如 `font:"heading"`, `color:"text"`）；在主题外部节点/局部定义中必须使用 `theme.fonts.heading` / `theme.colors.text` 句柄或直接字面值。
- 解析顺序固定：行内片段显式属性 > 段落显式属性 > 节点/组件部位显式属性 > 显式引用的样式配方 > 内置中性基线。`undefined` 继承上一层；`null` 只对可清除的 paint/shadow/stroke 有意义并清除样式/基线值。
- 不允许将整份 theme 传给普通元素或组件，也不允许组件按名字读取主题默认样式。
- 组件默认只用自身文档化的中性基线；引用主题必须由调用方传入明确句柄/样式。

## 6. 文本与形状

```ts
text({
  text: string | Paragraph | Array<string | Paragraph>,
  box?: BoxInput, // 顶层必需/布局可提供；由 compiler 判断
  style?: TextStyleRef | TextStyleInput,
  // 文本体级显式覆盖：font?, size?, lineHeight?, tracking?, color?, italic?, underline?, align?, verticalAlign?, inset?, fit?
  ...common
}): TextSpec

paragraph({ parts: Array<string | InlineSpan | InlineMath>, style?, color?, align?, list?, spaceBefore?, spaceAfter? }): Paragraph
span(text: string, props?: { font?, size?, color?, italic?, underline?, tracking?, bold?, ... }): InlineSpan
inlineMath(latex: string): InlineMath
```

- `text()` 返回一个带 `geometry:{kind:"rect"}` 与 `text` 的 Shape 作者节点；不暴露内部 kind。
- `paragraph` 中字符串即普通文本；行内样式通过 `span()`（支持 font/color/italic/underline；size/tracking 不在公开 span 类型中），段落与文本体的 style/尺寸/间距由显式属性决定。无任意字符串 `marks`。
- 行内公式为结构化 `inlineMath(latex)`，块公式为 `formula({ latex, ... })`。不解析正文中的 `\(...\)`/`$...$`。
- 删除 `TextBodyDef/ParagraphDef/RunDef` 等编译器结构作为公开类型；公开的是 `TextInput`/`Paragraph`/`Inline*`。

```ts
shape({ geometry: GeometryInput, box?, fill?, stroke?, shadow?, radius?, text?, textStyle?, ...common }): ShapeSpec
rect({ box?, fill?, stroke?, shadow?, radius?, text?, ... }): ShapeSpec
roundRect({ radius?: number | RadiusRef, ...ShapeProps }): ShapeSpec
ellipse({...}): ShapeSpec
path({ viewBox, commands, fillRule?, ...ShapeProps }): ShapeSpec
presetShape({ name: PresetShapeName, box?, fill?, stroke?, shadow?, text?, ... }): ShapeSpec
line({ from: PointInput | [number, number], to: PointInput | [number, number], stroke?, startArrow?, endArrow?, shadow?, opacity?, id?, motion? }): ShapeSpec
```

- 形状样式统一通过 `shape` props：`fill` 接受颜色句柄/hex、`solid`、`linearGradient`、`null`（`undefined` 用基线/透明）；`stroke` 接受 `stroke(...)` 或 `null`；`shadow` 接受 `shadow(...)`、主题 shadow 句柄或 `null`。
- `rect` 默认透明不变；`presetShape` 可保留文档化主题无关默认样式（surface 句柄需要主题，不隐式取主题；默认采用中性内置值）。具体默认在实现时固定并测试。
- 几何/路径命令使用公开纯值类型；内部 `GeometryDef` 等不导出。路径 `fillRule` 若不能原生保真见 03。
- `line` 仅直线，保留直箭头能力；`line` 与普通 shape 共用 stroke/arrow 模型。
- 所有内容节点共享 `id?` 与 `motion?`，及支持的通用外观属性；`opacity` 作为所有可视节点的可选属性可传，编译器按能力补全/忽略。

## 7. 布局与组合

```ts
stack({ box: BoxInput, gap?: number | SpacingRef, padding?: number | Insets | SpacingRef, align?, children }): StackSpec
row({ ...StackProps }): RowSpec
grid({ box, columns, gap?, columnGap?, rowGap?, padding?, align?, children }): GridSpec
group({ id?, box?: BoxInput, children, opacity?, motion? }): GroupSpec
```

- `stack/row/grid` 是排版容器，最终展开为定位后的可视节点；容器自身不进入 Scene。可以嵌套。
- `group` 是原生可编辑组合；children 使用与外部相同的画布坐标，`box` 可省略由编译器取子节点并集；显式 box 仅作声明性包围盒，不改变坐标解释。组合内允许布局容器：先计算布局为定位节点，再转成组内局部坐标。
- 不再要求组合内节点手写局部坐标，也不因布局容器报 `GROUP_UNSUPPORTED_CHILD`。
- 组合的 overflow/空组合等结构无效在编译期诊断。

## 8. 表格

```ts
cell({ text: string | Paragraph | Array<string | Paragraph>, style?, fill?, borders?, colSpan?, rowSpan?, padding?, align?, verticalAlign? }): CellSpec
table({
  box?: BoxInput, columns: Array<number | { width?: number; align? }>, rows: CellSpec[][],
  style?: TableStyleRef | TableStyleInput, headerRows?, rowHeights?, border?, padding?,
  fill defaults..., opacity?, id?, motion?
}): TableSpec
```

- 保留合并、列宽、最小行高、公式行内内容、表头/斑马纹、每格边框/填充/内边距。
- 表格整体视觉默认由显式 tableStyle 控制；未指定时使用编译器中性基线并支持字段级覆盖。主题表样式不自动应用。
- 删除 `tableBorder` helper；边框直接结构 `{ color?, width?, dash? } | null`，颜色用颜色句柄/hex。

## 9. 数据图与示意图

```ts
chart({ type: "column" | "bar" | "line" | "area" | "pie" | "doughnut" | "scatter" | "bubble" |
                "radar" | "candlestick" | "waterfall" | "combo",
        categories: string[], series: ..., box?, title?, showLegend?, legendPosition?,
        showDataLabels?, yAxis?, radarStyle?, flows? only合法项, style?, id?, motion? }): ChartSpec
diagram({ type: "heatmap" | "treemap" | "sunburst" | "sankey", categories, series/flows 按类型, box?, title?, style?, id?, motion? }): DiagramSpec
```

- `chart` 是 `ChartSpec` 判别联合，各 type 只包含适用字段和 series 变体：
  - 基础系列：`{ name, values, color? }`。
  - scatter/bubble 强类型 X/Y/size；candlestick OHLC/HLC；combo series 的 `type: "column"|"line"|"area"` 与 `axis?: "primary"|"secondary"`（次坐标轴本次作为被忽略的可选修饰，使用主轴绘制，不报错）；pie/doughnut 约束单系列；waterfall 单系列。
  - 无 `chartType` 别名；无 `spec`/`options` 两处合并；无 `yAxis` 于饼图等无意义字段。
- `diagram` 只接受适合该图的字段：heatmap/treemap/sunburst 使用 categories/series/values；sankey 使用 categories、flows（可用 `series: []`/省略）。图例/轴等字段不存在。颜色/标题/样式按 diagram 自身真实支持项。
- `waterfall` 仍是 `chart` 且语义明确为原生堆叠柱降级；示意图仍生成为原生可编辑形状，不写 ChartML/xlsx。
- 无效数据/不支持 type 属于内容错误；合法可选修饰无法保真则按 03 忽略。

## 10. 公式、图片

```ts
formula({ latex, box?, fontSize?, color?, align?, opacity?, id?, motion? }): FormulaSpec
image({ src, box?, fit?, crop?, alt?, radius?, shape?, mask?, border?, shadow?, opacity?, id?, motion? }): ImageSpec
```

- `formula` 块级节点；颜色接受颜色句柄/hex；字号 px，范围由编译器校验/规范化。字体固定 Cambria Math 等现有内核行为。
- `image.src` 是项目根相对 asset 路径，PNG/JPEG/GIF；仅允许现有裁剪/圆角/蒙版/边框/投影。`shadow`/`border` 颜色可显式引用主题。
- `background` 可以是颜色句柄/hex、渐变或 `{ image: src, fit?, crop?, opacity? }`；slide/section/deck defaults 接受相同类型。

## 11. 动画

- 节点直接声明 `motion?: MotionSpec | MotionSpec[]`；删除 `slide.animations`、`slide(..., animations)` 第三参数、字符串 target id。
- `MotionSpec` 按 `effect` 判别：现有 14 种 `appear/fadeIn/flyIn/wipe/zoom/pulse/grow/spin/fadeOut/disappear/flyOut/wipeOut/zoomOut/motionPath`；公共字段 `start?`、`duration?`、`delay?`，按效果专属 `from/to/direction/scale/degrees/path`。不再允许无关字段混用。
- 播放顺序按作者节点在组合/展开结果中的遍历顺序；嵌套组合内子节点的动画按能力忽略，组合自身动画整体生效。
- 保留 `slide.transition?: "fade"|"push"|"wipe"|"cover"|"dissolve"|"zoom"`。
- 公式/包含公式对象上的动画、布局容器本身动画等不能原生安全表达的情况由 compiler 默认忽略（不报错）。

## 12. 组件层

- `metricCard(Props)`、`footer(Props)` 等移入 `@faslide/components`（或位于 packages/components），不得由 `@faslide/sdk` 根导出。
- Props 由组件定义结构字段 + 可传入通用样式部位（如 `appearance?: SurfaceStyleRef | SurfaceStyleInput`、`labelStyle?`、`valueStyle?`、`fill?` 等）；不得依赖隐藏的 deck theme 或读取 `theme.textStyles.xxx`。
- 组件内部只用公开 SDK 构造器；默认外观为组件自身中性基线，主题值/命名样式须显式传入才生效。
- `createStarterDeck` 删除，不保留 starter 根 API；示例项目放在 examples/tests fixtures 中。

## 13. 公开类型约束

- `DeckSpec`、`SlideSpec`、`TextSpec`、`ShapeSpec`、`TableSpec`、`ChartSpec`、`DiagramSpec`、`FormulaSpec`、`ImageSpec`、`GroupSpec`、各 Style/Token 句柄类型从根入口导出。
- 公共类型不能互相默认泄露内部 normalized/Scene 字段。SDK 允许依赖 core 中纯值/单位工具，但不再从 core 重导出 compiler 类型。
- 主题句柄以类型化运行对象提供（`ColorRef/FontRef/TextStyleRef/...`），本地样式与节点参数只接受这些句柄或字面值；编译器校验动态传入的未知/跨主题引用。自定义颜色/字体/样式键当前通过字符串索引的类型化记录暴露，不声称对任意拼错键提供字面量补全。
