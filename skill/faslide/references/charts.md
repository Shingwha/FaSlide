# FaSlide 图表参考（16 类）

> 以当前 `packages/core/src/types.ts`、`packages/compiler/src/charts/{resolve,chartml,schematic,parts}.ts` 为准；通用元素、颜色、公式与动效见 [api.md](api.md)。

## 1. 模型与 API

`chart(spec: ChartSpecDef, options?: ChartOptions): ChartNodeDef`（`@faslide/sdk`；字段见 [api.md](api.md)）。

- **原生 12 类**：`column,bar,line,area,pie,doughnut,scatter,bubble,radar,candlestick,waterfall,combo` → Scene `kind:"chart"`；PPTX 为原生 ChartML + 图表 rels + 内嵌 xlsx。
- **schematic 4 类**：`heatmap,treemap,sunburst,sankey` → `ResolvedChartSpec.representation:"schematic"`，编译为 `kind:"group"` 的原生 Shape 组（tags `chart:schematic`,`chart:<type>`）；**无 ChartML/嵌入工作簿/图表部件，不是可编辑数据的图表对象**。
- **waterfall=native-approx**（文档标记，非 API 字段）：Scene 仍是原生 chart，PPTX 用透明 Base+可见 Height 的堆叠柱近似，无原生瀑布连接线；SVG 预览的虚线连接线 PPTX 没有，勿依赖。
- `chart()` 返回 `{kind:"chart",id?,frame?,opacity?,name?,tags?,spec}`；`spec={...spec,...overrides}`。`ChartOptions` 仅 `id?,box?,title?,showLegend?,legendPosition?,showDataLabels?,yAxis?,opacity?,name?,tags?`：其中与 spec 同名键浅覆盖，**勿显式传 `title:undefined` 等**（会抹掉 spec 字段）；不接收 layer/locked。
- 所有数值须真 number 且有限；不允许 `NaN/Infinity/数字字符串/null` 占位（除本文明确允许的负值范围）。`categories` 必填、非空数组、每项 trim 后非空。通道长度默认=类别数。

## 2. 16 类总览矩阵

`native`=原生 ChartML；`native-approx`=原生堆叠柱近似；`schematic`=原生形状示意图。所有通道长度默认=类别数/点位数。

