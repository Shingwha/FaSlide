# Author API Specification

## Entry points

- Authors import runtime constructors and types from `@faslide/sdk`.
- Icons come from the standalone `@faslide/sdk/icons` entry, which does not import the SDK root.
- Optional high-level components come from `@faslide/components`.
- Every constructor accepts one options object. Names describe one concept each.

Runtime exports of `@faslide/sdk`:

```text
defineTheme, defineTextStyle, defineSurfaceStyle, defineTableStyle, defineChartStyle
solid, linearGradient, stroke, shadow
defineDeck, section, slide
paragraph, span, inlineMath, text
shape, rect, roundRect, ellipse, path, presetShape, line
image, cell, table, formula, chart, diagram
stack, row, grid, group
```

## Units and values

```ts
type HexColor = `#${string}`; // runtime requires strict six-digit #RRGGBB
type BoxInput = [x, y, width, height] | { x, y, width, height };
```

- Logical pixels at 96 DPI; animation in milliseconds; angles in degrees.
- Default canvas 1280×720. `size` accepts `"16:9"`, `"4:3"` or explicit positive width/height.
- Color inputs use typed theme handles (`theme.colors.x`) or direct `#RRGGBB` values. Numbers and strings inside theme definitions follow [03-theme-styles.md](03-theme-styles.md).
- Author values contain no DOM/Node objects. Paths to project assets are root-relative strings.

## Documents

```ts
defineDeck({ title, theme, size?, language?, author?, subject?, defaults?: {background?}, sections }): DeckSpec
section({ id?, title?, background?, slides }): SectionSpec
slide({ id?, background?, notes?, transition?, children }): SlideSpec
```

- `title` must be a non-empty string after trimming. `theme` comes from `defineTheme`.
- Section/slide ids are optional. Explicit ids for sections and slides are unique deck-wide; explicit node ids are unique within a slide. Missing ids receive deterministic compiler keys.
- Background precedence: slide → section → deck defaults → theme background.
- Background input: a color value, `linearGradient(...)`, or `{ image: "assets/bg.png", fit?: "cover"|"contain", crop?, opacity? }`.
- Slide `transition`: `"fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom"`.
- `notes` is speaker notes. Animations attach to nodes.

## Theme handles

`defineTheme(input)` returns a logical theme containing typed references:

- `colors.<name>` → `ColorRef`
- `fonts.<name>` → `FontRef`
- `spacing.<name>` / `radii.<name>` / `strokeWidths.<name>` → `NumberRef`
- `shadows.<name>` → `ShadowRef`
- `chartPalettes.categorical/sequential/diverging` → `ColorRef[]`
- `textStyles/surfaceStyles/tableStyles/chartStyles.<name>` → corresponding style reference

References carry theme identity. Passing a reference from another theme is a compiler error. Theme input and materialization are detailed in [03-theme-styles.md](03-theme-styles.md).

## Styles

```ts
defineTextStyle(input): TextStyle
defineSurfaceStyle(input): SurfaceStyle
defineTableStyle(input): TableStyle
defineChartStyle(input): ChartStyle
```

- Reusable style values can be named in a theme or created locally and passed directly to nodes/components.
- Resolution order: inline span explicit > paragraph explicit > node/component explicit > referenced style recipe > neutral baseline.
- `undefined` inherits from the preceding layer. `null` explicitly clears paint, stroke or shadow where the property accepts it.
- No element or component accepts a whole theme object. Theme handles/styles are passed explicitly.
- A local style may reference theme handles; changing unrelated theme tokens does not affect it.

## Text and inline content

