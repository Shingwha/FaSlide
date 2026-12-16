# FaSlide SDK API 参考

> 作者态 API。签名、字段与限制以当前 `packages/sdk/src/index.ts`、`packages/core/src/types.ts`、`packages/compiler/src/{index,motion}.ts` 为准；图表数据与逐类示例见 [charts.md](charts.md)。

## 1. 入口、包职责与单位

- `@faslide/sdk` 根入口导出全部 helpers/常量/类型，并重导主题、`pt`、图标。`@faslide/sdk/icons` 是按需子入口，只导出 `libraryIcon`、`LIBRARY_ICON_NAMES`、`type LibraryIconName`（`IconOptions` 只在根入口）；两入口是同一组394个 Lucide 图标。`@faslide/core` 提供全部类型/主题颜色/pt；`@faslide/compiler` 做编译校验与布局；其余 `fonts/pptx/scene-web/studio-server` 只管字体、PPTX写出、预览、Studio，作者只面向 SDK。
- **单位**：逻辑 px（96DPI）。`1px=0.75pt=9525EMU`；`pt(x)=x*96/72`；PPTX 字号 `round(px*75)` 百分之一磅。动画用 ms、角度用度、stop `position`/`crop` 为0–1、动画路径为页宽高比例。
- **画布**：`PageSizeInput="16:9"|"4:3"|{width:number;height:number}`；省略/`16:9`→1280×720，`4:3`→1024×768，自定义原样保留。原点左上，x右y下，不自动缩放或重排。
- **框**：`BoxInput=[x,y,width,height]|Rect`（`{x,y,width,height}`）；x/y可负，合法 frame 须四项有限且宽高 `>0`，否则顶层 `DOC_MISSING_FRAME`。无 rotation/zIndex/transform；叠放由节点顺序与层决定。
- **节点公共字段**：`id?,name?,tags?,layer?:"chrome"|"content",locked?,opacity?,frame?`；layer 默认 content，Scene 中所有 chrome 排在非 chrome 前（同层保序）。opacity 建议0–1（原生表/图/公式另有限制）。`normalizeNodes` 为缺 id 节点补 `${prefix}:n${index}` 并递归 children，同页重复 id 立即抛错；建议显式稳定唯一 id。

## 2. 颜色、Paint、Stroke、Shadow、Background

### 2.1 只认角色，不写 hex

`ColorRole=string` 是当前 `ColorScheme` 的点分路径；节点、helper、图表全传角色。`HexColor`（`#RRGGBB`/`#RRGGBBAA`）只可在 `Theme` 定义内。TS 的 ColorRole 是 string 拦不住 hex；hex/未知角色在 `solid/gradient` 立即抛错，别处编译期多报 `THEME_UNKNOWN_ROLE`（未知阴影 token 报 `THEME_UNKNOWN_SHADOW`）。

- 内置：`atelierTheme` 默认 `paper`，方案 `paper,midnight`；`signalTheme` 默认 `daylight`，方案 `daylight,navy`。优先级 `slide.colorScheme ?? section.colorScheme ?? deck.defaults.colorScheme ?? theme.defaultScheme`；切 scheme 即整页换肤。
- 角色：`surface.canvas|raised|subtle|inverse`；`ink.primary|secondary|muted|inverse`；`accent.base|onBase|soft`；`border.subtle|strong`；`status.{positive,caution,critical,info}.{fg,bg}`；数组展平为 `data.categorical.0…`（内置6色）、`data.sequential.0…`（内置5色，低→高）、`data.diverging.negative.0…`/`neutral`/`positive.0…`。可加自定义点分角色。
- `validateTheme`：每方案须有 21 个核心色（surface/ink/accent/border/status 如上）且为合法 sRGB；`data.categorical≥6`、`data.sequential≥3` 色；必需文字角色 `body,display,h1,h2,h3,caption,eyebrow,metric,tableBody,tableHeader`（内置另有 `lead,small`，**没有 `title`**）。核心 fg/bg 对比 <4.5→error `THEME_CONTRAST_LOW`。字体脸仅静态 `ttf/otf`，`fontFaces[id].id` 等于键并有 `family/source`，各 fontStack/type/mark 引用须存在。
- `tone` 常量：`text:"ink.primary", secondary:"ink.secondary", muted:"ink.muted", accent:"accent.base", canvas:"surface.canvas", raised:"surface.raised", subtle:"surface.subtle", inverse:"surface.inverse", inverseInk:"ink.inverse", border:"border.subtle", borderStrong:"border.strong"`。

### 2.2 Fill / Paint

```ts
type FillInput=ColorRole|PaintDef|null;
type PaintDef={kind:"solid";color:ColorRole;opacity?:number}|{kind:"linearGradient";angle:number;stops:GradientStopDef[]};
interface GradientStopDef{position:number;color:ColorRole;opacity?:number}
function solid(color:ColorRole,opacity?:number):PaintDef;
function gradient(angle:number,stops:GradientStopDef[]):PaintDef;
```

- `solid`：`color` 须非空字符串且 `trim()` 后不以 `#` 开头，否则立即抛错；不查角色是否存在/opacity 范围。
- `gradient`：`angle` 必须有限；`stops` 至少 2 项；每个 stop `color` 同上，`position` 有限且在 `[0,1]`；违规立即抛错。返回复制后的 stops；角度从 +x 顺时针（0°左→右，90°上→下）。手写 PaintDef 不足 2 stops 在 PPTX 写出抛 `PptxUnsupportedError`。
- `fill`：`undefined` 不写；`null` 显式无填充；字符串角色归一为 `{kind:"solid",color}`；PaintDef 原样。渐变可用于 Shape `fill`、表格 `headerFill/bodyFill/stripeFill`、`cell.fill`、背景渐变；`line()` 强制 `fill:null`。

### 2.3 Stroke / Shadow

```ts
type ArrowType="none"|"triangle"|"stealth"|"diamond"|"oval";
interface StrokeDef{color:ColorRole;width:number;dash?:"solid"|"dash"|"dot";opacity?:number;startArrow?:ArrowType;endArrow?:ArrowType}
function stroke(color:ColorRole,width=1,options:{dash?:"solid"|"dash"|"dot";opacity?:number;startArrow?:ArrowType;endArrow?:ArrowType}={}):StrokeDef;
interface ShadowDef{color:ColorRole;blur:number;offsetX:number;offsetY:number;opacity?:number}
function shadow(color:ColorRole,options:{blur:number;offsetX?:number;offsetY?:number;opacity?:number}):ShadowDef;
type StrokeInput=StrokeDef|null;
```

- `stroke`：`dash` 默认 solid，opacity/箭头给出才写；width 为 px，颜色不提前校验，**不接受字符串角色简写**。`startArrow/endArrow` **仅对 `geometry.kind==="line"` 生效**，其它 Shape/Image `border` 的箭头被丢弃；`"none"` 也不画；PPTX 箭头尺寸固定。
- `shadow`：`blur` 必填，`offsetX/offsetY` 默认 0，负偏移合法。Shape/Image 的 `shadow` 可传 `ShadowDef|string|null`；字符串是 `theme.shadows` 的 **token 名**（非颜色角色）：内置 `"soft"`=`{color:"ink.primary",blur:24,offsetX:0,offsetY:8,opacity:0.08}`、`"lifted"`=`{...,blur:36,offsetY:14,opacity:0.12}`，未知 token 报 `THEME_UNKNOWN_SHADOW`。`LineOptions.shadow` 仅 `ShadowDef|null`；`null`/省略无阴影。

### 2.4 Background

```ts
type BackgroundInput=ColorRole|BackgroundLayerDef|BackgroundDef;
type BackgroundLayerDef={kind:"solid";color:ColorRole;opacity?:number}|{kind:"linearGradient";angle:number;stops:GradientStopDef[]}
 |{kind:"image";asset:string;fit:"cover"|"contain";crop?:Crop;opacity?:number};
interface BackgroundDef{layers:BackgroundLayerDef[]}
function background(input:BackgroundInput):BackgroundDef;
```

