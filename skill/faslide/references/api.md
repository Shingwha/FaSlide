# FaSlide API Reference

`@faslide/sdk` builds a serializable authoring `Presentation`. Builders are pure functions that return plain data; the compiler validates and normalizes the document once. This reference is normative for authoring types, defaults, semantics, diagnostics, and preview fidelity.

## 1. Authoring model

```ts
// @faslide/sdk
defineTheme, definePresentation, defineSection, defineSlide
paragraph, span, inlineMath
text, shape, rect, roundRect, ellipse, path, presetShape, line, connector, booleanOp
picture, equation, cell, table, chart, group, container

// @faslide/sdk/icons
libraryIcon
```

Every schema object has an explicit `kind`. `definePresentation` sets `schemaVersion: 2`. The output is plain data and survives `JSON.parse(JSON.stringify(presentation))`.

### 1.1 Text is layered

Text belongs to one of four explicit layers. Options never cross layers by accident:

| Layer | What it owns | Where it lives |
|---|---|---|
| Text frame | content, default typography, padding, block alignment and anchor | `Text` node fields; `Shape.textFrame` for shapes |
| Paragraph | inline parts, paragraph style patch, alignment, list, paragraph spacing | `paragraph({...})` in `text` |
| Inline span | run-level typography overrides | `span(text, props)` inside `parts` |
| Style patch | typography fields only | `textStyle` |

`style` always means the owning object's visual appearance: fill, stroke, shadow, glow or radius. `textStyle` always means typography: font, size, weight, line height, spacing, color, decoration. They never swap meanings.

| Option | Standalone `text()` | Shape `textFrame` | `paragraph()` | `style` / `textStyle` |
|---|---|---|---|---|
| `frame` / `size` | top level | - | - | - |
| `text` | top level | `textFrame.text` | `parts` | - |
| typography | `textStyle` | `textFrame.textStyle` | `textStyle` | `textStyle` |
| box appearance | `style` | shape `style` | - | `style` |
| `textAlign` | top level | `textFrame.textAlign` | `textAlign` | not allowed |
| `verticalAnchor` | top level | `textFrame.verticalAnchor` | - | not allowed |
| `padding` | top level | `textFrame.padding` | - | not allowed |
| `autoSize` | top level | `textFrame.autoSize` | - | not allowed |
| `list`, `spaceBefore`, `spaceAfter` | - | - | yes | not allowed |
| `lineHeight` | `textStyle` | `textFrame.textStyle` | `textStyle` | not allowed on spans |

`text()` is a complete text box: `style` can fill it, outline it, round it, and add shadow; `textStyle` controls typography. `roundRect({ style, textFrame })` is the shape-first spelling. Both produce native editable text.

Defaults: `textAlign: "left"`, `verticalAnchor: "top"`, `autoSize: "none"` (fixed frame). A missing anchor is the usual reason a box looks vertically off-center.

`TextAlign` is `"left" | "center" | "right"`, mapped to PowerPoint paragraph alignment `l`, `ctr`, and `r`. Justified and distributed alignment are not implemented yet and those values are rejected. `VerticalAnchor` is `"top" | "middle" | "bottom"`.

### 1.2 Geometry context

```ts
type FrameInput = readonly [number, number, number, number] | { left: number; top: number; width: number; height: number };
type SizeInput = readonly [number, number] | { width: number; height: number };
```

Positioned nodes use `frame`. Direct `Container` children use `size` or omit it for intrinsic sizing. `Group` children use local, non-negative `frame`. A top-level `size` is invalid. `frame` and `size` are mutually exclusive.

### 1.3 Identifiers

- `id` is machine identity: connector anchors (`{ node: "step-a" }`), animation targets, and uniqueness checks.
- `name` is the human-readable label and the PowerPoint object name. Diagnostics show it when present. Morph matching uses names starting with `!!`.
- Unnamed nodes receive deterministic compiler ids such as `page:n12` for that build; do not use generated ids as stable references. Give nodes an explicit `id` when other nodes or animations reference them; add `name` when people need to recognize them in warnings or PowerPoint.

### 1.4 Reuse

Ordinary synchronous TypeScript functions are the only composition and automation layer. They may return nodes, arrays of nodes, slides, or plain data. `false`, `null`, and `undefined` omit items. Functions are evaluated before normalization and are never stored in the document or Scene. There is no component registry, hidden context, or async authoring runtime.

## 2. Values and styles

### 2.1 Drawing values

```ts
type ColorValue = ColorRef | `#${string}`;
interface SolidFill { color: ColorValue; opacity?: number }
interface LinearGradientStop { position: number; color: ColorValue; opacity?: number }
interface LinearGradientFill { kind: "linearGradient"; angle: number; stops: readonly LinearGradientStop[] }
interface RadialGradientFill { kind: "radialGradient"; stops: readonly LinearGradientStop[]; focus?: { x: number; y: number } }
interface PatternFill { kind: "pattern"; pattern: PatternPreset; foreground: ColorValue; background: ColorValue }
type FillValue = ColorValue | SolidFill | LinearGradientFill | RadialGradientFill | PatternFill | "none";

interface StrokeDescriptor { color: ColorValue; width?: StrokeWidthValue; dasharray?: string; opacity?: number; linecap?: "butt" | "round" | "square"; linejoin?: "miter" | "round" | "bevel" }
type StrokeValue = ColorValue | StrokeDescriptor | "none";
interface ShadowDescriptor { color: ColorValue; blur: number; offsetX?: number; offsetY?: number; opacity?: number }
type ShadowValue = ShadowDescriptor | ShadowRef | "none";
interface GlowDescriptor { color: ColorValue; radius: number; opacity?: number }
type GlowValue = GlowDescriptor | "none";
```

Rules: colors are strict `#RRGGBB` or same-theme references; opacity is finite in `[0,1]`; gradients need at least two stops in `[0,1]`; radial `focus` is in `[0,1]`; `dasharray` is an OOXML preset, `"none"`, or numeric dash/gap lengths such as `"8 5"`; `linecap` and `linejoin` map to native DrawingML. Unknown or misplaced keys produce structured diagnostics with hints.