| type | 表示 | 数据要求（每系列） | 核心限制 / 语义 |
|---|---|---|---|
| `column` | native | `values` Y；≥1 系列 | 簇状柱、非堆叠/非百分比、无次轴；可正负0；`yAxis` 有效。 |
| `bar` | native | 同 column | 横向簇状条；`yAxis` 管数值轴；无堆叠。 |
| `line` | native | `values`；≥1 系列 | 类目等距轴；固定 2pt 实线+圆点、不平滑、无缺口语义。 |
| `area` | native | `values`；≥1 系列 | standard 重叠面积（约22%填充+2pt描边），非堆叠；多系列会重叠。 |
| `pie` | native | 恰好 1 个系列 | 预览只给 `>0` 的值分扇区（0/负跳过但 resolve 不报）；应全正；显式 `series[0].color` 整图单色；无 yAxis。 |
| `doughnut` | native | 恰好 1 个系列 | 同 pie；固定孔深 50%、起始角0°，不可调；无中心文字 API；无 yAxis。 |
| `scatter` | native | `values`=Y 且 `xValues` 必填；≥1 系列 | 双数值轴、仅圆点无连线/趋势线；xValues 有限可负/重复/乱序；`categories` 仅点位槽名；无 xAxis 配置。 |
| `bubble` | native | `values`=Y、`xValues`、`sizeValues` 必填；≥1 系列 | 双数值轴；`sizeValues` 有限且 **≥0**；按面积原值全局归一；无连线/逐气泡色；`yAxis` 仅控Y。 |
| `radar` | native | `values`；≥1 系列 | `radarStyle`：`standard` 仅线、`marker`(默认)线+点、`filled` 约22%填充+点；<3 类退化但 resolve 不报。 |
| `candlestick` | native | `values`=Close、`highValues`、`lowValues` 必填，`openValues` 可选；≥1 系列 | 逐点 `high≥max(open,close)`、`low≤min(open,close)`、`high≥low`；全图系列须同为 OHLC 或同为 HLC；配色固定；无成交量。 |
| `waterfall` | native-approx | 恰好 1 个系列；`values` 为带符号增量 | 自动从0累计；负增量 `status.critical.fg`，非负用系列色；无总计语义/无原生连接线；`showDataLabels` 显示带符号 delta。 |
| `combo` | native | ≥1 系列；每项 `type`/`chartType` 为 `column|line|area`，可 `axis:"primary"` | 缺省首系列 column、其余 line；同时给时 type 优先；`axis:"secondary"` 明确报错（次轴未实现）；所有 mark 共享同一主轴刻度；无堆叠。 |
| `heatmap` | schematic | `series` 每项是一行、`values` 是列；≥1行 | 可正/负/0；全矩阵 min→max 线性映射 `data.sequential`；无颜色条/图例/轴标题；数值标签仅非负且空间足够时自动显示。 |
| `treemap` | schematic | 恰好 1 个系列；`values` 非负且至少一个 >0 | 单层、按 category 顺序交替横/竖 slice-and-dice；分类色按下标；无层级/交互；小块自动隐藏标签。 |
| `sunburst` | schematic | ≥1 个父系列；每系列 `values` 非负等长；整体至少一个 >0 | 固定两层：`series[i]` 为父环、`values[j]` 为 `categories[j]` 子块；无第三层/下钻/图例。 |
| `sankey` | schematic | 非空 `flows`；`categories` 为全部节点；通常 `series:[]` | `from/to` 必须精确匹配类别、`value` 正有限；不校验守恒/环；无流量数字标签；`series` 不参与绘制。 |

## 3. 公共字段与校验

### 3.1 `ChartSpecDef` 全字段（无其它隐藏开关）

- `type`：上文16个字面量，必填；其它值（含拼错、`line3D/funnel/map/stock3D`）→`CHART_UNSUPPORTED_TYPE`，不会近似。
- `categories`：`string[]` 必填，非空数组，每项为非空（trim后）字符串；类别数=槽位数。
- `series`：`ChartSeriesDef[]` 必填，通常≥1项；仅 sankey 可 `[]`（须非空 flows）；空/非数组→`CHART_INVALID_DATA`。
- `title?:string`：须字符串；图内标题（schematic 由形状绘制），空串等同无标题。
- `showLegend?:boolean`（默认true）：原生/pie/doughnut 生效；schematic 忽略；非 bool 报错。
- `legendPosition?:"top"|"bottom"|"right"`（默认bottom）：无 left；即使 showLegend:false 或 schematic，非法值仍报 `CHART_INVALID_DATA`。
- `showDataLabels?:boolean`（默认false）：原生图逐点显示数值，waterfall 为带符号增量；schematic 忽略（自动决定标签）；非 bool 报错。
- `yAxis?:ChartYAxisDef`：`{title?:string;min?:number;max?:number;numberFormat?:"number"|"percent"|"integer"}`。只控值轴（bar 为横向数值轴；scatter/bubble 仅Y；radar值轴）；`title` 须 string，`min/max` 须有限 number（**不校验 min<max**），`numberFormat` 默认 number=General、percent 显示 `0%`（输入0.25→25%，不自动×100）、integer 显示 `0`。pie/doughnut 及四类 schematic 完全忽略且不校验（非法值也不报）。无 xAxis/次轴/堆叠配置。
- `radarStyle?:"standard"|"marker"|"filled"`（默认 marker）：仅 radar 校验；standard 仅线，marker 线+圆点，filled 约22%填充+线+点；其它类型忽略。
- `flows?:ChartFlowDef[]`：仅 sankey 允许，且必填非空；其它类型传任何值（含`[]`）→`CHART_INVALID_DATA`。