`background(role)`→单层 solid；单 layer→`{layers:[layer]}`；`{layers}`→逐层浅拷贝。`defineDeck(defaults)`/`section`/`slide` 的 `background` 自动归一，故可写角色、layer、`gradient(...)` 或 `background({layers})`。优先级 `slide.background ?? section.background ?? deck.defaults.background`；全缺/空回退 `surface.canvas`；`layers[0]` 最底。图片背景只有 `asset/fit/crop?/opacity?`（无 alt/mask/border/shadow），资源规则同 `image()`；背景无节点 id、不可动画。

## 3. 文本：runs、marks、段落、TextBody、`text()`

```ts
interface TextRunDef{kind?:"text";text:string;marks?:string[]}
interface FormulaRunDef{kind:"formula";latex:string;text:"";marks?:string[]}
type RunDef=TextRunDef|FormulaRunDef;
function run(text:string,marks?:string[]):RunDef;
function formulaRun(latex:string,marks?:string[]):FormulaRunDef; const inlineFormula:typeof formulaRun; // 同一函数
function strong(text:string):RunDef; function em(text:string):RunDef; function accent(text:string):RunDef;
function muted(text:string):RunDef; function code(text:string):RunDef; // 分别加 mark strong/em/accent/muted/code
interface ParagraphDef{runs:RunDef[];role?:string;align?:"start"|"center"|"end";list?:{kind:"bullet"|"number";level?:number};spaceBefore?:number;spaceAfter?:number}
type InlinePart=string|RunDef|RunDef[]|false|null|undefined; type ParagraphOptions=Omit<ParagraphDef,"runs">;
function p(...parts:Array<InlinePart|ParagraphOptions>):ParagraphDef; const paragraph:typeof p;
interface TextBodyOptions{role?:string;align?:"start"|"center"|"end";verticalAlign?:"top"|"middle"|"bottom";inset?:number|Partial<Insets>;fit?:"fixed"|"growShape"}
interface TextBodyDef{paragraphs:ParagraphDef[];role?:string;align?:"start"|"center"|"end";verticalAlign?:"top"|"middle"|"bottom";inset?:Partial<Insets>;fit?:"fixed"|"growShape"}
function textBody(content:string|ParagraphDef|Array<string|ParagraphDef>,options?:TextBodyOptions):TextBodyDef;
interface TextOptions extends TextBodyOptions{id?:string;box?:BoxInput;marks?:string[];opacity?:number;name?:string;tags?:string[];layer?:"chrome"|"content";locked?:boolean}
function text(content:string|ParagraphDef|Array<string|ParagraphDef>,options?:TextOptions):ShapeNodeDef;
```

- **run/marks**：marks 是 `theme.marks` 键。内置 `strong,em,accent,muted,code,underline`：默认主题 `strong/code`=强字体+主文字色（**code 非等宽**），`em` 斜体，`accent/muted` 改色，`underline` 无 helper（`run("x",["underline"])`/`marks:["underline"]`）。多 mark 按序覆盖字体/颜色/斜体/下划线；字号只取 role `size`，run 无 fontSize/family/color 字段；未知 mark→`THEME_UNKNOWN_MARK`。
- **p/paragraph**：拼接字符串/RunDef/RunDef[]，跳过 `null/undefined/false`；**末项**为非数组对象且不是 run（无 `text` 且非 `kind:"formula"`）时弹出为 `ParagraphOptions`。空内容补 `{text:""}`。p 内字符串的 `
` 不拆段；多段用多个 p 或让 `text/textBody` 接收字符串/数组（它们按 `
` 拆段）。
- **段落/列表**：段 `role` 覆盖 body role，段 `align` 覆盖 body align；`spaceBefore/spaceAfter` px，负值按0。`list.kind:"bullet"` 插入 `"• "`；`"number"` 永远插入 `"1. "`、不自动递增，`level` 不改编号/缩进；要 2./3. 或缩进须写进文本。
- **textBody**：字符串按 `
` 拆段，ParagraphDef 原样收集，空输入补空段。`inset` 数字=四边同值；对象可 partial（缺边布局时回退；最稳传数字或写全）。`fit` 默认 `"fixed"`：所需高超出 frame >0.5px→error `LAYOUT_OVERFLOW`；`"growShape"` 自动增高 Shape（不加宽）。行高=`role.size×lineHeight`；自动换行、不缩字号。
- **text**：返回 `{kind:"shape",id?,frame?,name?,tags?,layer?,locked?,opacity?,geometry:{kind:"rect"},text:TextBodyDef}`，无 fill/stroke。`box` 省略时顶层报 `DOC_MISSING_FRAME`；布局内可估高/分宽，仍建议显式 box。`marks` 合并去重到所有 run（含公式 run）。`TextOptions` **无 fontSize/color/family**；字体、字号、颜色只由 `role`+`marks`+当前 scheme Theme 决定，未知 role→`THEME_UNKNOWN_TYPE`；自定义须改 `Theme.type`/`Theme.marks`。内置 role 见 §2.1。

## 4. 形状、路径、直线与预置形状

```ts
interface ShapeOptions{id?:string;box?:BoxInput;geometry:GeometryDef;fill?:FillInput;stroke?:StrokeInput;shadow?:ShadowDef|string|null;text?:TextBodyDef|string;textOptions?:TextBodyOptions;opacity?:number;name?:string;tags?:string[];layer?:"chrome"|"content";locked?:boolean}
function shape(options:ShapeOptions):ShapeNodeDef;
function rect(options:Omit<ShapeOptions,"geometry">):ShapeNodeDef;
function roundRect(options:Omit<ShapeOptions,"geometry">&{radius:number}):ShapeNodeDef;
function ellipse(options:Omit<ShapeOptions,"geometry">):ShapeNodeDef;
function path(viewBox:{width:number;height:number},commands:PathCommand[],options?:Omit<ShapeOptions,"geometry">&{fillRule?:"nonzero"|"evenodd"}):ShapeNodeDef;
type PointInput=[number,number]|{x:number;y:number};
type PathCommand={type:"M"|"L";x:number;y:number}|{type:"Q";cx:number;cy:number;x:number;y:number}|{type:"C";c1x:number;c1y:number;c2x:number;c2y:number;x:number;y:number}|{type:"Z"};
type GeometryDef={kind:"rect"}|{kind:"roundRect";radius:number}|{kind:"ellipse"}|{kind:"path";viewBox:{width:number;height:number};commands:PathCommand[];fillRule?:"nonzero"|"evenodd"}|{kind:"line";flipH?:boolean;flipV?:boolean};
```

- `ShapeNodeDef`=`kind:"shape"`+`id?,frame?,geometry,fill?:PaintDef|null,stroke?:StrokeDef|null,shadow?:ShadowDef|string|null,text?,name?,tags?,locked?,layer?,opacity?`。`shape()` 只写显式字段；字符串 fill→solid；`text` 字符串→`textBody(text,textOptions)`，TextBodyDef 原样用（忽略 textOptions）；文字只内嵌于该 Shape。`fill:null`/`stroke:null` 显式无填充/无描边；rect/ellipse/roundRect/path 无默认涂装。
- `roundRect.radius`=px，渲染/写出 clamp 到 `[0,min(w,h)/2]`。`path` 按 viewBox 映射进 frame，宽高须正、坐标有限，支持 M/L/Q/C/Z，默认无 fill/stroke、`fillRule:"nonzero"`。Scene/SVG 支持 evenodd，**PPTX `a:custGeom` 暂不编码 evenodd**：挖孔/蒙版实机核对或用反向内轮廓。
- 编译器只报告影响正确性的 error；重叠、对比度、密度等视觉质量由预览图与真实 PowerPoint 验收。