### 2.2 Style references and patches

A style value is either a named style reference (for example `theme.textStyles.quote`) or a patch object. A named reference selects that style outright: its fields replace the typography inherited from the parent layer. A patch object may name a `base` style; omitted fields inherit from that base (or from the current parent), and supplied fields override. `"none"` clears a paintable value. Inside `defineTheme`, token names are bare strings; outside, use theme handles or concrete values.

```ts
interface TextStyleInput {
  base?: TextStyleRef;
  fontFamily?: FontValue;
  fontSize?: number;
  fontWeight?: number | "normal" | "bold";
  fontStyle?: "normal" | "italic";
  lineHeight?: number;
  letterSpacing?: number;
  color?: ColorValue;
  textDecoration?: "none" | "underline" | "line-through";
}
type TextStyleLike = TextStyleInput | TextStyleRef;

interface ShapeStyleInput {
  base?: ShapeStyleRef;
  fill?: FillValue;
  stroke?: StrokeValue;
  boxShadow?: ShadowValue;
  glow?: GlowValue;
  borderRadius?: RadiusValue;
}
type ShapeStyleLike = ShapeStyleInput | ShapeStyleRef;
```

Typography resolves from the neutral baseline through the frame `textStyle`, then the paragraph `textStyle`, then inline spans. At each layer a bare named reference replaces the inherited typography, while a patch merges with its base or parent. For example, use `{ base: theme.textStyles.quote, fontSize: 30 }` when you want `quote` with one override; `textStyle: theme.textStyles.quote` uses `quote` exactly as defined. Inline spans accept only `fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `letterSpacing`, `color`, and `textDecoration`; `lineHeight` is never inline.

Table style patches use `header: { fill?, textStyle? }`, `body: { fill?, textStyle?, stripeFill?, stripeRows? }`, `border`, and `padding`. `ShapeStyleInput` no longer has `padding`: content inset belongs to `textFrame`, cells, containers, or table styles.

## 3. Theme and variables

### 3.1 `defineTheme`

`defineTheme` is the single source for color, typography and style variables. It requires `id`.

```ts
const theme = defineTheme({
  id: "brand",
  name: "Brand",
  colors: { ink: "#14231E", paper: "#F5F4EC", brand: "#1F4A3A", accent: "#B3462F" },
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
  spacing: { gutter: 24 },
  radii: { card: 18 },
  shadows: { soft: { color: "#000000", blur: 24, offsetY: 8, opacity: 0.08 } },
  textStyles: {
    body: { fontFamily: "body", fontSize: 20, lineHeight: 1.6, color: "ink" },
    quote: { base: "body", fontSize: 26, color: "accent" },
  },
  shapeStyles: {
    card: { fill: "paper", stroke: { color: "ink", width: 1, opacity: 0.12 }, borderRadius: "card" },
  },
  tableStyles: { report: { header: { fill: "brand", textStyle: { fontFamily: "heading", color: "paper" } }, body: { fill: "paper", textStyle: "body", stripeFill: { color: "ink", opacity: 0.06 }, stripeRows: true }, border: { color: "ink", width: 1 } } },
  chartStyles: { brand: { palette: ["#1F4A3A", "#B3462F", "#D9A441"], title: { fontSize: 18, color: "ink" } } },
  chartPalettes: { categorical: ["#1F4A3A", "#B3462F", "#D9A441", "#52796F"] },
});
```

`fonts` maps font roles to library family names or local font files; a style's `fontFamily` refers to a key in `fonts` while inside `defineTheme`. The returned handle is frozen and typed from its input: `theme.colors.ink`, `theme.textStyles.quote`, `theme.shapeStyles.card` are non-optional references, and unknown keys are TypeScript errors. Use handles outside `defineTheme`; a handle is `{ $theme, $path }` and must not be spread or cloned into another theme. `theme.definition` is the serialized input.

### 3.2 Token rules

- Inside `defineTheme`, string colors are either `#RRGGBB` or tokens from `theme.colors`; `fonts` values are library family names or `{ file }` local font files; a style's `fontFamily` string names a font role; `base` names a style of the same group. Unknown names are diagnosed with received value and known tokens.
- Outside a theme, use `theme.colors.x`, `theme.textStyles.x` and so on, or literal values. Bare token names are invalid there.
- Color literals belong in one palette module passed as `colors`; never maintain a second parallel palette for nodes. Local style variables are plain objects: `const callout = { base: theme.shapeStyles.card, stroke: { color: theme.colors.accent, width: 2 } } satisfies ShapeStyleInput`.
- Theme-level default styles are patched by same-name definitions: `textStyles.body = { fontSize: 30 }` keeps the default body's font, color and line height. `base` references are order-independent and circular references are reported.
- Derived colors: omitted `accent` follows `primary`; omitted `onAccent` is derived from `accent`; omitted `positive`/`warning`/`danger`/`info` follow the final `background`. Explicit values always win.
- `chartPalettes.categorical` is the default categorical palette for charts; inside `defineTheme` it accepts hex colors or theme color tokens. Precedence: theme default → chart style (`chartStyles.*.palette` or `style.palette`) → instance `pointColors`, `series[].color`, or hierarchy node `color`. The handle has no indexed palette references.

### 3.3 Built-in defaults

| Group | Built-in names |
|---|---|
| `colors` | `background`, `surface`, `text`, `muted`, `primary`, `onPrimary`, `accent`, `onAccent`, `border`, `positive`, `warning`, `danger`, `info` |
| `fonts` | `heading`, `body`, `emphasis`, `mono` |
| `spacing` | `xs`, `sm`, `md`, `lg`, `xl`, `xxl`, `huge` |
| `radii` | `none`, `sm`, `md`, `lg`, `xl`, `pill` |
| `strokeWidths` | `hairline`, `regular`, `strong` |
| `shadows` | `soft`, `lifted` |
| `textStyles` | `display`, `h1`, `h2`, `h3`, `eyebrow`, `lead`, `body`, `small`, `caption`, `metric`, `tableHeader`, `tableBody` |
| `shapeStyles` | `card`, `plain` |