### 3.2 `ChartSeriesDef` / `ChartFlowDef` 全字段

- `name:string` 必填（只要求 string，不强制非空）：系列名/图例/行名/父环名；sankey 的 series 不绘制。
- `values:number[]` 必填，长度=类别数、逐项有限 number：普通图Y；pie/doughnut扇区；heatmap单元；treemap/sunburst面积；candlestick=Close；waterfall=有符号增量；scatter/bubble=Y。
- `color?:ColorRole`：只可角色字符串。普通图默认 `data.categorical[i%len]`，显式覆盖不使后续缺省系列顺延取色；pie/doughnut 显式时整图同色，缺省逐扇区按类别下标轮转分类色；schematic 无视觉效果（非法角色仍可报错）。未知角色→`THEME_UNKNOWN_ROLE`。
- `type?: "column"|"line"|"area"` 与别名 `chartType?` 同上：仅 combo mark，同时给以 type 为准；其它单类型忽略。`axis?: "primary"|"secondary"`：仅 combo，缺省 primary；secondary 明确 `CHART_INVALID_DATA`（次轴未实现）。
- `xValues?:number[]`：scatter/bubble 必填、等长、有限，可负/重复/不排序；其它类型忽略。`sizeValues?:number[]`：bubble 必填、等长、有限且**≥0**；其它忽略。`openValues?:number[]`：candlestick 可选，省略=HLC、提供=OHLC，同图所有系列模式须一致。`highValues/lowValues?:number[]`：candlestick 必填、等长有限，见 §4.1。

`ChartFlowDef={from:string;to:string;value:number;color?:ColorRole}`（仅 sankey.flows）：from/to 必为 categories 中精确节点标签；value 有限且 >0；color 可选角色字符串，非法类型→`CHART_INVALID_DATA`，未知字符串角色则静默回退。解析不校验流量守恒/损耗/环/自环（自环不报错），业务上应自行保证 DAG 与口径；sankey.series 不参与绘制，推荐 `series:[]`。

### 3.3 配色、主题、字体与透明度

- **只认角色，不写 hex**。普通系列：显式 `series[i].color` 优先，否则 `data.categorical[i%len]`；缺失/未知→`THEME_UNKNOWN_ROLE`。饼/环：显式 `series[0].color`→全部扇区同色（sliceColors 同值）；否则逐扇区 `data.categorical[r%len]`，写入 `sliceColors`/逐点 `dPt`。waterfall：delta<0 强制 `status.critical.fg`（缺角色报错），否则系列色。
- schematic 调色：heatmap 用 `data.sequential` 全局 min→max 线性插值（低→高）；treemap/sunburst/sankey 节点用 `data.categorical`；sankey flow 颜色=`flow.color` 有效角色，否则按 flow 下标分类色，透明度约0.42；**flow.color 未知字符串角色静默回退（不报诊断），勿依赖**。四类 schematic 在 resolve 时统一要求 scheme 含 `data.categorical`、`data.sequential`、`status.positive.fg`、`status.critical.fg`、`ink.muted`，缺任一→`THEME_UNKNOWN_ROLE`（即使该类型未直接使用）；`showLegend/legendPosition/showDataLabels/yAxis/series[].color` 对 schematic 无视觉效果（`title` 绘制，sankey `flows[].color` 有效）；前三个布尔/枚举字段仍做通用校验，yAxis 完全不校验。
- 样式色取 `Theme.data.chart.{titleColor,labelColor,axisColor,gridColor}`，缺失角色→`THEME_UNKNOWN_ROLE`。字体解析 `theme.data.chart.fontStack → fontStacks[stack].latin → fontFaces[face].family`；失败报 error `THEME_UNKNOWN_FONT`（可能退回其它可用 face，完全无 face→chart:null；有 error 仍阻断）。内置主题字号均 title20/label13/axis12/legend13 px；无 chart 级字体/字号字段，改样式改 Theme.data.chart。
- scheme 取 slide 解析结果（slide>section>defaults>theme.defaultScheme）；`atelierTheme` 默认 paper（另有 midnight），`signalTheme` 默认 daylight（另有 navy）；未知→`THEME_UNKNOWN_SCHEME`。自定义 Theme 须过 `validateTheme`（见 [api.md](api.md)）。
- **opacity**：原生图（含 waterfall/combo）只允许省略或1；非1在编译报 `CAPABILITY_UNSUPPORTED` 并丢弃节点。schematic 的 opacity 写在生成的 Scene group 上，可整体透明。opacity 属于节点/ChartOptions，不属于 spec。