### 4.1 `presetShape`（81 个内置原生矢量，无 adjustments）

```ts
function presetShape(name:PresetShapeName,options?:Omit<ShapeOptions,"geometry">):ShapeNodeDef;
const PRESET_SHAPE_NAMES:PresetShapeName[]; // 运行时81项
const PRESET_SHAPE_GROUPS:Array<{id:"basic"|"flow"|"arrows"|"callouts"|"stars"|"decorative";names:PresetShapeName[]}>; // 6组互斥，并集81
```

- `PresetShapeName` 联合：**basic**(17) `triangle, diamond, pentagon, hexagon, octagon, plus, trapezoid, parallelogram, rightTriangle, teardrop, donut, foldedCorner, plaque, homePlate, cube, moon, sun`；**flow**(20) `flowProcess, flowAlternateProcess, flowDecision, flowTerminator, flowData, flowDocument, document, flowPredefinedProcess, flowManualOperation, flowPreparation, flowConnector, flowOffpageConnector, flowMagneticDisk, flowMerge, flowExtract, flowDisplay, flowDelay, flowCollate, flowManualInput, flowPunchedCard`；**arrows**(19) `arrowRight, arrowLeft, arrowUp, arrowDown, doubleArrow, chevronRight, chevronLeft, chevronUp, chevronDown, notchedRightArrow, upDownArrow, quadArrow, bentArrow, bentUpArrow, curvedRightArrow, curvedLeftArrow, curvedUpArrow, curvedDownArrow, uturnArrow`；**callouts**(6) `speechBubble, rectCallout, roundRectCallout, ellipseCallout, cloudCallout, thoughtBubble`；**stars**(11) `star, burst, star4, star6, star7, star8, star10, star12, star16, star24, star32`；**decorative**(8) `cloud, wave, doubleWave, ribbon, heart, shield, lightning, sparkle`。

- 等价 `path({width:100,height:100}, 内置路径, {...})`：原生自定义几何，非图片/非 Office `prstGeom`；仅上列81名（未知 TS 报错、运行时 TypeError），**无 adjustments/旋转**，非任意 DrawingML 预设库。
- 默认 `id:"shape-"+name`、`name:"preset:"+name`、`box:[0,0,80,80]`、`fill:"accent.soft"`、`stroke:stroke("border.subtle",1)`；仅 undefined 套默认，**显式 `fill:null`/`stroke:null` 保留无填充/无描边**。可覆盖 `ShapeOptions`（shadow/text/textOptions/opacity/tags/layer/locked…）。同款多个不传 id→重复 `shape-<name>`，逐个给唯一 id。`arrowRight` 是实心图形，线端箭头用 `line({endArrow})`；`sun` 等多子路径应实机核对。

### 4.2 `line` / `connector`：原生直线

```ts
interface LineOptions extends Omit<ShapeOptions,"geometry"|"box"|"fill"|"text"|"textOptions"|"stroke"|"shadow">{from:PointInput;to:PointInput;stroke?:StrokeInput;startArrow?:ArrowType;endArrow?:ArrowType;shadow?:ShadowDef|null}
function line(options:LineOptions):ShapeNodeDef; const connector:typeof line; // 同一函数
```

仅直线（无折线/曲线/elbow/绑定）。返回 `kind:"shape"`、`geometry:{kind:"line",flipH?:dx<0,flipV?:dy<0}`、`fill:null`，透传 `id/name/tags/layer/locked/opacity`，不接受 `box/fill/text`。`from/to` 坐标须有限否则立即抛错；frame 为两点包围盒，宽高至少1px。默认 stroke `{color:"ink.primary",width:1,dash:"solid"}`；顶层 `startArrow/endArrow` 覆盖 stroke 对应值（`"none"`可清除）；`shadow` 仅 `ShadowDef|null`。顶层/布局内用绝对 px；作为 group 子节点用组局部坐标。

## 5. 图片 `image()`

```ts
type ImageShapeInput="rect"|"roundRect"|"ellipse"|"circle"|PresetShapeName|ImageMaskDef;
type ImageMaskDef={kind:"rect"}|{kind:"roundRect";radius:number}|{kind:"ellipse"}|{kind:"path";viewBox:{width:number;height:number};commands:PathCommand[];fillRule?:"nonzero"|"evenodd"};
interface ImageOptions{id?:string;box?:BoxInput;fit?:"cover"|"contain";crop?:{left?:number;top?:number;right?:number;bottom?:number};alt?:string;radius?:number;shape?:ImageShapeInput;mask?:ImageMaskDef;border?:StrokeInput;shadow?:ShadowDef|string|null;opacity?:number;name?:string;tags?:string[];layer?:"chrome"|"content";locked?:boolean}
function image(asset:string,options?:ImageOptions):ImageNodeDef;
```

- `asset` 是项目相对资源 id；仅 PNG/JPEG/GIF，须已加载且有宽高，不读 SVG/WebP/AVIF（缺失→`ASSET_MISSING`，不支持→`ASSET_UNSUPPORTED`）。返回 `{kind:"image",asset,fit,crop?,alt?,mask?,border?,shadow?,opacity?,…}`。
- `fit` 默认 `"cover"`：未显式 crop 且有资源尺寸时自动计算居中 cover 裁剪；`crop` 是源图四边裁掉的比例（缺省0）。`"contain"` 编译时把实际 frame 改为 box 内居中的最大等比矩形，未给 crop 时写全0；显式 crop 作用于该居中 frame。`alt` 非空才写入可访问性描述。
- 蒙版优先级 `mask`（拷贝）> `shape` 对象（拷贝）> `shape` 字符串 > `radius`。`"rect"`→rect；`"ellipse"`/`"circle"`→ellipse（非方形仍是椭圆、不锁宽高比、忽略 radius）；`"roundRect"`→`{kind:"roundRect",radius:max(0,radius??24)}`；`shape` 为任一预置名→100×100 该路径的 path 蒙版（未知字符串立即抛错）；只给 `radius`→`{kind:"roundRect",radius:max(0,radius)}`。它只裁剪外轮廓，不把图内缩进形状；`mask.path.fillRule` 同样有 PPTX evenodd 限制。
- `border` 仅作用于图片外轮廓（`StrokeDef|null`，箭头字段被忽略）；`shadow` 为 `ShadowDef`/主题 token/`null`；`opacity` 节点级；`alt/mask/border/shadow` 只能在图片节点配置。

## 6. 表格 `table()` / `cell()` / `tableBorder()`

```ts
type TableLineDash="solid"|"dash"|"dot";
interface TableBorderDef{color?:ColorRole;width?:number;dash?:TableLineDash}
interface TableCellBordersDef{top?:TableBorderDef|null;right?:TableBorderDef|null;bottom?:TableBorderDef|null;left?:TableBorderDef|null}
interface TableColumnDef{width?:number;align?:"start"|"center"|"end"}
interface TableCellDef{text?:TextBodyDef;colSpan?:number;rowSpan?:number;fill?:PaintDef|null;align?:"start"|"center"|"end";borders?:TableCellBordersDef|null;padding?:number|Partial<Insets>}
interface TableOptions{id?:string;box?:BoxInput;columns?:Array<TableColumnDef|number>;headerRows?:number;rowHeights?:number[];border?:TableBorderDef|null;padding?:number|Partial<Insets>;headerFill?:FillInput;bodyFill?:FillInput;stripeFill?:FillInput;stripeRows?:boolean;opacity?:number;name?:string;tags?:string[];layer?:"chrome"|"content";locked?:boolean}
function table(columns:Array<TableColumnDef|number>,rows:TableCellDef[][],options?:Omit<TableOptions,"columns">):TableNodeDef;
function tableBorder(color:ColorRole,width=1,dash:TableLineDash="solid"):TableBorderDef;
function cell(content:string|ParagraphDef|Array<string|ParagraphDef>,options?:{role?:string;align?:"start"|"center"|"end";colSpan?:number;rowSpan?:number;fill?:FillInput;borders?:TableCellBordersDef|null;padding?:number|Partial<Insets>;verticalAlign?:"top"|"middle"|"bottom"}):TableCellDef;
```

