# FaSlide SDK API Reference

Author-facing API of `@faslide/sdk`; author values are normalized and validated by `@faslide/compiler`. Setup/workflow: [SKILL.md](../SKILL.md). Visual guidance: [design.md](design.md).

## 1. Entry points & units

- Import public authoring API from `@faslide/sdk`. Separate icon entry: `@faslide/sdk/icons` exports `libraryIcon` and the `LibraryIconName` type, and does not load the root SDK.
- Discover resources with the CLI: `faslide fonts list`, `faslide icons list`, and `faslide shapes list`. Do not inspect package source files or internal catalogs to find names.
- Authoring imports come from `@faslide/sdk`. Scene and normalized data types in `@faslide/core` belong to internal packages.
- Optional helpers `metricCard` and `footer` come from `@faslide/components` and only accept explicit props/styles.
- Units: logical px at 96 DPI; animation ms; degrees. Default canvas 1280×720. `size` accepts `"16:9"`, `"4:3"` or `{width,height}`.
- `BoxInput = [x,y,width,height] | {x,y,width,height}`. Origin top-left; x right, y down. Geometry frames must have positive width/height. No rotation/transform/zIndex.
- Constructors only build tagged data; semantic validation happens in compiler. Content errors become diagnostics; unsupported optional modifiers are ignored before Scene.

## 2. Public runtime exports

`defineTheme`, `defineTextStyle`, `defineSurfaceStyle`, `defineTableStyle`, `defineChartStyle`, `solid`, `linearGradient`, `stroke`, `shadow`,
`defineDeck`, `section`, `slide`, `paragraph`, `span`, `inlineMath`, `text`, `shape`, `rect`, `roundRect`, `ellipse`, `path`, `presetShape`, `line`, `image`, `cell`, `table`, `formula`, `chart`, `stack`, `row`, `grid`, `group`.

All constructors take one options object. No mutating/immediate compiler API is required by authors; `faslide build` is the production gate.

## 3. Theme

```ts
const theme = defineTheme({
  name?: string,
  colors: Record<string, string>, // strict #RRGGBB values
  fonts?: Record<string, string | { file: string }>,
  spacing?: Record<string, number>,
  radii?: Record<string, number>,
  strokeWidths?: Record<string, number>,
  shadows?: Record<string, { color: string; blur: number; offsetX?: number; offsetY?: number; opacity?: number }>,
  chartPalettes?: { categorical?: string[]; sequential?: string[]; diverging?: string[] },
  textStyles?: Record<string, TextStyleInput>,
  surfaceStyles?: Record<string, SurfaceStyleInput>,
  tableStyles?: Record<string, TableStyleInput>,
  chartStyles?: Record<string, ChartStyleInput>,
});
```

- Colors: required semantic keys `background, surface, text, muted, primary, onPrimary, border`; optional `accent, onAccent, positive, warning, danger, info` derive when omitted. Custom color keys are allowed. Values must be six-digit `#RRGGBB`, no alpha shorthand/named colors. Theme errors are compiler diagnostics (`THEME_INVALID_COLOR`, etc.), not constructor throws.
- Returned `theme` has handles: `colors.<name>`, `fonts.<name>`, `spacing.<name>`, `radii.<name>`, `strokeWidths.<name>`, `shadows.<name>`, `chartPalettes.categorical/sequential/diverging`, `textStyles.<name>`, `surfaceStyles.<name>`, `tableStyles.<name>`, `chartStyles.<name>`. Use these handles as values; do not pass bare `"primary"` outside theme definitions. Foreign-theme references are rejected.
- Theme is logical author config; ResolvedTheme/font instances/derived charts are compiler internals. Defining values does not apply them to any node/component.
- Defaults: fonts `heading/body/emphasis/mono → MiSans`; spacing `xs4 sm8 md16 lg24 xl32 xxl48 huge64`; radii `none0 sm4 md12 lg20 xl28 pill9999`; strokeWidths `hairline1 regular1.5 strong2`; shadows `soft/lifted`; built-in text style names `display,h1,h2,h3,eyebrow,lead,body,small,caption,metric,tableHeader,tableBody`. Defaults are neutral design values; only explicitly referenced styles apply.
- `fonts` maps theme role names to one of exactly two value forms. A string is an exact registered family name printed by `faslide fonts list`, for example `"Source Han Serif CN"` or `"Smiley Sans"`. An object is a project-local static TTF/OTF relative to the deck folder and has exactly one field: `{ file: "assets/fonts/Name.ttf" }`. The compiler reads family metadata from the font file itself. Font binaries for library names must already be in the local cache; run `faslide fonts fetch <family...>` before building. Missing files, glyphs, or faces report `THEME_UNKNOWN_FONT` or `FONT_MISSING`. Embedding is controlled by `defineDeck({ fontEmbedding: "none" | "subset" | "full" })` (default `"subset"`): only fonts actually used by the compiled Scene are embedded; the default subset mode embeds used glyphs as MTX-compressed EOT for TTF faces (`Flags=0x5`), explicit `"none"` disables embedding, and `"full"` embeds complete used faces. Validate rendering on the target PowerPoint when inspection is needed.
- `chartPalettes` produce typed color handles. To use a palette define an explicit chart style, e.g. `defineChartStyle({ palette: theme.chartPalettes.categorical })` or set it in `theme.chartStyles`, then pass `style`.
- Arrays/strict values for `chartPalettes` are validated by compiler. Theme-defined values do not enter Scene unless referenced.