There are no built-in table or chart styles: define and reference them explicitly. Charts without a style use compiler-neutral typography, but still use the theme's default chart palette when provided.

## 4. Text

### 4.1 Text nodes

```ts
interface Text {
  kind: "text";
  frame?: FrameInput;
  size?: SizeInput;
  text: TextContent;
  textStyle?: TextStyleLike;
  padding?: Padding;
  textAlign?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  autoSize?: "none" | "shapeToFitText";
  style?: ShapeStyleLike;
  id?: string;
  name?: string;
  animation?: AnimationSpec | readonly AnimationSpec[];
  opacity?: number;
}
function text(input: Omit<Text, "kind">): Text;
```

```ts
text({
  frame: [72, 520, 656, 78],
  text: "这是一段用于演示文本样式与换行的示例文字。",
  textStyle: { base: theme.textStyles.quote, color: theme.colors.ink },
  textAlign: "left",
  verticalAnchor: "middle",
  padding: 8,
  style: { fill: theme.colors.surface, stroke: { color: theme.colors.border, width: 1 }, borderRadius: 10 },
});
```

`style` is optional box appearance. `textStyle` is typography. With a fixed frame, `verticalAnchor` positions the whole text block; `"middle"` is what vertically centers a quote against a side rule. `"middle"` and `"bottom"` align to the glyphs' visual box so descenders hang naturally, while `"top"` keeps line-box alignment. Defaults are `textAlign: "left"`, `verticalAnchor: "top"`, `autoSize: "none"`.

`autoSize: "none"` measures text and warns on overflow. `autoSize: "shapeToFitText"` grows the box height to fit content. `"textToFitShape"` is not supported and is no longer part of the type. `padding` is content inset; it is not a shape-style field.

### 4.2 Shapes with text

```ts
interface TextFrame {
  text: TextContent;
  textStyle?: TextStyleLike;
  padding?: Padding;
  textAlign?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  autoSize?: "none" | "shapeToFitText";
}

roundRect({
  frame: [88, 160, 520, 220],
  style: { fill: theme.colors.primary, borderRadius: 24 },
  textFrame: {
    text: "Ready to ship",
    textStyle: { base: theme.textStyles.body, color: theme.colors.onPrimary, fontSize: 28 },
    padding: 28,
    textAlign: "center",
    verticalAnchor: "middle",
  },
});
```

A shape has one `style` (fill/stroke/shadow/glow/radius) and an optional `textFrame`. Text options inside `textFrame` are exactly the `Text` fields except `style` and node metadata. For a side accent, draw the rule and text with the same `y` and `height`; center text with `verticalAnchor: "middle"` rather than nudging `y`.

### 4.3 Content, paragraphs and lists

```ts
interface Paragraph {
  kind: "paragraph";
  parts: readonly InlinePart[];
  textStyle?: TextStyleLike;
  textAlign?: TextAlign;
  list?: { type: "bullet" | "number"; level?: number; start?: number };
  spaceBefore?: number;
  spaceAfter?: number;
}
type ParagraphInput = Omit<Paragraph, "kind">;
type TextContent = string | Paragraph | readonly (string | Paragraph)[];
type InlinePart = string | InlineSpan | InlineMath;
function paragraph(input: ParagraphInput): Paragraph;
```

`parts` accepts strings, `span(text, props)`, and `inlineMath(latex)`. `align` is not a paragraph option: use `textAlign`. Lists are native DrawingML lists; `list.level` is `0..8`, numbered `start` is a positive integer. Paragraph spacing (`spaceBefore`, `spaceAfter`) belongs to `paragraph()`. A newline inside a part (`\n`; CRLF is normalized) is a hard line break within the same paragraph and counts toward line measurement and height. Use separate paragraphs for paragraph spacing, lists, or paragraph-level alignment. Leading whitespace at a paragraph start or after a hard break counts toward line width and alignment, matching PowerPoint; spaces at soft wrap points and trailing spaces do not. Kerning follows PowerPoint (legacy-`kern` fonts at 12 pt and above only) and standard ligatures are not applied; `letterSpacing` on centered/right-aligned text is optically compensated so the visible line stays centered or flush right.

```ts
text({
  frame: [88, 160, 1050, 220],
  text: [
    paragraph({
      parts: ["普通文本 ", span("主题色", { color: theme.colors.primary }), " + ", span("粗体", { fontWeight: "bold" }), " + ", inlineMath("a^2+b^2=c^2")],
      textStyle: { base: theme.textStyles.body, fontSize: 28, lineHeight: 1.6 },
      textAlign: "left",
    }),
    paragraph({ parts: ["第一项"], list: { type: "number" }, textStyle: theme.textStyles.body, spaceAfter: 6 }),
  ],
});
```

`span(text, props)` accepts the inline subset `fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `letterSpacing`, `color`, `textDecoration`. Invalid enum values are diagnosed, not ignored.

### 4.4 Equations and inline math

```ts
equation({ frame: [92, 254, 376, 72], latex: "T(n)=2T(n-1)+O(1)", fontSize: 30, color: theme.colors.surface, textAlign: "left" });
span("where "), inlineMath("T(1)=O(1)"), span(" is the base case.");
```

`inlineMath(latex)` is valid only inside a paragraph's `parts`. Block `equation(...)` defaults: `fontSize: 32` (8–200), `color: "text"`, `textAlign: "center"`. Equations export as native OMML using Cambria Math and cannot be animation targets. Formula content does not go through text-font glyph checks.

### 4.5 Fonts and glyphs

- Theme font roles accept one exact library family name (see `faslide fonts list`) or a project-relative `{ file: "assets/fonts/Name.ttf" }`; build is offline, so fetch library fonts explicitly with `faslide fonts fetch <family>`.
- Each font role has Latin and CJK face slots; for library and local fonts both slots currently point to the same face, so one role selects one family. There is no automatic cross-family fallback: a missing glyph is an error. `FONT_MISSING_GLYPH` names the exact missing characters and code points and hints at `inlineMath`/`equation` or a covering font.
- Use `inlineMath()` / `equation()` for mathematical symbols and super/subscripts rather than raw Unicode math characters that a text font may lack. Inline spans may switch families explicitly for a word or phrase.

## 5. Shapes and icons

```ts
type GeometryInput =
  | { kind: "rect" } | { kind: "roundRect" } | { kind: "ellipse" }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: Size; commands: readonly PathCommand[] }
  | { kind: "line"; from: PointInput; to: PointInput; startArrow?: ArrowType; endArrow?: ArrowType }
  | { kind: "connector"; routing?: ConnectorRouting; from: ConnectorAnchorInput; to: ConnectorAnchorInput; startArrow?: ArrowType; endArrow?: ArrowType }
  | { kind: "boolean"; op: BooleanOperation; shapes: readonly Shape[] };