- **列宽/结构**：`columns` 只在第一参数（`TableOptions.columns?` 存在但第三参数 Omit）；数字是 `{width:n}` 简写，对象 `{width?,align?}`，`width` 省略=自动。columns/rows 必须非空否则 `TABLE_INVALID_STRUCTURE`。显式宽之和 E，自动列数 A>0 时每列 `(frame.width-E)/A`；A>0 且该值<1→同错误。**全部列显式且总和超 frame.width 不报错**，须自行保证 `Σwidth≤frame.width`。传入 frame.height 被忽略，最终 frame.height=内容总高。
- **表头/行高**：`headerRows` 默认1，clamp `[0,rowCount]`（0=无表头）。`rowHeights` 是**最小行高**：初值8，各项只接受正有限数且 cap 2000，短数组其余自动；每行≥`max(8, padding.top+padding.bottom+8)`，单行 cell 按内容撑高，跨行 cell 不足量加到其跨的最后一行。`cell()` 总生成 `text:TextBodyDef`（空内容也补空段），`role/align/verticalAlign` 写入 text，`align` 也写 cell 顶层；cell 文本始终 `fit:"fixed"`，行高可随内容撑开；水平超宽由预览核对。表格只能含 TextBody/行内公式，不可嵌图片/子表/图表/块级公式。
- **合并**：`colSpan/rowSpan=max(1,trunc(value??1))`。逐行从左扫描，自动跳过上方 rowSpan 占据的位置；每个 authored cell 占 `colSpan` 列，越界或与已有合并重叠→`TABLE_INVALID_STRUCTURE`，缺失位置自动补空 placement。**被覆盖位置不要再写占位 cell**；只在 origin cell 写一次 `colSpan/rowSpan/fill/borders/padding`。跨行/列尺寸=所跨列宽/行高之和。
- **对齐/角色**：优先级 `cell.align`（含 `text.align`）→列 `align`→表头默认 `start`、表体 `looksNumeric` 自动 `end`（数值/货币/百分比/带单位数）否则 `start`。默认 role 取主题 `headerRole/bodyRole`（`tableHeader/tableBody`），cell/段 role 可覆盖；垂直默认 middle。
- **内边距**：最终合并顺序主题 `paddingY/paddingX`（内置14/10）→`table.padding`→`cell.text.inset`（仅手工构造/改返回对象）→`cell.padding`；数字=四边，partial 按键覆盖后 `normalizeInsets`，**不相加**。`cell()` 不暴露 text.inset/marks/fit。
- **边框**：整表默认 `table.border`；省略用主题 `borderColor/borderWidth`（内置 `border.subtle` 1px solid）；`tableBorder(role,width,dash)` 返回完整 `{color,width,dash}`；`table.border:null` 关闭整表默认。`borders:null`=四边全无；borders 对象未给的边继承整表默认，`边:null` 去掉该边，边对象可只给部分字段（color/width 回退整表默认，dash 默认 solid）；解析后 width≤0/非有限→null。**`border:null` 后显式 `cell.borders` 对象仍绘制**（颜色/宽回退主题/整表默认）。相邻 cell 共边各自写出，需一致请两边同值。
- **填充/斑马纹**（按优先级）：① `cell.fill` 定义则用（`null`→透明）；② 表头行（`row<headerRows`）：`headerFill` 定义则用（`null`→透明），否则主题 `headerBackground`；③ 表体 `bodyIndex=row-headerRows` 为奇数且 `stripeRows??true`：先 `stripeFill`（`null`→透明），否则主题 `stripeBackground`（内置存在），命中即用；④ 否则 `bodyFill`（`null`→透明）或主题 `cellBackground`。故只设 `bodyFill` **不能**消除内置斑纹；要统一表体设 `stripeRows:false` 或同时设 `stripeFill`。合并按 origin 起行判定；表头/表体/斑纹可为角色、PaintDef、null，`table()` 将字符串归一 solid。
- **透明度/公式**：`TableOptions.opacity` 存在，但 PPTX writer 对 `<0.9995` 的表格元素透明度抛 `PptxUnsupportedError`（compiler 不拦）；请省略或设1，用填充 opacity/角色层次。单元格支持 `formulaRun/inlineFormula/\(...\)` 并原生写出；**含任一公式的表格不可作动画目标**（`MOTION_TARGET_UNSUPPORTED`），普通表格可动画。`TableNodeDef` 有 `kind:"table",columns,rows,headerRows?,rowHeights?,border?,padding?,headerFill?,bodyFill?,stripeFill?,stripeRows?,opacity?,frame?…`。

## 7. 布局容器与原生组合

```ts
interface StackOptions{id?:string;box:BoxInput;gap?:number;padding?:number|Partial<Insets>;align?:"start"|"center"|"end"|"stretch";name?:string;tags?:string[]}
interface RowOptions extends StackOptions{}
interface GridOptions extends StackOptions{columns:number;columnGap?:number;rowGap?:number}
function stack(options:StackOptions,children:DocNode[]):StackNodeDef; function row(options:RowOptions,children:DocNode[]):RowNodeDef; function grid(options:GridOptions,children:DocNode[]):GridNodeDef;
interface GroupOptions{name?:string;tags?:string[];layer?:"chrome"|"content";locked?:boolean;opacity?:number}
type GroupChildNode=ShapeNodeDef|ImageNodeDef|TableNodeDef|ChartNodeDef|FormulaNodeDef|GroupNodeDef;
function group(id:string,boxInput:BoxInput,children:GroupChildNode[],options?:GroupOptions):GroupNodeDef;
```

### 7.1 `stack` / `row` / `grid`：透明弹性排版

- `box` 必填；**StackOptions 没有 `opacity`**（也不接收/传播 opacity/name/tags/locked）；`padding` 用 normalizeInsets，gap/columnGap/rowGap 负值按0。布局是编译期结构，不产生 Scene 节点/PPTX 对象；可视子节点（含嵌套容器的后代）递归展平到顶层绝对坐标。**容器 id 不属于 Scene 节点，不能作动画目标**；展开后的可视节点可用自身 id 动画。
- 子项若为容器须给显式尺寸：Stack 子容器需正宽高；Row 子容器需正高（宽可缺省获分额）；Grid 子容器需正高（宽总被列宽覆盖）；否则 `DOC_MISSING_FRAME`。`intrinsicHeight` 可为 Shape 文字、Image（按资源宽高比）、Table 估高；无高的 Chart/Formula/Group（及子容器）报错。最终内容超出容器 frame >0.5px→error `LAYOUT_OVERFLOW`。默认 `align:"stretch"` **不会拉伸显式给了宽/高的子项**。
- **Stack 纵排**：视觉子项宽=`frame.width??inner.width`，高=`frame.height??intrinsicHeight(child,width)`（growShape 可增）；依次 `y=cursor`，cursor+=高+gap。`align` 管水平：center/end 仅当子宽<inner.width 时居中/靠右；start/stretch 从 inner.x 起、不拉宽。嵌套容器占自身宽高并按 align 放 x。
- **Row 横排**：`E=Σ显式宽`，`A=无显式宽子项数`，`share=(inner.width-gap*(n-1)-E)/A`；A>0 且 share<1→error `LAYOUT_OVERFLOW`（仍按至少1px继续）。视觉子项宽=`frame.width??share`，显式宽不伸缩；x 累加宽+gap。`align` 管垂直：stretch 时无显式高的视觉子项高=`inner.height`（growShape 可增），有显式高则用它，嵌套容器高=`max(显式高,inner.height)`；center/end/start 时嵌套容器保持自身显式高，视觉子项有显式高用它（growShape 可增），无高则 intrinsicHeight。
- **Grid 等宽列**：`cols=max(1,trunc(columns))`；`colW=(inner.width-columnGap*(cols-1))/cols`；colW≤0→`LAYOUT_OVERFLOW`。每 cols 个子项一行；**子项宽一律覆盖为 colW（显式 frame.width 无效）**。行内先量子项高：嵌套容器用其显式高，视觉节点有显式高用它（growShape 可增），否则 intrinsicHeight(child,colW)；`rowH=max(1,…)`，**同排视觉节点统一赋 rowH（等高、顶部对齐）**；`rowTop+=rowH+rowGap`。尾行不足 cols 按实际；空 children 不产行。