```ts
paragraph({
  parts: Array<string | InlineSpan | InlineMath>,
  style?, font?, size?, lineHeight?, tracking?, color?, italic?, underline?,
  align?: "start"|"center"|"end",
  list?: { kind: "bullet"|"number", level?: number },
  spaceBefore?, spaceAfter?
}): Paragraph

span(text, { font?, color?, italic?, underline? }): InlineSpan
inlineMath(latex): InlineMath

text({
  id?, opacity?, motion?,
  text: string | Paragraph | Array<string | Paragraph>,
  box?,
  style?: TextStyleLike,
  font?, size?, lineHeight?, tracking?, color?, italic?, underline?,
  align?, verticalAlign?: "top"|"middle"|"bottom",
  inset?: number | Partial<Insets> | { all?: NumberRef },
  fit?: "fixed"|"growShape"
}): TextSpec
```

- `text` is a native text-bearing rectangle Shape.
- Content strings split on newline for paragraphs. Text inside `paragraph.parts` stays literal. Inline/block formulas are structured via `inlineMath` and `formula`.
- Node-level text properties derive the base text style. Paragraph-level properties derive a paragraph style that overrides the base.
- Inline spans support font, color, italic and underline. Their precedence over paragraph color is enforced by the layout resolver.
- `fit:"fixed"` reports `LAYOUT_OVERFLOW` when required height exceeds the shape box. `fit:"growShape"` grows only that shape's height. Text never auto-shrinks.
- `inset` number applies to all sides; partial insets and spacing tokens are supported.

## Shapes, lines and preset shapes

```ts
shape({ geometry, box?, appearance?, fill?, stroke?, shadow?, radius?, text?, textStyle?, textColor?, textAlign?, verticalAlign?, inset?, fit?, id?, opacity?, motion? })
rect({ ...ShapeProps }): ShapeSpec
roundRect({ radius?: number | RadiusRef, ...ShapeProps }): ShapeSpec
ellipse({ ...ShapeProps }): ShapeSpec
path({ viewBox: {width,height}, commands: PathCommand[], fillRule?, ...ShapeProps }): ShapeSpec
presetShape({ name: PresetShapeName, box?, ...ShapeProps }): ShapeSpec
line({ from, to, stroke?, startArrow?, endArrow?, shadow?, id?, opacity?, motion? }): ShapeSpec
```

- Geometry union: rect, roundRect (radius), ellipse, path (viewBox, M/L/Q/C/Z commands, optional fillRule), line (flipH/flipV flags set by resolver).
- `roundRect` radius accepts px or `theme.radii` reference; omitted defaults to 12px. `appearance` supplies reusable fill/stroke/shadow/radius; explicit properties override.
- `fill` accepts color handle/hex, `solid(color, opacity?)`, `linearGradient(angle, stops)`, `null`, or omitted. Paint colors strictly validate. Gradients require at least two stops with positions in [0,1].
- `stroke(color, width?, { dash?, opacity?, startArrow?, endArrow? })` returns a stroke value; `null` clears. Width accepts px or `theme.strokeWidths` reference. Arrow heads apply to line geometry.
- `shadow(color, { blur, offsetX?, offsetY?, opacity? })` returns a shadow value; theme shadow handles or `null` are also accepted.
- `path.fillRule` is accepted; rendering uses non-zero winding, so `"evenodd"` is ignored before Scene. Reverse-wound contours express holes.
- `presetShape` selects from the typed 81-name native vector catalog. Unknown runtime names throw `TypeError`. Presets have fixed geometry with no adjustments/rotation. Their text lays out within rectangular bounds.
- `line` is straight with derived frame (minimum 1px). `from/to` accept `[x,y]` or `{x,y}`.

## Images

```ts
image({ src, box?, fit?: "cover"|"contain", crop?: {left?,top?,right?,bottom?}, alt?,
        radius?, shape?: "rect"|"roundRect"|"ellipse"|"circle"|PresetShapeName|mask, mask?,
        border?, shadow?, id?, opacity?, motion? }): ImageSpec
```

- `src` is a project-root-relative PNG/JPEG/GIF. Other formats and out-of-project paths are content errors.
- `fit` defaults to `cover`; crop values are source fractions; `alt` carries informative text.
- `radius`/`shape`/`mask` clip the outer silhouette. `border` accepts stroke value or null. `shadow` accepts explicit value, theme handle or null.