interface Shape {
  kind: "shape";
  frame?: FrameInput;
  size?: SizeInput;
  geometry: GeometryInput;
  style?: ShapeStyleLike;
  textFrame?: TextFrame;
  id?: string;
  name?: string;
  animation?: AnimationSpec | readonly AnimationSpec[];
  opacity?: number;
}
```

Builders:

```ts
shape({ geometry, frame, style, textFrame })
rect({ frame, style, textFrame })
roundRect({ frame, style, textFrame })
ellipse({ frame, style, textFrame })
path({ frame, viewBox, commands, style, textFrame })
presetShape({ preset, frame, adjustments, style, textFrame })  // adjustments are partial overrides
line({ from, to, startArrow?, endArrow?, style? })
connector({ from, to, routing?, startArrow?, endArrow?, style? })
booleanOp({ op, shapes, style, id, name, animation?, opacity? })  // union | subtract | intersect | combine
```

`line` and `connector` derive their frame, direction flips and route in the compiler; do not pass `frame` or `size`. `line` takes points; `connector` accepts points or sibling-shape anchors (see §10). A zero-length line is invalid. `booleanOp` resolves one editable path from shape operands with explicit frames; operands support rect, roundRect, ellipse, preset shape and path geometry. `presetShape` names are exactly those printed by `faslide shapes list`.

Icons:

```ts
import { libraryIcon } from "@faslide/sdk/icons";
libraryIcon({ icon: "house", frame: [104, 220, 96, 96], style: { stroke: { color: theme.colors.primary, width: 2 } } });
// inside a Container:
libraryIcon({ icon: "house", size: { width: 96, height: 96 } });
```

Icons compile to native editable path shapes and follow the same geometry context rules as other nodes. `frame` and `size` are mutually exclusive; `style.stroke` is a color or a `{ color, width? }` descriptor.

## 6. Pictures

```ts
interface Picture {
  kind: "picture";
  src: string;
  frame?: FrameInput;
  size?: SizeInput;
  objectFit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  alt?: string;
  style?: { stroke?: StrokeValue; boxShadow?: ShadowValue; clip?: PictureClip };
  id?: string;
  name?: string;
  animation?: AnimationSpec | readonly AnimationSpec[];
  opacity?: number;
}
type PictureClip =
  | { kind: "ellipse" }
  | { kind: "roundRect"; radius?: RadiusValue }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: Size; commands: readonly PathCommand[] };