### 7.2 `group(id, box, children, options?)`：原生可选中组合

- 返回 `{kind:"group",id,frame,children,name?,tags?,layer?,locked?,opacity?}`，Scene 中仍是独立 group 节点、PPTX 原生组合。`id` 必填；children 只允许 `GroupChildNode`（Shape/Image/Table/Chart/Formula/嵌套 Group），**不能放 stack/row/grid**（TS 排除；绕过时编译 `GROUP_UNSUPPORTED_CHILD` 并跳过）。反向可以：group 可作布局容器子项，布局给它绝对 frame，组内仍局部坐标。
- **局部坐标**：子节点 `frame.x/y` 相对 `group.frame` 左上角，宽高为自身 px，不参与排版、不随组自动缩放；嵌套组相对直接父组。子项须有有限 x/y 且宽高>0，否则 `DOC_MISSING_FRAME`（合法局部 x/y/width/height）。组内 `line()` 的 from/to 用局部 px。`normalizeNodes` 递归为缺 id 子项补 `${groupId}:n${index}` 并整页查重。
- **动画**：普通 group 可整体作目标（含普通嵌套）；**组内部子节点不是最终顶层节点，不能单独动画**（`MOTION_TARGET_MISSING`），请动画整组或移出组。递归检查：任一后代含公式节点/含行内公式 Shape/Table→整组 `MOTION_TARGET_UNSUPPORTED`。
- **透明限制**：`Group/祖先.opacity` 相乘向后代继承。Shape/Image/Group/schematic 可透明；组内含**原生 Table、原生 Chart 或 Formula** 且继承透明度<0.9995 时 compiler 不拦，PPTX writer 抛 `PptxUnsupportedError`。这些组及外层保持省略或 `opacity:1`。

## 8. 公式：块级、行内、换算与限制

```ts
interface FormulaOptions{id?:string;box?:BoxInput;fontSize?:number;color?:ColorRole;align?:"start"|"center"|"end";name?:string;tags?:string[]}
function formula(latex:string,options?:FormulaOptions):FormulaNodeDef;
// 行内：formulaRun(latex,marks?)、inlineFormula(同函数)、普通文本中的 \(...\)；见 §3
```

- **块级**：`formula(latex,options)` 返回 `kind:"formula"`（`latex,frame?,fontSize?,color?,align?,name?,tags?,id?`；NodeBase 的 locked/layer/opacity 不在 FormulaOptions）。`latex` 是纯 LaTeX，不含 `\(` `\)`/`$`；默认 `color:"ink.primary"`、`align:"center"`、`fontSize:32` px；有限 fontSize clamp 到 **8–200**，非有限回退32。顶层/布局中都必须给正宽高 box，不自动测量。PPTX 字号 `round(fontSize*75)` 百分之一磅（**不是×100**），字体固定 Cambria Math；编译用内置 KaTeX→MathML、PPTX 转原生 OMML（`mc:AlternateContent`，Fallback 为 LaTeX 文本）。空/非法/不支持的 LaTeX→error `FORMULA_INVALID`，块级节点被排除出 Scene。
- **行内**：`formulaRun(latex,marks?)` 返回 `{kind:"formula",latex,text:"",marks?}`；`inlineFormula` 同函数；普通 run 字符串中的 `\(...\)`（TS 写 `"\(...\)"` 或 `String.raw`）也被布局正则转为同一行内公式。任何 TextBody 可用：`text/textBody`、Shape.text、表格 `cell()`/合并格。`text` 固定空串不可写非空；`latex` 不含定界符；marks 继承 role/mark 颜色等，字号始终取段落 role 的 `size`，无独立字号参数。公式总独占一个 span（不与文字合并），是不可拆换行 token。
- **度量**：行内 MathML→结构化 em 估算，按 role 的 px 字号留余量并保留4位：`ascent=est.ascent*size*1.3`；`descent=est.descent*size*1.4`；`width=est.width*size*1.28+size*0.06`；`height=ascent+descent`。含高公式的行按最大 ascent/descent 对称扩高并下移基线。估算不是字体度量引擎，浏览器 MathML 与 PowerPoint OMML 的字宽/间距/高度可能不同；长公式、矩阵、大型运算符、窄容器须留额外宽高并实机验收；无公式换行/编号/展示环境。
- **错误/动画**：非法行内公式保留 `\(原始 latex\)` 作为普通文字 fallback，同时 push error `FORMULA_INVALID`（details.latex），仍阻断导出。**公式节点、含公式 span 的 Shape/Table、递归含公式的 Group 均不可作动画目标**（`MOTION_TARGET_UNSUPPORTED`）；SDK `motion()` 不提前查，编译期报。

## 9. 图表 `chart()`

```ts
interface ChartYAxisDef{title?:string;min?:number;max?:number;numberFormat?:"number"|"percent"|"integer"}
interface ChartFlowDef{from:string;to:string;value:number;color?:ColorRole}
interface ChartSeriesDef{name:string;values:number[];color?:ColorRole;type?:"column"|"line"|"area";chartType?:"column"|"line"|"area";axis?:"primary"|"secondary";xValues?:number[];sizeValues?:number[];openValues?:number[];highValues?:number[];lowValues?:number[]}
interface ChartSpecDef{type:"column"|"bar"|"line"|"area"|"pie"|"doughnut"|"scatter"|"bubble"|"radar"|"candlestick"|"waterfall"|"combo"|"heatmap"|"treemap"|"sunburst"|"sankey";categories:string[];series:ChartSeriesDef[];title?:string;showLegend?:boolean;legendPosition?:"top"|"bottom"|"right";showDataLabels?:boolean;yAxis?:ChartYAxisDef;radarStyle?:"standard"|"marker"|"filled";flows?:ChartFlowDef[]}
interface ChartOptions{id?:string;box?:BoxInput;title?:string;showLegend?:boolean;legendPosition?:"top"|"bottom"|"right";showDataLabels?:boolean;yAxis?:ChartYAxisDef;opacity?:number;name?:string;tags?:string[]}
function chart(spec:ChartSpecDef,options?:ChartOptions):ChartNodeDef;
```

- 返回 `{kind:"chart",spec:{...spec,...overrides},id?,frame?,opacity?,name?,tags?}`；与 spec 同名键（title/showLegend/legendPosition/showDataLabels/yAxis）浅合并覆盖；勿显式传 `title:undefined` 等抹掉 spec 字段。options 不接收 layer/locked。
- 16 类：原生 12 类 `column,bar,line,area,pie,doughnut,scatter,bubble,radar,candlestick,waterfall(原生近似),combo`；schematic 4 类 `heatmap,treemap,sunburst,sankey` 编译为 `kind:"group"` 的原生形状组（`representation:"schematic"`，无 ChartML/嵌入工作簿/图表部件，直接 `renderChartSvg` 抛错）。`yAxis` 只控制值轴，对 pie/doughnut/schematic 忽略且不校验；`radarStyle` 仅 radar 校验；`flows` 仅 sankey 必填，其它类型出现即报错。原生图 `opacity` 省略或1，非1编译 `CAPABILITY_UNSUPPORTED` 并丢弃；schematic 的 opacity 给外层 group。全部字段默认值、约束与16个最小示例见 **[charts.md](charts.md)**。普通原生图/schematic 图（用 chart id）/普通 group 均可整体动画。