## 4. 16 类最小示例与数据约束

以下每行是一个合法 `ChartSpecDef`；统一以 `chart(spec,{id:"demo",box:[72,110,1136,520]})` 调用（box 单位 px，随画布调整）。示例只保留最小必填数据，可选字段见 §3。

```ts
// 原生 12 类
{type:"column",categories:["Q1","Q2","Q3"],series:[{name:"营收",values:[12,18,22]},{name:"成本",values:[8,12,13]}]}
{type:"bar",categories:["自然搜索","合作伙伴","社交媒体"],series:[{name:"转化率",values:[0.18,0.26,0.11]}]}
{type:"line",categories:["1月","2月","3月"],series:[{name:"移动端",values:[32,36,41]},{name:"桌面端",values:[28,27,29]}]}
{type:"area",categories:["Q1","Q2","Q3"],series:[{name:"节省工时",values:[120,280,460]}]}
{type:"pie",categories:["直销","线上","零售"],series:[{name:"收入",values:[50,30,20]}]}
{type:"doughnut",categories:["研发","市场","运营"],series:[{name:"预算",values:[55,28,17]}]}
{type:"scatter",categories:["样本A","样本B","样本C"],series:[{name:"样本",values:[4.6,3.9,4.8],xValues:[29,49,79]}]}
{type:"bubble",categories:["产品A","产品B","产品C"],series:[{name:"产品线",values:[18,32,12],xValues:[0.22,0.48,0.35],sizeValues:[10,25,40]}]}
{type:"radar",categories:["策略","设计","研发","交付"],series:[{name:"团队A",values:[4,3.5,4.5,3]},{name:"团队B",values:[2.5,4.5,3,4]}],radarStyle:"filled"}
{type:"candlestick",categories:["D1","D2","D3"],series:[{name:"ACME",values:[104,106,103],openValues:[100,104,107],highValues:[108,109,108],lowValues:[98,101,101]}]}
{type:"waterfall",categories:["期初","增长","成本"],series:[{name:"变动",values:[120,35,-40]}]}
{type:"combo",categories:["Q1","Q2","Q3"],series:[{name:"营收",values:[12,18,22],type:"column"},{name:"利润率",values:[4,6,8],type:"line"},{name:"区间",values:[10,14,12],chartType:"area"}]}
```

```ts
// schematic 4 类
{type:"heatmap",categories:["周一","周二","周三"],series:[{name:"上午",values:[18,32,28]},{name:"下午",values:[45,52,39]}]}
{type:"treemap",categories:["直销","合作伙伴","线上"],series:[{name:"收入",values:[50,30,20]}]}
{type:"sunburst",categories:["企业版","专业版"],series:[{name:"华东",values:[60,40]},{name:"华南",values:[45,55]}]}
{type:"sankey",categories:["采集","清洗","发布"],series:[],flows:[{from:"采集",to:"清洗",value:70},{from:"清洗",to:"发布",value:55}]}
```

### 4.1 逐类补充要点