```

`picture({ src, frame, objectFit, crop, alt, style })` references an image inside the project root; paths are resolved relative to the deck directory, not the page file. `objectFit: "cover"` fills the frame or clip contour; `contain` fits logos and screenshots. `crop` values are fractions of the source image (`0..1`). Use `style.clip` for native masks; use a picture asset when the artwork itself is the unit. Always supply meaningful `alt` text. SVG input supports a static, self-contained profile; unsupported content is reported as `ASSET_UNSUPPORTED`. Background pictures use the same `src` field under a slide/section/default background.

## 7. Tables

```ts
interface Table {
  kind: "table";
  frame?: FrameInput;
  size?: SizeInput;
  columns: readonly (number | { width?: number; textAlign?: TextAlign })[];
  rows: readonly (readonly (string | CellInput)[])[];
  style?: TableStyleLike;
  headerRows?: number;
  rowHeights?: readonly number[];
  border?: StrokeValue;
  id?: string;
  name?: string;
  animation?: AnimationSpec | readonly AnimationSpec[];
}
interface Cell {
  kind: "cell";
  text: TextContent;
  textStyle?: TextStyleLike;
  textAlign?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  fill?: FillValue;
  colSpan?: number;
  rowSpan?: number;
  borders?: { top?: StrokeValue; right?: StrokeValue; bottom?: StrokeValue; left?: StrokeValue } | "none";
  padding?: Padding;
}
function cell(input: Omit<Cell, "kind">): Cell;
function table(input: Omit<Table, "kind">): Table;
```

`table({ frame, columns, rows, style })` accepts plain strings or `cell({...})` objects in rows. `headerRows` defaults to `1`. Column objects use `textAlign`; cells use `textAlign` and `textStyle`. Merge cells with `colSpan`/`rowSpan`; the compiler diagnoses overlaps and out-of-bounds spans. `rowHeights` are minimum heights and grow with content. Table zebra striping comes from the table style: `body: { stripeFill, stripeRows: true }`; `stripeFill` accepts any fill value (color, opaque color descriptor, gradient, pattern or `"none"`), not a keyword such as `"tint"`. Tables never take whole-object `opacity`; use per-cell fills or a Group.

## 8. Charts

`chart()` accepts the chart spec fields directly. Node fields and spec fields are flat in the authoring source; the compiler builds the normalized spec.

```ts
interface ChartCommon {
  title?: string;
  showLegend?: boolean;
  legendPosition?: "top" | "bottom" | "right";
  showDataLabels?: boolean;
  style?: ChartStyleLike;
}
interface ChartYAxis { title?: string; min?: number; max?: number; numberFormat?: "number" | "percent" | "integer"; }
type ClassicChartSpec = ChartCommon & { yAxis?: ChartYAxis } & (
  | { type: "column" | "bar" | "line" | "area" | "waterfall"; categories: readonly string[]; series: readonly Series[] }
  | { type: "pie" | "doughnut"; categories: readonly string[]; series: readonly [Series]; pointColors?: readonly ColorValue[] }
  | { type: "scatter"; series: readonly XYSeries[] }
  | { type: "bubble"; series: readonly BubbleSeries[] }
  | { type: "radar"; categories: readonly string[]; series: readonly Series[]; radarStyle?: "standard" | "marker" | "filled" }
  | { type: "candlestick"; categories: readonly string[]; series: readonly OHLCSeries[] }
  | { type: "combo"; categories: readonly string[]; series: readonly ComboSeries[] }
);
interface HierarchyChartSpec extends ChartCommon {
  type: "treemap" | "sunburst";
  nodes: readonly HierarchyNode[];
  seriesName?: string;          // ChartEx series/value column name; not the node name
  labelContent?: "category" | "value";
  maxDepth?: number;
}
type Chart = Animated & { kind: "chart"; frame?: FrameInput; size?: SizeInput } & (ClassicChartSpec | HierarchyChartSpec);
```

`chart({ id, name, frame, type, ...specFields })`: `id`/`name` label the node; `seriesName` names a hierarchy chart's value column. `yAxis` (`title`, `min`, `max`, `numberFormat`) is valid on classic charts only; hierarchy charts reject it. Use `pointColors` for circular charts and `series[].color` for an explicit series color; chart colors follow the theme default palette, then a chart style palette (`chartStyles.*.palette` or `style.palette`), then instance colors (`pointColors`, `series[].color`, or hierarchy node `color`). Supported families: column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, waterfall, combo, treemap, sunburst. Charts never take whole-object `opacity`.

Chart data rules:

| Rule | Meaning |
|---|---|
| Scatter / bubble | Use `xValues` and `values`; `categories` is omitted. |
| XY lengths | `xValues.length === values.length`. |
| Bubble lengths | `sizeValues.length === values.length`. |
| Circular colors | `pointColors.length === categories.length`. |
| ChartEx depth | `maxDepth` is a positive integer; deeper nodes roll up into their parent. |

```ts
chart({
  id: "revenue", frame: [88, 180, 620, 320],
  type: "column", title: "示例数据", categories: ["A", "B", "C"],
  series: [{ name: "示例值", values: [12, 18, 22] }],
  style: theme.chartStyles.brand,
  showDataLabels: true,
});
```

The values above are illustrative placeholders.

Chart styles are data-driven through `ChartStyleLike`:

```ts
interface ChartStyleInput {
  base?: ChartStyleRef;
  palette?: readonly ColorValue[];
  fontFamily?: FontValue;
  title?: TextStyleLike;
  label?: TextStyleLike;
  axis?: TextStyleLike;
  legend?: TextStyleLike;
  chartArea?: { fill?: FillValue; stroke?: StrokeValue; boxShadow?: ShadowValue };
  plotArea?: { fill?: FillValue; stroke?: StrokeValue; boxShadow?: ShadowValue };
  grid?: { color?: ColorValue; width?: StrokeWidthValue; dasharray?: string; visible?: boolean };
  axes?: {
    category?: { visible?: boolean; line?: StrokeValue; ticks?: "none" | "outside" | "inside" };
    value?: { visible?: boolean; line?: StrokeValue; ticks?: "none" | "outside" | "inside" };
  };
  series?: {
    fill?: FillValue;
    stroke?: StrokeValue;
    lineWidth?: StrokeWidthValue;
    dasharray?: string;
    gapWidth?: number;
    overlap?: number;
    marker?: { symbol?: "circle" | "square" | "diamond" | "triangle" | "none"; size?: number };
  };
  dataLabels?: {
    position?: "outEnd" | "inEnd" | "center" | "insideBase" | "t";
    showValue?: boolean;
    showCategoryName?: boolean;
    showSeriesName?: boolean;
    showPercent?: boolean;
    showBubbleSize?: boolean;
    numberFormat?: "number" | "percent" | "integer";
  };
}
type ChartStyleLike = ChartStyleInput | ChartStyleRef;
```

Inside `defineTheme`, chart-style palette entries may be theme color tokens or hex colors. Data-label positions are chart-type specific:

| Chart family | Allowed `dataLabels.position` |
|---|---|
| column / bar | `outEnd`, `inEnd`, `center`, `insideBase` |
| line / area / scatter / bubble / radar / candlestick | `t`, `center` |
| pie | `outEnd`, `inEnd`, `center` |
| doughnut | No explicit position; use PowerPoint's default centered labels. |
| combo | Intersection of the positions allowed by every series mark. |
| waterfall | Custom rich-text labels; position is not applied. |

Invalid combinations emit a `CAPABILITY_APPROXIMATION` warning and use the chart default. Unknown style fields or invalid values are diagnosed.

## 9. Layout and composition

```ts
interface Container {
  kind: "container";
  frame?: FrameInput;
  size?: SizeInput;
  id?: string;
  name?: string;
  display: "flex" | "grid";
  flexDirection?: "row" | "column";
  gap?: SpacingValue; rowGap?: SpacingValue; columnGap?: SpacingValue;
  alignItems?: "flex-start" | "flex-end" | "center" | "stretch";
  justifyContent?: "flex-start" | "flex-end" | "center" | "space-between" | "space-around";
  gridTemplateColumns?: string;  // "repeat(<count>, minmax(0, 1fr))"
  padding?: Padding;
  children: AuthorChild;
}
interface Group {
  kind: "group";
  frame?: FrameInput; size?: SizeInput;
  children: AuthorChild;
  id?: string; name?: string; animation?: AnimationSpec | readonly AnimationSpec[]; opacity?: number;
}
type AuthorNode = Text | Shape | Picture | Equation | Table | Chart | Group | Container;
type AuthorChild = AuthorNode | false | null | undefined | readonly AuthorChild[];
```

`Container` is the only layout node. It supports a deterministic Flex/Grid subset: row/column flex, gap/rowGap/columnGap, alignItems, justifyContent, padding, and `gridTemplateColumns: "repeat(n, minmax(0, 1fr))"`. A direct Container child may use `size` or omit it for intrinsic height; it cannot use `frame`. A top-level Container uses `frame`. `Group` children use local non-negative `frame` coordinates; a top-level Group may omit `frame` to derive bounds from children, and a Group that is a direct Container child uses `size`. Groups create one native selectable group; animations target the group, not its children.

Ordinary synchronous functions are the composition layer. Keep them deterministic: no network, file writes, `Date.now()`, `Math.random()`, or hidden global state. Use a seeded PRNG for variation, derive generated ids from stable data keys, and return plain authoring data. Arrays are inlined; `false`, `null` and `undefined` omit items.

## 10. Connectors

`connector({ from, to, routing?, startArrow?, endArrow?, style? })` draws a native connector. Endpoints accept points (`[x, y]` / `{ x, y }`) or shape anchors (`{ node: "step-a", side: "right", site?: n }`). Connectors take no `frame`, `size`, or `textFrame`; the compiler derives the frame, flips, route and native binding.

- `side`: `"top" | "right" | "bottom" | "left"` picks the closest native connection site; defaults are `right` for `from` and `left` for `to`.
- `site`: explicit zero-based native connection-site index in DrawingML `cxnLst` order. `rect`/`roundRect` expose 4 sites (0 top, 1 left, 2 bottom, 3 right); `ellipse` exposes 8 (0 top, 1 upper-left, 2 left, 3 lower-left, 4 bottom, 5 lower-right, 6 right, 7 upper-right). Other preset shapes follow their native site list.
- `routing`: `"straight"` (default), `"elbow"` (vertical-first when `from` is top/bottom), or `"curved"`.
- Node anchors reference a top-level shape `id` on the same slide; give that shape an explicit `id`. Missing targets error with `CONNECTOR_ANCHOR`. Non-preset targets (paths, lines, connectors, groups, tables, charts, pictures) anchor visually at the side midpoint with a `CONNECTOR_UNBOUND` warning; an out-of-range `site` warns and falls back to the side anchor.
- Bound connectors write native start/end connections, so PowerPoint keeps endpoints attached to the chosen sites; moving shapes re-routes elbow/curved connectors natively.

```ts
connector({ from: { node: "step-a", side: "right" }, to: { node: "step-b", side: "left" }, routing: "elbow", endArrow: "triangle", style: { stroke: { color: theme.colors.primary, width: 2 } } });
connector({ from: [120, 600], to: [520, 600] });
```

## 11. Presentation, slides, animation and transitions

```ts
interface Section { kind: "section"; id?: string; title?: string; background?: BackgroundInput; slides: readonly Slide[]; }
interface Slide { kind: "slide"; id?: string; background?: BackgroundInput; notes?: string; transition?: TransitionSpec; children: AuthorChild; }
type BackgroundInput = Exclude<FillValue, "none"> | { src: string; objectFit?: "cover" | "contain"; crop?: { left?: number; top?: number; right?: number; bottom?: number }; opacity?: number };
interface Presentation {
  kind: "presentation"; schemaVersion: 2;
  title: string; theme: ThemeDefinition; size?: Size;
  language?: string; author?: string; subject?: string;
  fontEmbedding?: "none" | "subset" | "full";
  defaults?: { background?: BackgroundInput };
  sections: readonly Section[];
}
```

Use `definePresentation({ title, theme, size?, sections })`, `defineSection({ slides })`, and `defineSlide({ id?, children, background?, notes?, transition? })`. `size` accepts `"16:9"` (1280×720), `"4:3"` (1024×768), or `{ width, height }`. Background precedence: slide → section → presentation defaults → theme background. Slide and section backgrounds accept solid, linear gradient, or image fills only. `fontEmbedding` defaults to `"subset"`.

### Object animation

Animation is inline on eligible nodes: top-level shapes, pictures, tables, charts (including hierarchy charts) and groups. Containers, equations and children inside native groups cannot be individual animation targets. Timing options are shared by every effect:

```ts
interface AnimationTiming {
  start?: "onClick" | "withPrevious" | "afterPrevious";
  delay?: number;
  duration?: number;
  repeat?: number | "untilEndOfSlide";
  autoReverse?: boolean;
  rewind?: boolean;
  easing?: { accel?: number; decel?: number };
}
type FadeAnimation = { effect: "fade" } & AnimationTiming;
```

Timing defaults: `start: "onClick"`, `delay: 0`, `repeat: 1`, `autoReverse: false`, `rewind: false`, easing `0/0`; `duration` defaults to the effect's PowerPoint default.
Effect parameters and defaults:

| effect | gallery | parameters (default) | notes |
|---|---|---|---|
| `appear` | entrance | — | instant |
| `disappear` | exit | — | instant |
| `fade` | entrance / exit | `category?` | |
| `flyIn` | entrance | `from?: top / right / bottom / left` (`bottom`) | |
| `flyOut` | exit | `to?: top / right / bottom / left` (`bottom`) | |
| `floatIn` | entrance | `from?: top / right / bottom / left` (`bottom`) | fade + 10% slide drift |
| `floatOut` | exit | `to?: top / right / bottom / left` (`bottom`) | |
| `split` | entrance / exit | `category?`, `orientation?: horizontal / vertical` (`vertical`), `variant?: in / out` (`in`) | |
| `wipe` | entrance / exit | `category?`, `from?: top / right / bottom / left` (`bottom`) | |
| `wheel` | entrance / exit | `category?`, `spokes?: 1..8` (`1`) | |
| `zoom` | entrance / exit | `category?` | |
| `pulse` | emphasis | `scale?: 1..4` (`1.08`) | always auto-reverses |
| `teeter` | emphasis | `degrees?: 0 < d ≤ 30` (`4`) | always auto-reverses |
| `spin` | emphasis | `degrees?: ±3600, not 0` (`360`) | positive rotates clockwise |
| `growShrink` | emphasis | `scale?: 0.01..10, not 1` (`1.5`) | 1.5 grows to 150% |
| `transparency` | emphasis | `transparency?: 0..1` (`0.5`) | fades to that transparency |
| `fillColor` | emphasis | `color: ColorValue` (required) | shape targets only |
| `fontColor` | emphasis | `color: ColorValue` (required) | text shape targets only |
| `blink` | emphasis | — | discrete visibility toggle |
| `motionPath` | path | `path: MotionPathInput`, `rotateAlongPath?: boolean` (`false`) | |

- Presets PowerPoint names identically in the entrance and exit galleries (`fade`, `split`, `wipe`, `wheel`, `zoom`) pick the gallery with `category: "entrance" | "exit"` (default `entrance`). Every other effect implies its gallery and rejects `category`.
- Instant effects (`appear`, `disappear`) accept only `start` and `delay`. `pulse` and `teeter` auto-reverse and reject `autoReverse`.
- `fillColor` targets shapes; `fontColor` targets text shapes.

`motionPath` coordinates are logical pixel offsets from the node's layout position. Custom paths take `L` (line) and `C` (cubic Bezier) segments:

```ts
type MotionPoint = { x: number; y: number };
type MotionPathSegment =
  | { type: "L"; x: number; y: number }
  | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number };