## 10. 图标库 `libraryIcon`

```ts
const LIBRARY_ICON_NAMES:string[]; // 394项
type LibraryIconName=string;
interface IconOptions{box?:BoxInput;color?:ColorRole;strokeWidth?:number;opacity?:number;id?:string;name?:string}
function libraryIcon(name:LibraryIconName,options?:IconOptions):ShapeNodeDef;
```

根入口与 `@faslide/sdk/icons` 导出同一组 `libraryIcon/LIBRARY_ICON_NAMES/LibraryIconName`，仅 Lucide 394个 kebab-case 名；`LibraryIconName` 是 string，未知名字 SDK 立即抛 `Error("未知扩展图标：…")`，先查 `LIBRARY_ICON_NAMES.includes(name)`。旧 `icon()/ICON_NAMES` 与20个精选图标已删除。返回普通原生 `ShapeNodeDef`（`kind:"shape"`、自定义 path、`viewBox 24×24`、**`fill:null` 固定仅描边**，无图片/图标字体）。`color` 默认 `"ink.primary"`（角色）；`strokeWidth` 默认2px、实线；`box` 默认 `[0,0,28,28]`（建议方形）；`id` 默认 `icon-<name>`（同页多个同名须唯一 id）；`name` 默认 `lucide:<name>`；`opacity` 节点级。无 fill/渐变/双色/rotate/tags/layer/locked；实心/渐变用 `path()/shape()/presetShape()`。

## 11. 动画与页面切换

### 11.1 API 与 14 效果

```ts
type MotionTarget=string|{id?:string}; type MotionStart="onClick"|"withPrevious"|"afterPrevious";
type MotionEdge="top"|"right"|"bottom"|"left"; type MotionDirection="up"|"right"|"down"|"left";
interface MotionOptions{start?:MotionStart;duration?:number;delay?:number;from?:MotionEdge;to?:MotionEdge;direction?:MotionDirection;scale?:number;degrees?:number;path?:MotionPathDef}
function motion(target:MotionTarget,effect:MotionEffectName,options?:MotionOptions):MotionSpec;
const animate:typeof motion; // 同一函数
```

`motion/animate` 只构造可序列化 spec：取 target 字符串或其 `.id`、非空 effect，并把 options 中已定义的 `start/duration/delay/from/to/direction/scale/degrees/path` 原样写入。SDK 只提前校验 target 非空 id、effect 非空字符串，**不校验效果词汇/参数适用性/范围/目标存在或公式**；编译器 `resolveSlideMotion` 报诊断并跳过非法项。spec 放 slide 的 `animations`，不属于 section/deck。

| `effect` | 类别 | 默认duration(ms) | 专属参数：默认值/合法范围 |
|---|---|---|---|
| `appear` | entrance | 1(瞬时) | 无；仅切换可见，**不接受 duration** |
| `fadeIn` | entrance | 500 | 无 |
| `flyIn` | entrance | 500 | `from:MotionEdge`，默认 `"bottom"`（从该边飞入） |
| `wipe` | entrance | 500 | `direction:MotionDirection`，默认 `"down"`（擦除边界行进方向） |
| `zoom` | entrance | 500 | 无；从0放大进入 |
| `pulse` | emphasis | 500 | `scale` 默认1.08；峰值倍率，有限、按1e-5舍入后>1且≤4；结束回原尺寸；span=2×duration |
| `grow` | emphasis | 2000 | `scale` 默认1.5；目标倍率，按1e-5舍入后在[0.01,10]且≠1；0.5=缩到50%，结束保持 |
| `spin` | emphasis | 2000 | `degrees` 默认360；有限非零、`|degrees|≤3600`、可按1/60000°表示；正数顺时针 |
| `fadeOut` | exit | 500 | 无 |
| `disappear` | exit | 1(瞬时) | 无；仅切换隐藏，**不接受 duration** |
| `flyOut` | exit | 500 | `to:MotionEdge`，默认 `"bottom"`（向该边飞出隐藏） |
| `wipeOut` | exit | 500 | `direction:MotionDirection`，默认 `"down"` |
| `zoomOut` | exit | 500 | 无；放大并隐藏 |
| `motionPath` | path | 2000 | `path:MotionPathDef` **必填**（相对节点布局位置的路径） |

- 通用：`start` 默认 `onClick`；withPrevious/afterPrevious 按 PowerPoint Start 语义自动衔接，页首自动项会自行开始。`delay` 默认0，有限数 `0–600000` ms，四舍五入整数；非瞬时 `duration` 有限且在 `[1,600000]` ms、取整。appear/disappear 固定1ms且传 duration 即 `MOTION_PARAM_INVALID`（delay 仍可用）；`span=duration`（pulse 2×）。无 easing/repeat/autoReverse/触发器/音效/Morph。
- **白名单严格**：只允许 `target,effect,start,duration,delay` + 该效果专属参数（from仅flyIn，to仅flyOut，direction仅wipe/wipeOut，scale仅pulse/grow，degrees仅spin，path仅motionPath）；未知或不适用字段→`MOTION_PARAM_INVALID`。非法项跳过，合法项保持作者顺序，但任何 error 阻断导出。

### 11.2 `motionPath` 与合法目标

```ts
interface MotionPoint{x:number;y:number}
type MotionPathSegment={type:"L";x:number;y:number}|{type:"C";c1x:number;c1y:number;c2x:number;c2y:number;x:number;y:number};
interface MotionPathDef{origin?:MotionPoint;segments:MotionPathSegment[]}
```

- 坐标为**相对节点布局位置的幻灯片比例偏移**：x/页宽、y/页高，y向下为正；非px/绝对坐标，不乘节点尺寸。`origin` 默认 `{0,0}`；`segments` 非空且最多 **32** 段；仅 `L` 直线与 `C` 三次贝塞尔（无Q/Z/arc）。path 仅允许 origin/segments；origin与L只允许x,y（L加type）；C只允许type,c1x,c1y,c2x,c2y,x,y。所有坐标（含控制点）有限且绝对值≤4。缺失/空/超限/未知键→`MOTION_PARAM_INVALID`。归一化含 `path` 与 `pathData`（如 `"M 0 0 L 0.25 0 E"`，至多5位小数）。
- **可动画**（须为本页最终顶层 Scene 节点，按 id 精确匹配，不按 name/tags、不跨页）：普通 Shape（rect/roundRect/ellipse/path/text/presetShape 等，且**不含公式**）、`line()/connector()`、`image()`、**不含公式的普通 table**、原生 `chart()`、schematic `chart()`（用 chart id 动画整组）、**不含公式的普通 group**（整组）。布局展开后的可视子节点保留 id，可动画。
- **拒绝**：布局容器 `stack/row/grid` id→`MOTION_TARGET_UNSUPPORTED`（改动画展开后的可视节点）。`formula()` 节点、含 `formulaRun/inlineFormula/\(...\)` 的 Shape/Table、**任一后代含这些公式的 Group 整体**→`MOTION_TARGET_UNSUPPORTED`。group 内部子节点、schematic 自动子形状不可作 target。未知/别页/解析失败被丢弃 id→`MOTION_TARGET_MISSING`。slide.animations 非数组或元素非普通对象→`MOTION_INVALID`；缺失/未知 effect→`MOTION_EFFECT_UNSUPPORTED`。

### 11.3 页面切换与两种 animations 写法