- **column/bar/line/area**：≥1 系列，每项 `values.length===categories.length`，全部有限 number（可负、可0；无 null 空点）。column/bar 为 clustered，不堆叠；line 固定实线/圆点/不平滑；area 为 standard 重叠（约22%填充），多系列易遮挡。axis 等距类别，无日期轴/数值X轴；`showDataLabels` 原生图逐点显示值。
- **pie/doughnut**：仅1系列；resolve 不拒绝0/负数，但预览按 `>0` 分扇区（零/负跳过），业务数据应全为正且总和有意义。默认分类色逐扇区；显式 `series[0].color` 整图同色。`yAxis` 忽略。doughnut 固定 `firstSliceAng=0`、`holeSize=50`，中心留白无法通过 API 写文本（可外置 `text` Shape，注意勿遮挡）；PPTX 中 doughnut 不写 `dLblPos`。建议饼≤5项、环2–4项，小份额改条形图。
- **scatter/bubble**：XY 双数值轴，`categories` 只是每点槽位名（不驱动刻度）；`xValues` 必填等长，可负/重复/不排序。纯点无连线；`showDataLabels` 显示 Y 值而非 (x,y) 坐标。bubble 还需等长 `sizeValues` 非负；size 是**气泡面积原始值**，全局最大归一为100，正极小值下限2、0保持0（ChartML缓存与工作簿同值），不是半径/直径；跨系列共享同一最大值。不可逐点设色/负值/趋势线。
- **radar**：≥1 系列，values 等长有限；建议4–7个同量纲维度并显式 yAxis.min/max。`standard` 无线点标记，`marker`（默认）圆点+线，`filled` 约22%填充+圆点+线；无 spider 等别名，<3类虽 resolve 不报但图形退化。`showDataLabels` 易重叠。
- **candlestick**：≥1 系列，但推荐单系列；`values=Close`、`highValues/lowValues` 必填、`openValues` 可选；所有系列必须同为 OHLC（含 openValues）或同为 HLC（全部省略）。OHLC 时每点 `high≥max(open,close)` 且 `low≤min(open,close)`；HLC 即 open=close，要求 `high≥close≥low`；同时始终 `high≥low`。违规/混用→`CHART_INVALID_DATA`。涨跌样式固定（OHLC 涨白实体、跌深灰 `#404040`，影线灰），`series.color` 不控制蜡烛色；`showDataLabels` 显示 Close；无成交量/均线。
- **waterfall**：恰好1系列，values 是带符号增量，可正/负/0；从 running=0 累计，每步 `start=running, end=start+delta, base=min(start,end), height=abs(delta)`。负 delta 用 `status.critical.fg`（缺角色报错），非负用系列色。PPTX 以透明 Base + 可见 Height 的 stacked bar 近似（gapWidth55、overlap100），`showDataLabels` 自定义带符号增量标签（正数带 `+`，负数负号，按底色选白/主题 label 色）；无 `total/isTotal/subtotal` 特殊配置，要“总计”可显式加一个拉回0的增量但按普通增量着色。SVG 的虚线连接线在 PPTX 中不存在；无原生连接线/多系列/堆叠合计语义。
- **combo**：≥1 系列；每项 mark 取 `type ?? chartType ?? (首项?"column":"line")`（若同时给 type 与 chartType，以 type 为准；二者均非合法 mark→`CHART_INVALID_DATA`；`type:"bar"` 不合法）。`axis` 缺省 primary；任何 `secondary` 直接 `CHART_INVALID_DATA`（未实现次轴）。相同 mark 分到同一原生 chart group，但全部共享同一对主坐标轴；不堆叠。不同量纲不要硬叠：拆图或先归一化。line 标签显示于点上方，column/area 原生默认位置。
- **heatmap**：≥1行；每行 values 长度=类别数，有限可负/0/正。全矩阵 min→max 线性映射到 `data.sequential` 两端插值（min=max 时避免除零取低端）；无颜色条/图例/轴标题。格内数值仅当 `value≥0` 且（cellW≥34px 或 cellH≥24px）时绘制，四舍五入至多2位小数，按底色亮度选白/主题标签色；负值仍有色块但不写数字。行列标签始终尝试绘制（主题 axisSize），没有 `showDataLabels` 控件。建议≤8行×8列或增大 box。
- **treemap**：恰好1系列；values 有限、非负、至少一个 >0（全非正→resolve `CHART_INVALID_DATA`）。布局按输入顺序交替横/竖 slice-and-dice：首项占 `max(0.02, value/total)` 的第一条带，余项递归；不是 squarified/最优矩形，因此大项/重要项排前、小项排后可减少碎片。矩形按类别下标取分类色；仅内框宽≥42px 且高≥24px 时画类别名，高≥40px 才额外画数值（至多2位小数，按亮度选白/主题色）。无层级/嵌套/下钻/图例/标签开关。
- **sunburst**：≥1 个父系列（每个=一层父环），每个 `values` 等长于 categories、非负有限，全图合计至少一个 >0（全0→`CHART_INVALID_DATA`）。固定两层：父扇区角宽=该 series 总和/全图总和；其子块再按该父系列内各 value 占比切分；同一个 `categories[j]` 名称在每个父下重复。父色 `categorical[(parentIndex*2)%len]`，子色 `categorical[childIndex%len]`；无第三层/下钻/图例/交互。父标签角宽>0.3rad 才绘制（字号≤12），子标签>0.28rad（字号≤11），零/近零跳过；中心固定显示所有父系列名以 ` · ` 连接，无独立中心文本 API；标题绘制。
- **sankey**：`categories` 是节点全集（非空），`flows` 非空数组、每项对象、from/to 必须在 categories、value 有限>0；`series` 不参与绘制（推荐 `[]`），节点16px宽矩形，按节点下标取分类色。`flow.color` 角色可覆盖流向色，否则按 flow 下标分类色，透明度约0.42；**未知字符串角色静默回退，不报错**。resolve 不校验流入=流出/损耗/环/自环，业务上建议提供 DAG 并自行守恒；布局用拓扑最长路径分层（环/自环有兜底），避免依赖环上布局。默认仅在节点旁写节点名（末层左侧否则右侧），**无流量数值标签/图例/交互**；建议6–12节点、层数≤4、留足宽高。