type MotionPathInput =
  | { type: "custom"; origin?: MotionPoint; segments: readonly MotionPathSegment[] }
  | { type: "line"; direction: "up" | "right" | "down" | "left"; distance: number }
  | { type: "arc"; width: number; height: number; direction?: "clockwise" | "counterclockwise" }
  | { type: "turn"; direction: "up" | "right" | "down" | "left"; turn?: "left" | "right"; distance: number }
  | { type: "circle"; radius: number; startAngle?: number; sweep?: number };
```

```ts
rect({ frame: [88, 180, 120, 120], style: { fill: theme.colors.primary }, animation: { effect: "fade", duration: 400 } });
roundRect({ frame: [240, 180, 320, 120], style: theme.shapeStyles.card, textFrame: { text: "Fly in", textStyle: theme.textStyles.body }, animation: { effect: "flyIn", from: "bottom", duration: 500, delay: 100 } });
```

### Slide transitions

`transition: { effect: "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom" | "morph", duration?, advanceAfter?, by? }`. Defaults: 500 ms (morph 2000 ms); `advanceAfter` is ms. `by` is `"object" | "word" | "character"` (default `"object"`) and applies only to `morph`; other transitions reject it. `morph` writes the Office 2015 morph extension with a fade fallback and requires PowerPoint 2019+; adjacent slides interpolate shapes whose `name` starts with `!!` (for example `{ id: "core", name: "!!core" }`).

## 12. Build, diagnostics and preview fidelity

### API and CLI

```ts
// @faslide/compiler
declare function compileDeck(presentation: Presentation, options?: { assets?: AssetTable; fonts?: FontRegistry; allowFontDownload?: boolean }): Promise<Compilation>;
declare function compileProject(entry: string, options?: { assets?: AssetTable; allowFontDownload?: boolean }): Promise<Compilation>;