```ts
type SlideTransitionType="fade"|"push"|"wipe"|"cover"|"dissolve"|"zoom";
slide({id:"cover",transition:"fade",animations:[motion("title","fadeIn",{duration:600})]},nodes);
slide({id:"cover",transition:"fade"},nodes,[motion("title","fadeIn",{duration:600})]); // 第三参数优先
```

- `transition` 只接受六种原生整页切换，无方向/速度选项；其它值编译 `TRANSITION_UNSUPPORTED` 且该页不写切换；省略无切换；不能放 section/deck。
- `animations` 只在 slide：options.animations 或第三参数；`animations ?? options.animations`，**第三参数存在（含空数组）完全覆盖 options.animations，不合并**；spec 浅拷贝。options.animations 非数组（如单对象）→`MOTION_INVALID`；空数组→空 motion 数据、无动效；两者省略为静态页。`notes` 是演讲备注，`name` 是页显示名。

## 12. 文档、起步件与组件

```ts
type PageSizeInput="16:9"|"4:3"|{width:number;height:number};
interface DeckOptions{title:string;theme:Theme;size?:PageSizeInput;language?:string;author?:string;subject?:string;defaults?:{colorScheme?:string;background?:BackgroundInput}}
interface SectionOptions{title?:string;colorScheme?:string;background?:BackgroundInput}
interface SlideOptions{id:string;name?:string;colorScheme?:string;background?:BackgroundInput;notes?:string;transition?:SlideTransitionType;animations?:MotionSpec[]}
function defineDeck(options:DeckOptions,sections:SectionDoc[]):DeckDoc; function section(id:string,options:SectionOptions,slides:SlideDoc[]):SectionDoc;
function slide(options:SlideOptions,nodes:DocNode[],animations?:MotionSpec[]):SlideDoc; const defineSlide:typeof slide;
function normalizeNodes(nodes:DocNode[],prefix:string):DocNode[];
```

- `defineDeck` 返回 `{schema:1,meta:{title,language?,author?,subject?},size,theme,defaults?,sections}`；title/theme 必填，空 title 编译 `DOC_INVALID`。缺失 section/slide id 回填 `section-1…`/`s1-p1…`，每页 `normalizeNodes(nodes,"slide:"+slideId)`；section/slide 重复或与节点冲突由 compiler 报 `DOC_DUPLICATE_ID`。`defaults` 仅 colorScheme/background 且背景归一。`section` 归一背景，空 title/colorScheme 省略。`slide(options,nodes,animations?)` 浅拷贝可选项/spec、规范化 nodes。`normalizeNodes` 不修改原对象、逐层浅拷贝、补缺 id 并递归 `stack/row/grid/group.children`，同页重复立即抛错。
- `metricCard(props:MetricCardProps):ShapeNodeDef`，props=`{id?,box?,label:string,value:string,detail?:string,fill?:FillInput}`。返回**单个原生 roundRect**：`radius:18`、fill 默认 `"surface.raised"`（显式 `fill:null` 保留无填充）、`stroke:stroke("border.subtle",1)`、`shadow:"soft"`；内嵌段落 `eyebrow`(label)、`metric`(value)、可选 `small`(detail)；`verticalAlign:"middle"`、`inset:{top:20,right:20,bottom:18,left:20}`。**没有 accentEdge/textColor**；需强调边/字色自定义 `roundRect`+角色。
- `footer(props:FooterProps):DocNode[]`，props=`{box?,text:string,page?:number,total?:number}`。**返回数组，须 `...footer(...)` 展开**。默认 frame `{x:72,y:648,width:1136,height:32}`（自定义画布给 box）。总返回1px横线 rect（`border.strong`,opacity .35,layer chrome,locked,tags `["chrome","footer-rule"]`）+文案 text（`caption`,chrome,locked,tags `["chrome","footer-text"]`,box `[x,y+12,width-100,24]`）。`page!==undefined` 时追加页码 text（align end,box `[x+width-96,y+12,96,24]`,tags `["chrome","page-number"]`）：page 用 `padStart(2,"0")`；total 为 truthy 时显示 `"07 / 12"`（total=0 只显示 page，page=0 显示 `"00"`）。返回节点无显式 id。**无 inverse 选项**；深色页换 scheme 或自组节点。
- `createStarterDeck(themeKey:StarterThemeKey="atelier",title="未命名演示"):DeckDoc`，`StarterThemeKey="atelier"|"signal"`（运行时非 `"signal"` 取 atelier）。返回可直接编译的两节示例：`"opening"`（封面 `cover`）与 `"content"`（`content-1`），全为顶层可视节点、无布局容器；含稳定 id（`cover-eyebrow/title/lead/rule/orbit/dot`、`content-eyebrow/title/lead/card-1..3`）、内嵌文字形状与卡片示例。

## 13. 公开导出类型与运行时导出

**运行时（`@faslide/sdk`）**：`atelierTheme, signalTheme, pt`；`solid, gradient, stroke, shadow, background`；`run, formulaRun, inlineFormula, strong, em, accent, muted, code, p, paragraph, textBody, text`；`shape, rect, roundRect, ellipse, path, line, connector, presetShape, PRESET_SHAPE_NAMES, PRESET_SHAPE_GROUPS`；`image, table, cell, tableBorder`；`chart, formula`；`stack, row, grid, group`；`motion, animate, defineDeck, section, slide, defineSlide, normalizeNodes`；`metricCard, footer, tone, createStarterDeck, libraryIcon, LIBRARY_ICON_NAMES`。`@faslide/sdk/icons` 导出同样的三项（libraryIcon/LIBRARY_ICON_NAMES/LibraryIconName）。

**类型（SDK 根声明/重导出）**：`BoxInput, BackgroundInput, FillInput, StrokeInput, InlinePart, ParagraphOptions, TextBodyOptions, TextOptions, ShapeOptions, IconOptions, PointInput, LineOptions, ImageOptions, ImageShapeInput, TableOptions, ChartOptions, FormulaOptions, StackOptions, RowOptions, GridOptions, GroupOptions, MotionTarget, MotionOptions, PageSizeInput, DeckOptions, SectionOptions, SlideOptions, StarterThemeKey, MetricCardProps, FooterProps, PresetShapeName, PresetShapeGroupId, DocNode, FormulaRunDef, ParagraphDef, RunDef, TextBodyDef, MotionDirection, MotionEdge, MotionEffectName, MotionPathDef, MotionSpec, MotionStart, SlideTransitionType, LibraryIconName`。`@faslide/sdk/icons` 只导出类型 `LibraryIconName`（`IconOptions` 从根入口导入）。其余 `Theme,DeckDoc,SectionDoc,SlideDoc,Diagnostic,ChartSpecDef,ChartSeriesDef,ChartYAxisDef,ChartFlowDef,ShapeNodeDef,ImageNodeDef,ImageMaskDef,TableNodeDef,TableColumnDef,TableCellDef,TableBorderDef,TableCellBordersDef,ChartNodeDef,FormulaNodeDef,GeometryDef,PathCommand,PaintDef,StrokeDef,ShadowDef,GradientStopDef,BackgroundLayerDef,ColorRole,HexColor,Rect,Size,Insets,Crop` 等从 `@faslide/core` 导入（SDK 根不重导出这些名字）。

## 14. 诊断与排错

`Diagnostic{code,severity:"error"|"warning"|"info",message,pageId?,nodeId?,elementId?,details?}`。当前作者编译器只发射 `error`；`faslide build deck.ts -o deck.pptx` 列出 error、阻止写出并退出 1。SDK 直接 `throw Error` 不是诊断。