### Font names and usage

Assign plain font values to theme roles inside `defineTheme`:

```ts
const theme = defineTheme({
  colors,
  fonts: {
    heading: "Source Han Serif CN",                    // exact library family name
    body: "MiSans",
    brand: { file: "assets/fonts/Brand-Regular.ttf" }, // project-local file only
  },
  textStyles: {
    title: { font: "heading", size: 48, lineHeight: 1.2, color: "text" },
  },
});

text({ id: "title", box: [80, 80, 900, 100], text: "Title", style: theme.textStyles.title });
text({ id: "brand", box: [80, 200, 900, 70], text: "Brand text", font: theme.fonts.brand, size: 28 });
```

- Theme role keys are semantic names such as `heading`, `body`, or `brand`. They are not physical font names. Custom role names must match `^[A-Za-z][A-Za-z0-9_-]*$`.
- A library font string is exactly the `family` value printed by `faslide fonts list`; the match is exact and case-sensitive.
- Inside `defineTheme`, a text or chart style may refer to a font role by its unqualified role key such as `"heading"`. Outside `defineTheme`, pass a theme-bound handle such as `theme.fonts.heading` (or a style handle such as `theme.textStyles.title`). The public authoring types enforce this boundary, and invalid raw strings report `THEME_UNKNOWN_FONT`.
- Supported font sources are bundled library families and project-local TTF/OTF files. System font names from the registry are reference metadata only; select a bundled library family or provide a project-local font file.

### Style inputs & local style helpers

```ts
defineTextStyle({ font?: FontRef, size?: number, lineHeight?: number, tracking?: number, color?: ColorValue, italic?: boolean, underline?: boolean }): TextStyle
defineSurfaceStyle({ fill?, stroke?, shadow?, radius?, padding? }): SurfaceStyle
defineTableStyle({ headerFill?, headerStyle?, headerColor?, bodyFill?, bodyStyle?, bodyColor?, stripeFill?, stripeRows?, borderColor?, borderWidth?, paddingX?, paddingY? }): TableStyle
defineChartStyle({ palette?/categorical?/sequential?/diverging?, font?, title?/label?/axis?/legend?, titleSize?/labelSize?/axisSize?/legendSize?, titleColor?/labelColor?/axisColor?/legendColor?/gridColor? }): ChartStyle
```