// @faslide/build
declare function buildProject(entry: string, options?: { output?: string; deterministic?: boolean; allowFontDownload?: boolean }): Promise<BuildResult>;
declare function checkProject(entry: string, options?: { allowFontDownload?: boolean }): Promise<CheckResult>;

// @faslide/pptx
declare function writePptx(compilation: PptxCompilation, options?: { deterministic?: boolean }): Promise<{ bytes: Uint8Array; fontEmbedding: FontEmbeddingReport }>;
```

These are library APIs for tooling and maintainers, not imports available inside a normal deck project: the packaged runtime ships `@faslide/sdk`, `@faslide/core`, and `@faslide/contracts`. `compileProject` loads the project and fonts itself, so it accepts `assets` and `allowFontDownload` (not `fonts`); `writePptx` takes a `PptxCompilation` with a loaded `FontRegistry`.

```text
faslide build <deck-folder|deck.ts> [-o out.pptx] [--json]
faslide check <deck-folder|deck.ts> [--json]
faslide render <deck-folder|deck.ts> [--out dir] [--name stem] [--pages 1,3] [--scale n] [--browser path] [--json]
```

`build` validates first and writes atomically; errors block output and leave an existing file untouched. Default output is `<deck-folder>/<deck-folder-name>.pptx` for a folder entry and `<root>/<stem>.pptx` for a file entry (`deck.ts`/`index.ts` use the folder name). `check` compiles without writing. `--json` prints machine-readable results for build/check/render: `{ ok, diagnostics, ... }` (`build` adds `outputPath`, byte length, capabilities and font embedding; `check` adds capabilities; `render` adds prefix and files). Validation and render failures are also reported as JSON with `{ ok: false, diagnostics }` and a non-zero exit code. Build warnings do not change the exit code; errors do. `capabilities` is a structured list of capability usages: each item carries its support level and, when relevant, `minimumPowerPoint` and `fallback` (plus page/node identity). It is compatibility data for tooling, not a feature count or score; human-readable `build` output does not print a capability count.

`render` compiles the same Scene through the web renderer in headless Chrome/Edge/Chromium and writes one PNG per page to `<deck>/render/<prefix>-01.png`, `-02.png`, ...; the default prefix is the same deck stem as `build`, `--name` overrides it, and `--pages` accepts one-based page numbers. A full render removes stale PNGs for that prefix; a partial render removes only PNGs past the current page count.

### Diagnostics

Every diagnostic is structured data:

```ts
interface Diagnostic {
  code: string;
  severity: "error" | "warning" | "info";
  message: string;
  phase?: "authoring" | "compile" | "render" | "build";
  locator?: {
    slideId?: string;           // authored or generated slide id
    slideNumber?: number;       // one-based slide number across the deck
    sectionId?: string;
    sectionSlideIndex?: number; // zero-based slide index within its section
    path?: string;              // authoring path, e.g. presentation.sections[main].slides[0].children[2].textStyle.verticalAnchor
    nodeId?: string;            // explicit or generated id
    nodeOrder?: number;         // depth-first order of the node within its slide
    name?: string;              // authored node name
    source?: { file: string; line: number; column: number; symbol?: string };
  };
  received?: ReceivedValue; // JSON-safe tagged value; undefined is explicit
  expected?: string;
  hint?: string;
  details?: Record<string, unknown>;
}
```

CLI text output prints the code, message, locator (slide number, slide id, authoring path, name, node id), then `expected`, `received`, and `hint` lines when present. For example:

```text
✗ UNKNOWN_OPTION: Unknown option "spaceAfter" in presentation.sections[main].slides[0].children[0].textStyle. Supported options: ... [slide 1 · page · presentation.sections[main].slides[0].children[0].textStyle · node page:n0]
  hint: Paragraph spacing is a paragraph option: pass it to paragraph({ spaceAfter: ... }).