| 代码 | 触发 → 处理 |
|---|---|
| `DOC_INVALID` / `DOC_DUPLICATE_ID` | 坏 schema/title/画布/slide.id；section、slide 或同页节点 id 重名→修字段、保唯一。 |
| `DOC_MISSING_FRAME` | 顶层/组/组子项缺合法 frame，布局子容器缺尺寸，Chart/Formula/Group 无高→补 box/局部宽高。 |
| `LAYOUT_OVERFLOW` | error：Stack/Row/Grid 超界、Row 分宽或 Grid 列宽不足、固定文字高超出 Shape→加空间、减内容或 `growShape`（仅高）。 |
| `TABLE_INVALID_STRUCTURE` | 空行列、自动列宽不足、合并越界/重叠、覆盖区多写 cell→修列宽，只写 origin。 |
| `THEME_INVALID` / `THEME_MISSING_ROLE` / `THEME_INVALID_COLOR` | 主题缺名/角色/数据色、非合法 sRGB、文字样式非正→用内置或补全合法 Theme。 |
| `THEME_UNKNOWN_SCHEME` / `THEME_UNKNOWN_SHADOW` | 未定义 scheme / shadow token→用已定义键或 ShadowDef。 |
| `THEME_CONTRAST_LOW` | error：主题核心 fg/bg 对比不足 → 调色；内置主题通过。 |
| `THEME_UNKNOWN_TYPE` / `THEME_UNKNOWN_MARK` | role 不在 type（如 title）/ mark 不存在→用内置或扩展 Theme。 |
| `THEME_UNKNOWN_ROLE` | 任处角色未知或传 hex/裸色→用当前 scheme 有效角色。 |
| `THEME_UNKNOWN_FONT` / `FONT_MISSING` / `FONT_MISSING_GLYPH` | 字体定义/引用非法、未加载、缺字形→用内置字体或修 Theme/文本。 |
| `ASSET_MISSING` / `ASSET_UNSUPPORTED` | 图片/背景资源缺或非带尺寸 PNG/JPEG/GIF→修项目路径/资源。 |
| `FORMULA_INVALID` | 空/非法/不支持的 LaTeX；块级节点丢弃，行内留原文 fallback 仍报 error→改合法纯 LaTeX。 |
| `GROUP_UNSUPPORTED_CHILD` | group 内出现布局容器→只放视觉节点。 |
| `CAPABILITY_UNSUPPORTED` | 原生图 opacity≠1→省略/设1；schematic 才可组透明。 |
| `CHART_UNSUPPORTED_TYPE` / `CHART_INVALID_DATA` | type 非16类（如 line3D/funnel/map/stock3D）/ 图表数据或字段非法→按 [charts.md](charts.md) 修。 |
| `MOTION_INVALID` / `MOTION_EFFECT_UNSUPPORTED` | animations 非数组/元素非对象/target 非字符串；effect 缺失或非14种→按 §11。 |
| `MOTION_TARGET_MISSING` / `MOTION_TARGET_UNSUPPORTED` | 目标非本页最终顶层节点（拼错、组内部子 id、内置子形状、被丢弃）；或是布局容器/公式/含公式节点/递归含公式组→改合法普通目标。 |
| `MOTION_PARAM_INVALID` | 未知/不适用字段、越界参数、非法路径→对照 §11.1–11.2。 |
| `TRANSITION_UNSUPPORTED` | transition 非六种→修正。 |
| `INVALID_DOCUMENT` | 托管/项目文档规范化失败（非 compileDeck 诊断）→保持合法结构。 |

**构造期直接抛错**：`solid/gradient`（hex/空色、非有限 angle、stops<2、position 越界）；`line`（from/to 非有限）；`image`（未知裁剪 shape）；`motion/animate`（无有效 id/effect 空白）；`libraryIcon`（未知名字）；`normalizeNodes`（同页 id 重复）；`resolveColor`（未知角色）。均非诊断，须修输入。

### 常见错误 → 正确写法

| 错误做法 | 正确写法/原因 |
|---|---|
| `fill:"#AE4229"`、`solid("#AE4229")`、gradient stop 写 hex | 节点 `THEME_UNKNOWN_ROLE` 或 helper 立即抛错；写角色如 `"accent.base"`/`tone.accent`，hex 只在 Theme 内。 |
| rect 上设箭头；`presetShape("arrowRight")` 当线端箭头；传 `adjustments` | 箭头仅 line geometry 生效，线端用 `line({endArrow})`；presetShape 是固定原生路径、无 adjustments。 |
| `image("foo.svg")`；`shape:"circle",radius:50` 求圆角 | 仅项目内 PNG/JPEG/GIF；circle 是椭圆裁剪并忽略 radius；圆角用 `radius:50` 或 `shape:"roundRect",radius:50`。 |
| `p("第一行\n第二行")` 求拆段；p 内多段字符串+number 求 1./2.；以为 `code()` 等宽 | p 不拆 `\n`，number 恒 `"1. "`；用 `text(["第一行","第二行"])`/多个 p，编号手写；`code` 仅强字体 mark，等宽需自定义 Theme。 |
| `text("x",{fontSize,color})`、`role:"title"`；`roundRect({text:"x",role:"h3"})` | TextOptions 无 fontSize/color，无 title role；用 `role:"h1"|"metric"|"display"`+marks；Shape 用 `textOptions:{role:"h3",inset:24}` 或 `text:{...}`。 |
| 多个 `presetShape("star")` 不传 id；`presetShape("roundedRectangle")` | 默认 id 全为 `shape-star`→重名，逐个给唯一 id；仅81个内置名，圆角矩形用 `roundRect`。 |
| table box 高当固定高、`rowHeights` 裁字、用 `borderWidth` 或只设 `bodyFill` 去斑纹 | 表高随内容，rowHeights 仅最小；用 `border:null`/`border:{...}`；内置 stripeBackground 优先，去斑纹设 `stripeRows:false` 或 `stripeFill`。 |
| 合并覆盖行继续写占位 cell | 只写未覆盖位置，在 origin 标 `colSpan/rowSpan`；否则 `TABLE_INVALID_STRUCTURE`。 |
| table `opacity:0.8`、原生 chart 或含原生 table/chart/formula 的 group 设 opacity | 表/组写出抛 `PptxUnsupportedError`，原生图编译 `CAPABILITY_UNSUPPORTED`；这些省略或设1，schematic 可透明；以填充 opacity/浅角色分层。 |
| `stack({opacity},…)`；动画容器 id 或组内子 id；给公式节点/含公式 Shape/Table/组加动画 | StackOptions 无 opacity；容器不是节点、组内子 id 非顶层；分别给子项透明度、动画展开后可视节点/整组；含公式目标编译 `MOTION_TARGET_UNSUPPORTED`（motion 不提前拦），改动画普通元素。 |
| fadeIn duration:0、flyIn 写 direction、grow scale:1、appear 带 duration、加 easing/repeat；path 写 px/Q/Z/4.5 | `MOTION_PARAM_INVALID`；按 §11 白名单/范围；path 用相对比例 `origin+segments`（仅 L/C、≤32段、|坐标|≤4）。 |
| `footer({...})` 当节点、传 `inverse`；`metricCard({accentEdge})`；`icon("home")` | footer 用 `...footer(...)`、无 inverse；metricCard 无 accentEdge/textColor，自定义 roundRect；旧 icon/ICON_NAMES 已删，查 `LIBRARY_ICON_NAMES` 用 `libraryIcon`（仅描边，`color` 角色/`strokeWidth`）。 |
| 图表写 hex；给 schematic 开数据标签/用 `series.type` 改形状/直调 `renderChartSvg`；`transition:"spin"`；动画放 section 或两处写法求合并 | 图表只认角色；schematic 忽略图例/标签/轴/系列色，是形状组、不能直调 renderChartSvg（见 [charts.md](charts.md)）；transition 仅六种，非法 `TRANSITION_UNSUPPORTED`；动画只在 slide，第三参数完全覆盖。 |