## 5. 设计与可读性

1. **选型**：比较→column/bar；趋势→line/area；构成→pie/doughnut（少量）或 treemap/sunburst；相关→scatter/bubble；多维画像→radar；OHLC→candlestick；桥接→waterfall；同轴多 mark→combo。API 无 3D/堆叠/漏斗/地图/双Y轴。
2. **标题/标签**：`spec.title` 只是图内标题，结论放外部 `text`；单系列可 `showLegend:false`，图例仅 top/bottom/right。`showDataLabels` 按需：密集折线/散点/雷达/面积易遮挡；scatter/bubble 标签只显示 Y，candlestick 显示 Close，waterfall 显示带符号增量，schematic 忽略该开关（heatmap 非负且格子足够大才写数字，treemap 大块才写名称/数值，sunburst 宽扇区才写名称，sankey 只写节点名）。精确值放正文/旁注/附表，不只靠面积或色阶。
3. **配色**：只传角色；默认分类色按系列/类别下标循环，要强调某系列用 `color:"accent.base"`（饼/环显式 color 变整图单色，慎用）；`status.*.fg` 是前景角色，大面积填充优先 `data.*`/`accent.soft` 等。不要只靠红绿区分，用标签/位置冗余编码；换肤改 `colorScheme`，改图内字体/字号/样式色改 `Theme.data.chart`，无图表级字号字段。
4. **轴/尺度**：column/bar/area 量级比较通常 `yAxis.min:0`；折线可非零 min 但须标注，不可截断轴夸大差异。percent 输入小数（0.26=26%）；waterfall values 是增量非累计；combo 共享主轴，量纲差大就拆图或归一化；radar 固定同量纲 min/max；scatter/bubble 只有 Y 轴可配标题/格式。自动刻度/零点由 PowerPoint 与 SVG 各自计算，预览非像素级。
5. **数量/字号**：建议 column/bar 5–8类；line ≤12点、≤4系列；pie ≤5项（doughnut 2–4，中心留白勿塞字）；radar 4–7维、≤3系列；scatter/bubble 少而精，气泡面积差要明显；candlestick 通常单系列；waterfall ≤6–8步；heatmap ≤约8×8；treemap ≤约8项；sunburst 每层≤约4–5项；sankey 6–12节点、≤4层。内置标题20/标签13/轴12/图例13 px，box 缩小不自动放大字号；长标签会换行/挤压或被 schematic 自动隐藏。字号/间距/标签重叠、近似范围和示意图标签隐藏均须在目标 PowerPoint 实机验收。