```

Authoring diagnostics point at the author's own keys (`textStyle`, not a lowered `textFrame`); compile diagnostics (layout, fonts, connectors) carry the node's authored path, name, id and slide position. A node name is shown when present; unnamed nodes use the path and generated id. `id` is stable only when authored; use explicit ids for references and animations. `--json` contains every field above.

### Diagnostic codes

| Code | Meaning / typical fix |
|---|---|
| `UNKNOWN_OPTION` | Field is not part of the current object; read the hint for where it belongs. |
| `VALUE_INVALID` | Wrong type, range, enum or color; `received`/`expected` show what to change. |
| `DOC_INVALID` | Invalid document structure or missing required value. |
| `DOC_MISSING_FRAME` | Node has no geometry where one is required. |
| `DOC_DUPLICATE_ID` | Section, slide or node id collision. |
| `GROUP_COORDINATE_INVALID` | Group child has negative local coordinates. |
| `LAYOUT_OVERFLOW` | Warning: measured text/container/table content may exceed its frame. |
| `THEME_INVALID` | Invalid theme definition, token/style name, or missing id. |
| `THEME_INVALID_COLOR` | Theme color token is not strict `#RRGGBB`. |
| `THEME_UNKNOWN_FONT` | Font role/family cannot be resolved. |
| `THEME_UNKNOWN_ROLE` | Unknown color/style token reference; hint lists known colors where applicable. |
| `THEME_UNKNOWN_TYPE` | Unknown text style role. |
| `THEME_UNKNOWN_MARK` | Unknown inline text mark. |
| `THEME_UNKNOWN_SCHEME` | Unknown color scheme. |
| `THEME_UNKNOWN_SHADOW` | Unknown shadow token. |
| `THEME_REFERENCE_FOREIGN` | Theme handle belongs to another theme id. |
| `FONT_MISSING` | A required font face is not loaded; fetch or provide the file. |
| `FONT_MISSING_GLYPH` | Font lacks specific characters; message lists them with code points. |
| `ASSET_MISSING` / `ASSET_UNSUPPORTED` | Image/font asset missing or unsupported. |
| `FORMULA_INVALID` | LaTeX could not be parsed. |
| `CHART_INVALID_DATA` / `CHART_UNSUPPORTED_TYPE` | Chart data malformed or family unsupported. |
| `TABLE_INVALID_STRUCTURE` | Table dimensions or merges are invalid. |
| `LIST_INVALID_KIND` / `LIST_INVALID_LEVEL` / `LIST_INVALID_START` | Invalid list options. |
| `OPACITY_UNSUPPORTED` | Target cannot carry opacity. |
| `MOTION_TARGET_UNSUPPORTED` / `MOTION_TARGET_MISSING` | Animation target is ineligible or absent. |
| `MOTION_INVALID` / `MOTION_EFFECT_UNSUPPORTED` / `MOTION_PARAM_INVALID` | Animation metadata/effect/parameter invalid. |
| `TRANSITION_UNSUPPORTED` / `TRANSITION_PARAM_INVALID` | Slide transition invalid. |
| `CAPABILITY_UNSUPPORTED` / `CAPABILITY_APPROXIMATION` / `CAPABILITY_VERSION` | Feature support level or target-version requirement. |
| `CONNECTOR_ANCHOR` / `CONNECTOR_UNBOUND` | Connector target missing or not natively bindable. |
| `BUILD_FAILED` / `CHECK_FAILED` / `RENDER_FAILED` / `OUTPUT_WRITE_FAILED` | Project load/build/check/render/output failure. |
| `PREVIEW_APPROXIMATION` | Warning (render only): page uses preview approximations; see below. |

### Preview fidelity

`render` matches PowerPoint for layout and paint, except for a registered set of approximations. Those pages get one aggregated `PREVIEW_APPROXIMATION` warning (full details stay in `--json`):

| Feature | Preview approximation |
|---|---|
| `chart layout` | PowerPoint auto-scales axes and lays out plot area, legend and labels; preview uses its own layout. |
| `ChartEx layout` | Treemap/sunburst layout is native ChartEx in PowerPoint. |
| `equation typography` | Browser MathML vs PowerPoint OMML / Cambria Math. |
| `pattern fill` | 8×8 tile approximation of OOXML preset patterns. |
| `glow` | SVG blur approximation of DrawingML glow. |
| `off-center radial gradient` | SVG interpolates circle centres; PowerPoint projects focus radially. |

`build` never emits `PREVIEW_APPROXIMATION`; the exported PPTX is always native and is the reference when preview and export differ.

One additional authored-data difference is not a rendering approximation: leading whitespace at the start of each measured line is ignored by layout and the web preview, while native PPTX preserves authored whitespace in its logical runs. Do not use leading spaces for indentation; see §4.3.