- Inside `defineTheme` inputs, token names of that theme may be written as strings (`font:"heading"`, `color:"text"`, `fill:"surface"`, `radius:"lg"`); outside use handles (`theme.fonts.heading`, `theme.colors.text`, etc.) or raw six-digit hex/numbers.
- Local style helpers accept handles/raw values and return reusable typed values. Passing a style handle/value explicitly is the only way theme styling affects a node/component.
- Resolution precedence: inline span explicit > paragraph explicit > node/component explicit props > referenced style > neutral baseline. `undefined` inherits; `null` clears fill/stroke/shadow where allowed. Text roles are replaced by style references; no freeform `marks` strings.
- `ChartStyleInput`: `palette` is shorthand for categorical colors. `title/label/axis/legend` may refer to theme/local text styles; sizes/colors override. `gridColor` controls grid/axes chrome. Local `defineChartStyle` values use the same normalization as `theme.chartStyles`, so style palettes and `font`/color handles such as `theme.chartPalettes.categorical` or `theme.colors.text` resolve correctly. Supported fields are palette/fonts, title/label/axis/legend size and color mapping; unsupported per-element styling falls back to these fields.
- `TableStyleInput`: unresolved fields fall back to node/neutral defaults. Theme-defined and local table styles both set fills, border color/width, horizontal/vertical padding (`paddingX`/`paddingY`), stripe enablement and header/body text style roles for cells without explicit overrides. Style `headerColor`/`bodyColor` override the color carried by the style role. Precedence is explicit cell style/fields > explicit table props (`headerStyle`/`headerColor`, `bodyStyle`/`bodyColor`, fills, `padding`, `stripeRows`) > referenced table style > neutral baseline. An unstyled header uses the neutral light-text header role (not the author's `textStyles.tableBody`). `padding` replaces style padding; cells still inherit the table style when only their own color/font/size is set.
- `SurfaceStyleInput`: fill/stroke/shadow/radius/padding; shape `appearance` applies style, explicit shape fields override. Theme/local surface descriptors accept `fill: {color?, opacity?}` and `stroke: {color?, width?, dash?}` in addition to `solid`/`stroke(...)`/color strings/null. A descriptor stroke defaults to the theme `border` color and width `1`; `width` may be a `theme.strokeWidths` handle. `padding` is available for components; raw shape text inset is explicit.

## 4. Document & composition

```ts
defineDeck({ title, theme, size?, language?, author?, subject?, defaults?: {background?}, sections }): DeckSpec
section({ id?, title?, background?, slides }): SectionSpec
slide({ id?, background?, notes?, transition?, children }): SlideSpec
```

- `title` non-empty after trim; `theme` must come from `defineTheme`. Empty/invalid values report `DOC_INVALID`. No id normalization at construction. Missing ids get deterministic compiler keys; explicit duplicate section/slide ids are `DOC_DUPLICATE_ID`; explicit duplicate node ids are checked per slide. Defaults/section/slide backgrounds: slide > section > deck defaults > theme background.
- `slide.transition`: `fade | push | wipe | cover | dissolve | zoom`; invalid transition diagnostic. `notes` is speaker notes. No slide-level animations array; use node `motion`.
- Background input: color handle/hex, `linearGradient(...)`, or `{ image: "assets/bg.png", fit?: "cover"|"contain", crop?, opacity? }`.

## 5. Text

```ts
paragraph({ parts: Array<string | InlineSpan | InlineMath>, style?, font?, size?, lineHeight?, tracking?, color?, italic?, underline?, align?, list?: {kind:"bullet"|"number";level?}, spaceBefore?, spaceAfter? }): Paragraph
span(text, { font?, color?, italic?, underline? }): InlineSpan
inlineMath(latex): InlineMath

text({
  box?, id?, opacity?, motion?,
  text: string | Paragraph | Array<string | Paragraph>,
  style?: TextStyleLike|TextStyle,
  font?, size?, lineHeight?, tracking?, color?, italic?, underline?,
  align?: "start"|"center"|"end", verticalAlign?: "top"|"middle"|"bottom",
  inset?: number | Partial<{top,right,bottom,left}> | {all?: NumberRef}, fit?: "fixed"|"growShape"
}): TextSpec
```

- Strings split on newline into paragraphs. `text()` returns a text-bearing native rectangle Shape; it may carry `fill/stroke/shadow` only via shape constructors rather than text options.
- Style precedence as §3. Paragraph-level `font/size/lineHeight/tracking/italic/underline/style` creates a derived internal paragraph style; node-level equivalents derive base style. Inline span supports font/color/italic/underline only; `size`/`tracking` on a span are not part of the type and are ignored if forced dynamically.
- Inline and block formulas are structured (`inlineMath`, `formula`), never inferred from plain string escapes. Strings inside `paragraph` are not auto-split on newlines; `text` content strings are.
- `fit:"fixed"` (default) reports `LAYOUT_OVERFLOW` when required text height exceeds the Shape height. `fit:"growShape"` increases only that shape's height; it does not reflow neighbors. Text uses fixed boxes without auto-shrink; size boxes and copy for comfortable line breaks and inspect the result in target PowerPoint.
- `inset` number = all sides; spacing handles may be used inside theme; raw px accepted. `align/verticalAlign` control line/box alignment.

## 6. Shapes, lines, presets

```ts
shape({ geometry, box?, appearance?, fill?, stroke?, shadow?, radius?, text?, textStyle?, textColor?, textAlign?, verticalAlign?, inset?, fit?, id?, opacity?, motion? })
rect({ ...ShapeProps }): ShapeSpec
roundRect({ radius?: number | RadiusRef, ...ShapeProps }): ShapeSpec
ellipse({ ...ShapeProps }): ShapeSpec
path({ viewBox: {width,height}, commands: PathCommand[], fillRule?: "nonzero"|"evenodd", ...ShapeProps }): ShapeSpec
presetShape({ name: PresetShapeName, box?, ...ShapeProps }): ShapeSpec
line({ from, to, stroke?, startArrow?, endArrow?, shadow?, id?, opacity?, motion? }): ShapeSpec
```

- `GeometryInput`: `{kind:"rect"} | {kind:"roundRect",radius} | {kind:"ellipse"} | {kind:"path",viewBox,commands,fillRule?} | {kind:"line",flipH?,flipV?}`. `PathCommand`: `M/L(x,y)`, `Q(cx,cy,x,y)`, `C(c1x,c1y,c2x,c2y,x,y)`, `Z`.
- `shape` accepts geometry and shared props. `roundRect.radius` accepts px or `theme.radii.<name>`; omitted defaults to 12px. Explicit `radius` overrides `appearance.radius`. `rect/ellipse/path(preset)` have no paint unless passed or via `appearance`.
- Paint `fill`: `ColorValue | solid(color,opacity?) | linearGradient(angle, stops[{position,color,opacity?}]) | null | undefined`. `mixColors` not an API. `stroke(color,width=1,{dash?,opacity?,startArrow?,endArrow?})` returns StrokeValue; pass `stroke(...)` or `null`. `width` can be px or `theme.strokeWidths.<name>`. Arrow types `none/triangle/stealth/diamond/oval`, only effective on line geometry. `shadow(color,{blur,offsetX?,offsetY?,opacity?})`; shadow tokens from `theme.shadows`; `null` clears.
- Gradients need ≥2 stops with positions in [0,1]. Direct color handles are strict `#RRGGBB` or typed refs. Unknown/foreign refs diagnostics.
- `presetShape` accepts the typed `PresetShapeName` set (81 native custom-geometry vector presets generated from the existing preset catalog). No adjustment/rotation options; text inside follows rectangular bounds. Unknown names throw at construction or fail validation. `line` is straight only (no polyline/elbow/curve binding). `from/to` accept `[x,y]` or `{x,y}`; frame is derived with min 1px. Default stroke is neutral 1px; explicit `stroke`/arrows override.
- `path.fillRule` is accepted as input; rendering uses non-zero winding, so an `evenodd` request is ignored before Scene (use reverse-wound contours to author holes).
- Shape `text` content behaves like text body; use `textStyle/textColor/textAlign/verticalAlign/inset/fit`. For richer paragraphs use `text` paragraphs / `paragraph`/`span`.

## 7. Images, tables, formulas

```ts
image({ src, box?, fit?: "cover"|"contain", crop?: {left,top,right,bottom}, alt?, radius?, shape?: "rect"|"roundRect"|"ellipse"|"circle"|PresetShapeName|mask, mask?, border?, shadow?, id?, opacity?, motion? })
```

- `src` must be project-root relative PNG/JPEG/GIF. Fit default `cover`; crop fractions clip; `alt` for informative images. `border` is StrokeValue|null; `shadow` accepts explicit/token/null. Only outer silhouette mask. Missing/unsupported assets are errors (`ASSET_MISSING`/`ASSET_UNSUPPORTED`).

```ts
cell({ text, style?, font?, size?, color?, align?, verticalAlign?, fill?, colSpan?, rowSpan?, borders?: {top,right,bottom,left} | null, padding? })
table({ box?, columns: Array<number|{width?,align?}>, rows: CellSpec[][], style?, headerRows?, rowHeights?, border?, padding?, headerFill?, headerStyle?, headerColor?, bodyFill?, bodyStyle?, bodyColor?, stripeFill?, stripeRows?, id?, opacity?, motion? })
```

- Native table (`a:tbl`). Columns numeric shorthand = width. Omitted widths share remaining frame width; all-explicit widths should sum ≤ frame width. `headerRows` default 1. `rowHeights` minimums; rows grow for content. Merge origins only; do not author placeholder cells for covered positions. Invalid structure → `TABLE_INVALID_STRUCTURE`.
- Cells hold text/paragraphs/inline formulas. `border` object fields optional; explicit `null` clears. Borders can be configured per side; adjacent cells own their sides. `padding` number or partial insets. Cell text explicit style overrides table style; otherwise table style header/body text roles or neutral baseline.
- Native table whole-object `opacity` is not representable and is ignored (Scene opacity 1). Use alpha fills or split layout for translucent effects. Native tables can animate as whole unless containing formulas.

```ts
formula({ latex, box?, fontSize?, color?, align?, opacity?, id?, motion? }): FormulaSpec
```

- Block formula native OMML via KaTeX→MathML→compiler layout→pptx OMML. Default fontSize 32px clamped 8–200 by resolver; non-finite/invalid content should be corrected. Fixed formula font. Empty/invalid/unsupported LaTeX → `FORMULA_INVALID` and blocks export. Always give adequate box at top level/layout. No formula numbering/display environments beyond supported LaTeX.
- Inline math: `inlineMath(latex)` inside paragraph parts using enclosing paragraph/text style size; no independent wrap control. Formula nodes/objects containing formula spans are native OMML with an Office fallback branch; motion targeting these is ignored.

## 8. Charts

```ts
// Classic ChartML charts (embedded workbook)
chart({ type:"column"|"bar"|"line"|"area"|"pie"|"doughnut"|"scatter"|"bubble"|"radar"|"candlestick"|"waterfall"|"combo",
  categories, series, box?, title?, showLegend?, legendPosition?, showDataLabels?,
  yAxis?: {title?,min?,max?,numberFormat?:"number"|"percent"|"integer"}, style?, radarStyle?, id?, opacity?, motion? })

// Native Microsoft ChartEx hierarchy charts (Office 2016+ PowerPoint)
chart({ type:"treemap"|"sunburst", nodes: HierarchyNode[], name?, levels?, box?, title?,
  showLegend?, legendPosition?, showDataLabels?, labelContent?:"category"|"value", style?, id?, opacity?, motion? })

interface HierarchyNode { id?: string; name: string; value?: number; color?: ColorValue; children?: HierarchyNode[] }
```

- **Data charts use `chart()`.** Heatmap and sankey are outside the supported chart types and report `CHART_UNSUPPORTED_TYPE`; express those views with tables or shapes.
- **ChartEx treemap/sunburst:** native Microsoft extension `ppt/charts/chartExN.xml` (`cx:chartSpace`, `cx:series layoutId="treemap"|"sunburst"`) + `styleN.xml` + `colorsN.xml` + embedded xlsx in `mc:AlternateContent Requires="cx4"`. Target is modern desktop PowerPoint 2016+/Microsoft 365. Other clients show the inert transparent fallback branch.
- Hierarchy rules: at least one root; unique explicit ids (missing ids derive from tree paths); non-empty names; non-leaf nodes must omit `value` (subtree sum is computed); leaf `value` finite nonnegative; at least one positive leaf; `levels` positive integer truncates display depth and sums subtrees at the boundary. Node colors use theme categorical palette for first-level branches and darker variants below; explicit `color` overrides.
- ChartEx data: workbook rows are root→leaf + value; `cx:strDim` levels are deepest→shallowest; numeric dimension is `size`; leaf data points use preorder indices and deterministic GUIDs derived from content. `name` is the value-column/series name (default 面积/层级), `labelContent` defaults category, `showDataLabels` defaults true. PowerPoint controls tile geometry and final label layout. Tile label color is global via chartStyle `cs:dataLabel`, not per-tile auto contrast.
- Classic `style` accepts `theme.chartStyles.<name>` or local `defineChartStyle`; both normalize palettes, fonts and color handles identically. Unstyled charts use neutral baseline. `showDataLabels` defaults false for classic charts. `yAxis.numberFormat` formats decimal values (`0.25→25%`); pie/doughnut retain only numberFormat for data labels. Invalid data → `CHART_INVALID_DATA`.
- Series variants: value series for column/bar/line/area/radar (`radarStyle: standard|marker|filled`); pie/doughnut exactly one series; waterfall exactly one signed-delta series; scatter `xValues`, bubble `sizeValues`, candlestick OHLC/HLC, combo marks `column|line|area` with secondary-axis requests rendered on primary.
- Circular palette: uncolored pie/doughnut slices cycle the referenced style palette; explicit `series[0].color` intentionally makes the whole chart monochrome.
- Classic native charts (column/bar/line/area/pie/doughnut/scatter/bubble/radar/candlestick/combo) write classic ChartML + xlsx. Waterfall exports as a native **stacked `c:barChart` approximation** (transparent base + visible signed height; negative uses `danger`; no connectors/totals/independent positive color). Rich delta labels are written as literal formatted text; embedded Base/Height columns are static derived values. Chart/table whole opacity is ignored before Scene; motion targets the whole chart.
- Native export writes classic and ChartEx charts as editable chart parts without rasterizing them. Theme/local table styles and surface descriptors are covered in §3.

## 9. Layout & groups

```ts
stack({ box, gap?, padding?, align?:"start"|"center"|"end"|"stretch", children, id?, opacity?, motion? })
row({ box, gap?, padding?, align?, children, ... })
grid({ box, columns, gap?, columnGap?, rowGap?, padding?, align?, children, ... })
group({ id?, box?, opacity?, motion?, children })
```

- `gap/columnGap/rowGap/padding` accept number or `theme.spacing.<name>` refs (padding partial/all). Negative gap/padding clamp 0.
- Layout containers are transparent author constructs; compiler computes child placements and flattens results to visualized nodes. No layout container node in Scene, so its motion/id cannot be animated; outer layout must have valid box and content fits within tolerance else `LAYOUT_OVERFLOW`. Row auto fills available width for width-less children; Grid divides equal columns and aligns each row's visual heights; Stack flows top-to-bottom. Child box width/height may be inferred/overridden as documented by CSS-like layout rules; explicit sizes help predictable output.
- `group` is a native selectable/animatable group. Children use canvas coordinates (same as top-level); nested layouts allowed and laid out before grouping. If `box` omitted, compiler derives bounding box from resolved descendants; explicit box must be valid. Nested groups use the same canvas coordinate rule. Child ids remain within page id scope. Motion on children inside a native group is ignored; attach motion to the group itself. Group opacity with shapes/images/ordinary groups applies; if any descendant is native table/chart/formula the whole group opacity request is ignored (Scene opacity 1).

## 10. Motion

```ts
type MotionSpec = { effect, start?:"onClick"|"withPrevious"|"afterPrevious", duration?, delay?, ...effectFields }
```

- Attach directly: `motion?: MotionSpec | MotionSpec[]` on visual nodes. No target id needed. Playback order is node/document traversal order. Explicit ids optional for diagnostics; compiler generates deterministic internal keys.
- Effects & specific fields: `appear/disappear` instant fixed 1ms (no duration); `fadeIn/fadeOut/zoom/zoomOut` none; `flyIn.from`/`flyOut.to` edge `"top"|"right"|"bottom"|"left"` default bottom; `wipe/wipeOut.direction` `"up"|"right"|"down"|"left"` default down; `pulse.scale` >1≤4 default1.08; `grow.scale` [0.01,10]≠1 default1.5; `spin.degrees` finite nonzero |deg|≤3600 default360; `motionPath.path` required `{origin?:{x,y}, segments:[{type:"L",x,y}|{type:"C",c1x,c1y,c2x,c2y,x,y}]}` max32 segments, coords slide fractions |value|≤4. General start default onClick, delay 0–600000ms, duration 1–600000ms (for non-instant; pulses span 2×). Invalid parameter specs produce motion diagnostics.
- Default ignored targets: formula nodes, text/shapes/tables containing formulas, any group recursively containing formulas; children inside native groups; dissolved layout containers. Unsupported targets disappear from Scene motion without diagnostics. MotionPath uses slide fractions (0.25 = quarter slide width/height), not px/node-relative sizes. Transitions are slide-level `transition` only.

## 11. Icons

```ts
import { libraryIcon } from "@faslide/sdk/icons";
libraryIcon({ name: "lightbulb", box?: BoxInput, color?: ColorValue, strokeWidth?: number, opacity?, id?, motion? })
```

- The library contains Lucide outline icons generated as native editable paths, 24×24 viewBox default box 28×28, default neutral stroke `#111827` width2, fill null. `color` accepts handle/hex. Run `faslide icons list` to discover the exact accepted names. Unknown names throw `TypeError` immediately. Library icons are created by `libraryIcon` from `@faslide/sdk/icons` and are native editable vector shapes.

## 12. Optional components (`@faslide/components`)

- `metricCard({ id?, box?, label, value, detail?, appearance?, fill?, radius?, labelStyle?, valueStyle?, detailStyle?, labelColor?, valueColor?, detailColor? })`: returns a native `roundRect` Shape with paragraphs. When no appearance passed, uses a component-owned neutral white surface/border baseline, not the deck theme; explicit `appearance` uses that style. label/value/detail inherit neutral baseline unless styles/colors passed. Text fits given box; component doesn't auto-grow beyond normal shape behavior.
- `footer({ box?, text, page?, total?, style?, color?, ruleColor? })`: returns an array; spread into slide children. Default frame x72 y648 w1136 h32 on 1280×720; native 1px rule + text + optional right-aligned formatted `07 / 12` text. Neutral colors unless explicit style/color passed. All ids are local default `footer-rule/footer-text/footer-page`; callback props allow multiple footers only if IDs stay unique (use custom composition if needed).
- Neither helper imports theme/owner deck. Theme handles or styles are passed explicitly. See README/examples for sample projects.

## 13. Errors, ignored capabilities, diagnostics

- Common diagnostic codes: `DOC_INVALID`, `DOC_DUPLICATE_ID`, `DOC_MISSING_FRAME`, `LAYOUT_OVERFLOW`, `TABLE_INVALID_STRUCTURE`, `THEME_INVALID`, `THEME_INVALID_COLOR`, `THEME_UNKNOWN_ROLE`, `THEME_REFERENCE_FOREIGN`, `THEME_UNKNOWN_FONT`, `THEME_UNKNOWN_SHADOW`, `THEME_INVALID_COLOR`, `ASSET_MISSING`, `ASSET_UNSUPPORTED`, `FORMULA_INVALID`, `CHART_INVALID_DATA`, `CHART_UNSUPPORTED_TYPE`, `TRANSITION_UNSUPPORTED`, `MOTION_*`.
- Errors block `faslide build` and leave existing outputs untouched. Diagnostics include `code`, `severity:"error"`, `message`, optional `pageId`/`nodeId`.
- `THEME_UNKNOWN_FONT` enforces canonical family strings, the single-field `{ file }` local font form, and theme role handles outside `defineTheme`. `FONT_MISSING` reports a font that could not be loaded; library fonts must be fetched explicitly before an offline build.
- Ignored optional modifiers (default, no blocking warning) before Scene: native chart/table whole opacity; group opacity containing native table/chart/formula; formula/inner-group/layout motion targets; combo secondary axis (primary used); path evenodd fill rule; span size/tracking not in type. These requests are omitted from Scene, so the exported PPTX follows the resolved result; do not rely on them.
- `solid/linearGradient/stroke/shadow` are pure constructors; invalid runtime values are diagnosed by compiler. `libraryIcon` throws immediately on an unknown catalog name.
- `@faslide/core` structural Theme/Scene exports are internal. Do not document or promise them as authoring API.