## Tables

```ts
cell({ text, style?, font?, size?, color?, align?, verticalAlign?, fill?, colSpan?, rowSpan?, borders?, padding? })

table({ box?, columns: Array<number | {width?, align?}>, rows: CellSpec[][],
        style?, headerRows?, rowHeights?, border?, padding?,
        headerFill?, headerStyle?, headerColor?, bodyFill?, bodyStyle?, bodyColor?,
        stripeFill?, stripeRows?, id?, opacity?, motion? })
```

- Columns: numeric shorthand means fixed width; omitted widths share remaining frame width. Fixed widths should sum within the frame width. `rowHeights` are minimums; rows grow for content.
- `headerRows` defaults to 1. Cells use text/paragraph/inline-math content. Merge origins carry `colSpan`/`rowSpan`; covered positions contain no placeholder cells. Invalid structures report `TABLE_INVALID_STRUCTURE`.
- Cell borders are per-side; `null` clears a side. Padding accepts number or partial insets. Cell style/color overrides table style; otherwise table style header/body roles apply, falling back to neutral baseline.
- Native table whole-object opacity is ignored in Scene (opacity 1). Use translucent fills.

## Formulas

```ts
formula({ latex, box?, fontSize?, color?, align?, opacity?, id?, motion? }): FormulaSpec
```

- LaTeX compiles to MathML for layout/preview and native OMML for PPTX.
- Default block font size is 32px; resolver clamps finite values to 8–200. Color accepts handle/hex. Box must provide sufficient space.
- Empty/invalid/unsupported LaTeX reports `FORMULA_INVALID` and blocks output.
- Inline math uses `inlineMath(latex)` inside paragraph parts and inherits enclosing text style size.
- Formula-bearing objects use an Office alternate-content wrapper and are static animation targets; motion requests on them are ignored.

## Data charts

`chart()` accepts one discriminated options object per type:

```ts
chart({
  type: "column"|"bar"|"line"|"area"|"pie"|"doughnut"|"scatter"|"bubble"|"radar"|"candlestick"|"waterfall"|"combo",
  categories: string[], series, box?, title?, showLegend?, legendPosition?: "top"|"bottom"|"right",
  showDataLabels?, yAxis?: { title?, min?, max?, numberFormat?: "number"|"percent"|"integer" },
  radarStyle?: "standard"|"marker"|"filled", style?, id?, opacity?, motion?
})
```

- Series variants: value series `{name, values}`; scatter `{name, values:Y, xValues:X}`; bubble adds `sizeValues`; candlestick uses close in `values` with `highValues`, `lowValues`, optional `openValues`; combo adds `type:"column"|"line"|"area"` and optional `axis:"primary"|"secondary"`.
- pie/doughnut require one series; waterfall requires one signed-delta series. Radar supports standard/marker/filled styles. Candlestick data must satisfy OHLC/HLC bounds.
- All numeric channels use finite numbers and lengths matching categories. `%` format takes decimal values. Invalid data reports `CHART_INVALID_DATA`; unknown types report `CHART_UNSUPPORTED_TYPE`.
- Native ChartML + embedded editable workbook types: column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, combo.
- Waterfall renders as a native stacked-bar approximation with transparent base and visible signed increment series; negative deltas use the theme danger color. It has no connector shapes or automatic subtotal semantics.
- Series colors use explicit handle/hex when provided, otherwise the referenced chart style palette or neutral baseline.
- `combo` secondary-axis declarations are accepted and rendered on the primary axis.
- Native chart whole-object opacity is ignored (Scene opacity 1); motion applies to the whole chart.

## Diagrams

```ts
diagram({ type: "heatmap"|"treemap"|"sunburst"|"sankey", categories, series?, flows?, box?, title?, style?, id?, opacity?, motion? })
```