## 6. 诊断、验证与 Studio

- `CHART_UNSUPPORTED_TYPE`：type 非字符串/不在16类（含错拼、line3D/funnel/map/stock3D）→改合法 type。
- `CHART_INVALID_DATA`：数据结构/字段类型错、通道长度≠类别数、非有限数、负值入 treemap/sunburst/bubble、pie/doughnut/waterfall/treemap 非单系列、candlestick 包络/混用模式、combo 非法 mark 或 secondary、radarStyle/legendPosition/title/show*/yAxis/flows 违规→按 details.field/index/property 与本文修。
- `THEME_UNKNOWN_SCHEME/ROLE/FONT`：scheme 不存在；系列/样式/所需数据色缺失或传 hex；chart.fontStack 映射不到 face→改用有效角色或修 Theme/字体（内置主题正常，自定义须过 validateTheme）。
- `CAPABILITY_UNSUPPORTED`：原生图 opacity≠1（编译即报并丢弃节点）→设1/省略；仅 schematic 可透明。图表自身不含公式；普通原生图与 schematic（以 chart id 整体）可动画，含公式的其它节点/组不可（`MOTION_TARGET_UNSUPPORTED`），schematic 自动子形状不可直接指定。
- 底层解析/写出器在绕过 compiler 时才抛 `Error/RangeError`（非法已解析 spec、非正 chartId/shapeId、缺派生步骤等）；正常作者只看诊断。
- **验证**：`faslide build deck.ts -o deck.pptx` 校验并生成 PPTX；任何 error 都列出诊断、阻止写出。Scene 审计（开发排障）：原生图为 `kind:"chart"` 且 `chart.type` 对应，waterfall 带派生 `waterfall` 步骤，combo 系列带 `markType/axis`；schematic 为 `kind:"group"`、tags `chart:schematic`+`chart:<type>`、children 全 Shape，无 `kind:"chart"`。PPTX ZIP：原生图有 `ppt/charts/chartN.xml`+rels+内嵌 `ppt/embeddings/*.xlsx`；schematic 无这些部件，只是组合/形状。
- **最终验收**：在真实 PowerPoint 打开核对图例、标签、轴范围/格式、字体、负值、气泡/股价/饼环及 schematic 自动隐藏标签；Studio SVG 与 PowerPoint/LibreOffice 渲染有差异，不能只看预览。精确数据勿只靠面积/色阶/易隐藏标签，放正文/旁注/附表。
- **Studio 边界**：图表编辑对话框只支持10类原生图 `column,bar,line,area,pie,doughnut,scatter,bubble,radar,candlestick`；不提供 `waterfall,combo,heatmap,treemap,sunburst,sankey` 的创建/切换，改由 SDK 源码或直接编辑托管 `deck.doc.json` 的 `spec`。源码项目在 Studio 只读；托管文档可编辑保存规范化 JSON，但 schematic 必须保持 `kind:"chart"`+完整 `spec`，不要改成 `group` 或保存解析后 Scene；自动子形状 id 重建会变，勿依赖。事实源是源码/托管文档 spec，不是 Scene/PPTX/嵌入工作簿（导出成品，重编译覆盖）。