- Heatmap uses a matrix (series = rows, values = columns). Treemap uses one non-negative series. Sunburst uses parent series over shared child categories.
- Sankey uses `categories` as nodes and positive `flows: {from, to, value, color?}[]`; series is optional.
- Output is native editable shape groups rather than ChartML/workbook. Schematic title, labels, colors and whole-group opacity/motion reflect their actual shape representation. Invalid data reports `CHART_INVALID_DATA`.

## Layout and groups

```ts
stack({ box, gap?, padding?, align?: "start"|"center"|"end"|"stretch", children, id?, opacity?, motion? })
row({ box, gap?, padding?, align?, children, ... })
grid({ box, columns, gap?, columnGap?, rowGap?, padding?, align?, children, ... })
group({ id?, box?, opacity?, motion?, children })
```

- Gaps/padding accept px numbers or `theme.spacing` references. Negative spacing clamps to zero.
- Stack flows children vertically; Row shares remaining width across flexible children; Grid uses equal-width columns, row-wise equal heights and configurable gaps. Compiler computes exact frames and reports `LAYOUT_OVERFLOW` when content exceeds the declared box.
- Layout containers are compile-time structures and flatten to visual nodes. Their ids do not appear in Scene; motion on a layout container is ignored.
- `group` creates a native group in Scene/PPTX. Its children use the same canvas coordinates as surrounding content, including nested layouts/groups. Compiler lays out descendants, derives bounds when `box` is omitted, and converts to native local coordinates.
- Groups animate as a whole. Motion on a child inside a native group is ignored. Shape/image/group-only groups support group opacity; when a descendant is a native table, chart or formula, whole-group opacity is ignored.

## Motion

- Visual nodes accept `motion?: MotionSpec | MotionSpec[]`. Playback order follows author/document traversal.
- Common fields: `start?: "onClick"|"withPrevious"|"afterPrevious"`, `duration?`, `delay?`.
- Effects: `appear`, `fadeIn`, `flyIn` (`from`), `wipe` (`direction`), `zoom`, `pulse` (`scale` >1 ≤4), `grow` (`scale` in [0.01,10], ≠1), `spin` (`degrees` nonzero ≤3600), `fadeOut`, `disappear`, `flyOut` (`to`), `wipeOut` (`direction`), `zoomOut`, `motionPath` (`path` required).
- Edges: top/right/bottom/left; wipe direction: up/right/down/left. Start default onClick; delay 0–600000ms; non-instant duration 1–600000ms.
- `motionPath`: `{origin?: {x,y}, segments: Array<{type:"L",x,y}|{type:"C",c1x,c1y,c2x,c2y,x,y}>}`. Coordinates are slide fractions (x/slide width, y/slide height), absolute magnitude ≤4, maximum 32 segments.
- Invalid effect parameters in authored motion produce diagnostics. Unsupported targets—formulas or objects containing formulas, group descendants, layout containers—are ignored before Scene.

## Icons

`import { libraryIcon, LIBRARY_ICON_NAMES, type LibraryIconName } from "@faslide/sdk/icons"`.

```ts
libraryIcon({ name: LibraryIconName, box?, color?, strokeWidth?, opacity?, id?, motion? }): ShapeSpec
```

Icons are 394 native editable Lucide outline paths with a 24×24 viewBox, default 28×28 box, transparent fill and 2px neutral stroke. Unknown names throw `TypeError`.

## Optional components

`@faslide/components` exports:

- `metricCard({ id?, box?, label, value, detail?, appearance?, fill?, radius?, labelStyle?, valueStyle?, detailStyle?, labelColor?, valueColor?, detailColor? })` → native rounded Shape with editable paragraphs. With no `appearance`, it uses its own neutral surface/stroke baseline. Text uses neutral baseline unless styles/colors are provided.
- `footer({ box?, text, page?, total?, style?, color?, ruleColor? })` → array of nodes to spread into a slide. Default frame is `[72,648,1136,32]`; renders rule, caption text and optional `05 / 12` page label. Explicit styles/colors theme it.

Components never read a deck theme implicitly and accept concrete handles/styles or raw values.
