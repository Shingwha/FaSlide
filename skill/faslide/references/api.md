# FaSlide API Reference

`@faslide/sdk` creates a serializable authoring schema. Builders are thin helpers; the compiler validates and normalizes the schema once.

## 1. Runtime exports

```ts
// @faslide/sdk
Theme, Presentation, Section, Slide
paragraph, span, inlineMath
text, shape, rect, roundRect, ellipse, path, presetShape, line, connector, boolean
picture, equation, cell, table, chart, group, container

// @faslide/sdk/icons
libraryIcon
```

Every schema object has an explicit `kind`. A presentation also has `schemaVersion: 1`.

```ts
const presentation = Presentation({ ... });
const restored = JSON.parse(JSON.stringify(presentation));
compileDeck(restored);
```

## 2. Theme references and basic values

```ts
interface ThemeRef<Path extends string = string> {
  readonly $theme: string;
  readonly $path: Path;
}

type ColorValue = `#${string}` | ThemeRef;
type FontValue = ThemeRef;
type SpacingValue = number | ThemeRef;
type RadiusValue = number | ThemeRef;
type StrokeWidthValue = number | ThemeRef;
```

Builder access:

```ts
theme.colors.primary;   // { $theme: "brand", $path: "colors.primary" }
theme.fonts.heading;    // { $theme: "brand", $path: "fonts.heading" }
theme.textStyles.title; // { $theme: "brand", $path: "textStyles.title" }
```

Bare token names are valid only inside `Theme(...)`. Outside the theme, use literal values or theme references.

### 2.1 Core data types

```ts
interface Rect { left: number; top: number; width: number; height: number }
type FrameInput = readonly [number, number, number, number] | Rect;
interface Size { width: number; height: number }
interface Point { x: number; y: number }
type PointInput = readonly [number, number] | Point;
type TextAlign = "start" | "center" | "end" | "justify";
type VerticalAnchor = "top" | "middle" | "bottom";
type ArrowType = "none" | "triangle" | "stealth" | "diamond" | "oval";
type PaddingSide = { top?: SpacingValue; right?: SpacingValue; bottom?: SpacingValue; left?: SpacingValue };
type Padding = SpacingValue | PaddingSide;
```

Positioned nodes use `frame`. Direct `Container` children use `size`. `frame` and `size` are mutually exclusive.

Geometry is context-dependent:

| Context | Allowed geometry |
|---|---|
| Slide-level node | `frame` |
| Direct `Container` child | `size`, or omit it for intrinsic sizing |
| `Group` child | local `frame` |
| Top-level `Group` | `frame`, or omit it to derive bounds |
| Nested `Container` | `size` when it is a Container child |

`size` must contain positive finite `width` and `height`. Top-level `size` is invalid because it has no position semantics.

## 3. Drawing values

```ts
interface SolidFill { color: ColorValue; opacity?: number }
interface LinearGradientStop { position: number; color: ColorValue; opacity?: number }
interface LinearGradientFill {
  kind: "linearGradient";
  angle: number;
  stops: readonly LinearGradientStop[];
}
interface RadialGradientFill {
  kind: "radialGradient";
  stops: readonly LinearGradientStop[];
  focus?: { x: number; y: number };  // 0..1, defaults to the center
}
interface PatternFill {
  kind: "pattern";
  pattern: PatternPreset;             // 54 OOXML presets, e.g. "pct20", "diagCross", "horzBrick"
  foreground: ColorValue;
  background: ColorValue;
}
type FillValue = ColorValue | SolidFill | LinearGradientFill | RadialGradientFill | PatternFill | "none";

interface StrokeDescriptor {
  color: ColorValue;
  width?: StrokeWidthValue;
  dasharray?: string;
  opacity?: number;
  linecap?: "butt" | "round" | "square";
  linejoin?: "miter" | "round" | "bevel";
}
type StrokeValue = ColorValue | StrokeDescriptor | "none";

interface ShadowDescriptor {
  color: ColorValue;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}
type ShadowValue = ShadowDescriptor | ThemeRef | "none";

interface GlowDescriptor {
  color: ColorValue;
  radius: number;
  opacity?: number;
}
type GlowValue = GlowDescriptor | "none";
```

Rules:

- Colors are strict `#RRGGBB` or same-theme references.
- Opacity is finite in `[0,1]`.
- Gradients require at least two stops with positions in `[0,1]`.
- Radial gradients use `focus` inside `[0,1]` on both axes; patterns use the 54 OOXML preset names (`pct5` … `zigZag`).
- `glow` is a shape-style effect; the browser preview approximates it with an SVG blur/merge filter and `render` reports `PREVIEW_APPROXIMATION`.
- Slide and section backgrounds accept solid, linear gradient, or image fills only.
- `dasharray` accepts an OOXML preset, `"none"`, or numeric dash/gap lengths such as `"8 5"`; the writer emits `a:prstDash` or `a:custDash`.
- `linecap` and `linejoin` map to native DrawingML line caps and joins.
- `undefined` inherits; `"none"` clears the value.
- Unknown keys diagnose `UNKNOWN_OPTION`.

## 4. Theme

```ts
interface ThemeDefinition {
  kind: "theme";
  id: string;
  name?: string;
  colors?: Record<string, `#${string}`>;
  fonts?: Record<string, string | { file: string }>;
  spacing?: Record<string, number>;
  radii?: Record<string, number>;
  strokeWidths?: Record<string, number>;
  shadows?: Record<string, ShadowTokenInput>;
  chartPalettes?: { categorical?: readonly `#${string}`[] };
  textStyles?: Record<string, ThemeTextStyleInput>;
  shapeStyles?: Record<string, ThemeShapeStyleInput>;
  tableStyles?: Record<string, ThemeTableStyleInput>;
  chartStyles?: Record<string, ThemeChartStyleInput>;
}

type ThemeInput = Omit<ThemeDefinition, "kind" | "id"> & { id?: string };
function Theme(input: ThemeInput): Theme;

interface Theme {
  readonly kind: "theme";
  readonly id: string;
  readonly definition: ThemeDefinition;
  readonly colors: Readonly<Record<string, ThemeRef>>;
  readonly fonts: Readonly<Record<string, ThemeRef>>;
  readonly spacing: Readonly<Record<string, ThemeRef>>;
  readonly radii: Readonly<Record<string, ThemeRef>>;
  readonly strokeWidths: Readonly<Record<string, ThemeRef>>;
  readonly shadows: Readonly<Record<string, ThemeRef>>;
  readonly textStyles: Readonly<Record<string, ThemeRef>>;
  readonly shapeStyles: Readonly<Record<string, ThemeRef>>;
  readonly tableStyles: Readonly<Record<string, ThemeRef>>;
  readonly chartStyles: Readonly<Record<string, ThemeRef>>;
}
```

Theme configuration is partial. Missing values use centralized defaults.

### 4.1 Theme input mirrors

These types are used only inside `Theme(...)`. Bare strings name tokens in the current theme.

```ts
type ThemeColorValue = string; // #RRGGBB or a color token name
type ThemePaddingSide = Partial<Record<"top" | "right" | "bottom" | "left", SpacingValue | string>>;
type ThemePadding = SpacingValue | string | ThemePaddingSide;

interface ThemeTextStyleInput {
  base?: string | ThemeRef;
  fontFamily?: string | FontRef;
  fontSize?: number;
  fontWeight?: number | "normal" | "bold";
  fontStyle?: "normal" | "italic";
  lineHeight?: number;
  letterSpacing?: number;
  color?: ThemeColorValue;
  textDecoration?: "none" | "underline" | "line-through";
}

interface ThemeShapeStyleInput {
  base?: string | ThemeRef;
  fill?: ThemeFillValue;
  stroke?: ThemeStrokeValue;
  boxShadow?: ThemeShadowValue;
  borderRadius?: RadiusValue | string;
  padding?: ThemePadding;
}

interface ThemeTableStyleInput {
  base?: string | ThemeRef;
  header?: { fill?: ThemeFillValue; text?: ThemeTextStyleLike };
  body?: { fill?: ThemeFillValue; text?: ThemeTextStyleLike; stripeFill?: ThemeFillValue; stripeRows?: boolean };
  border?: ThemeStrokeValue;
  padding?: ThemePadding;
}

interface ThemeChartStyleInput {
  base?: string | ThemeRef;
  palette?: readonly ThemeColorValue[];
  fontFamily?: string | FontRef;
  title?: ThemeTextStyleLike;
  label?: ThemeTextStyleLike;
  axis?: ThemeTextStyleLike;
  legend?: ThemeTextStyleLike;
  chartArea?: { fill?: ThemeFillValue; stroke?: ThemeStrokeValue; boxShadow?: ThemeShadowValue };
  plotArea?: { fill?: ThemeFillValue; stroke?: ThemeStrokeValue; boxShadow?: ThemeShadowValue };
  grid?: { color?: ThemeColorValue; width?: StrokeWidthValue | string; dasharray?: string; visible?: boolean };
  axes?: {
    category?: { visible?: boolean; line?: ThemeStrokeValue; ticks?: "none" | "outside" | "inside" };
    value?: { visible?: boolean; line?: ThemeStrokeValue; ticks?: "none" | "outside" | "inside" };
  };
  series?: {
    fill?: ThemeFillValue;
    stroke?: ThemeStrokeValue;
    lineWidth?: StrokeWidthValue | string;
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

type ThemeTextStyleLike = ThemeTextStyleInput | ThemeRef | string;
type ThemeFillValue = ThemeColorValue | { color: ThemeColorValue; opacity?: number } | {
  kind: "linearGradient";
  angle: number;
  stops: readonly { position: number; color: ThemeColorValue; opacity?: number }[];
} | "none";
type ThemeStrokeValue = ThemeColorValue | {
  color: ThemeColorValue;
  width?: StrokeWidthValue | string;
  dasharray?: string;
  opacity?: number;
  linecap?: "butt" | "round" | "square";
  linejoin?: "miter" | "round" | "bevel";
} | "none";
type ThemeShadowValue = {
  color: ThemeColorValue;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
} | ThemeRef | string | "none";
interface ShadowTokenInput {
  color: ThemeColorValue;
  blur: number;
  offsetX?: number;
  offsetY?: number;
  opacity?: number;
}
```

Fonts:

- Built-in fonts use exact canonical family names from `faslide fonts list`.
- Local fonts use `{ file: "assets/fonts/Name.ttf" }`.
- The compiler reads the local family from the font bytes.

### 4.2 Chart style constraints

Chart styles use the same patch model as text and shape styles. The following constraints apply to both `ThemeChartStyleInput` and `ChartStyleInput`:

| Field | Supported values |
|---|---|
| `grid.width`, `series.lineWidth` | Stroke widths or same-theme stroke-width tokens |
| `grid.dasharray`, `series.dasharray`, chart stroke `dasharray` | OOXML preset, `"none"`, or numeric dash/gap lengths such as `"8 5"` |
| `series.gapWidth` | `0..500` |
| `series.overlap` | `-100..100` |
| `series.marker.size` | `2..72` |
| `axes.*.ticks` | `"none"`, `"outside"`, `"inside"` |
| chart stroke `linecap` | `"butt"`, `"round"`, `"square"` |
| chart stroke `linejoin` | `"miter"`, `"round"`, `"bevel"` |

Dash presets: `solid`, `dot`, `dash`, `lgDash`, `dashDot`, `lgDashDot`, `lgDashDotDot`, `sysDot`, `sysDash`, `sysDashDot`, `sysDashDotDot`. Numeric dasharrays must contain an even number of non-negative dash/gap lengths.

## 5. Text styles

```ts
interface TextStyleInput {
  base?: ThemeRef;
  fontFamily?: FontValue;
  fontSize?: number;
  fontWeight?: number | "normal" | "bold";
  fontStyle?: "normal" | "italic";
  lineHeight?: number;
  letterSpacing?: number;
  color?: ColorValue;
  textDecoration?: "none" | "underline" | "line-through";
}
type TextStyleLike = TextStyleInput | ThemeRef;
```

`fontWeight: "bold"` exports native bold. `textDecoration: "line-through"` exports native strike formatting.

All styles are patches. `base` selects a named style; remaining fields override it.

```ts
text({
  frame: [88, 148, 1000, 170],
  text: "Launch Review",
  style: {
    base: theme.textStyles.title,
    fontSize: 60,
    color: theme.colors.accent,
  },
});
```

Cascade order:

1. neutral baseline;
2. `base` style, when provided;
3. explicit patch fields;
4. paragraph patch;
5. inline span overrides.

Inline spans use a run-level subset of text styles:

```ts
type InlineTextStyle = Pick<
  TextStyleInput,
  "fontFamily" | "fontSize" | "fontWeight" | "fontStyle" | "letterSpacing" | "color" | "textDecoration"
>;
```

`lineHeight` remains paragraph-level. Inline `fontSize`, `fontWeight`, and `letterSpacing` export as native run properties.

## 6. Text content and lists

```ts
interface Paragraph {
  kind: "paragraph";
  parts: readonly InlinePart[];
  style?: TextStyleLike;
  align?: TextAlign;
  list?: {
    type: "bullet" | "number";
    level?: number;
    start?: number;
  };
  spaceBefore?: number;
  spaceAfter?: number;
}

type TextContent = string | Paragraph | readonly (string | Paragraph)[];
```

Builders:

```ts
paragraph({ parts, list: { type: "number" } })
span("emphasis", { color: theme.colors.accent })
inlineMath("a^2+b^2=c^2")
```

Native lists contain only authored content. One logical paragraph exports as one native DrawingML paragraph; PowerPoint performs wrapping.

## 7. Shapes and text frames

```ts
type PathCommand =
  | { type: "M" | "L"; x: number; y: number }
  | { type: "Q"; cx: number; cy: number; x: number; y: number }
  | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  | { type: "Z" };

type GeometryInput =
  | { kind: "rect" }
  | { kind: "roundRect" }
  | { kind: "ellipse" }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: Size; commands: readonly PathCommand[] }
  | { kind: "line"; flipH?: boolean; flipV?: boolean; startArrow?: ArrowType; endArrow?: ArrowType }
  | { kind: "connector"; routing?: "straight" | "elbow" | "curved"; from: ConnectorAnchor; to: ConnectorAnchor; startArrow?: ArrowType; endArrow?: ArrowType }
  | { kind: "boolean"; op: BooleanOperation; shapes: readonly Shape[] };

type ConnectorAnchor =
  | readonly [number, number]
  | { x: number; y: number }
  | {
      node: string;
      /** Cardinal side; defaults to "right" for from and "left" for to. */
      side?: "top" | "right" | "bottom" | "left";
      /** Explicit native connection-site index (see §8 Connectors). */
      site?: number;
    };

interface Shape {
  kind: "shape";
  frame?: Rect;
  size?: Size;
  geometry: GeometryInput;
  style?: ShapeStyleLike;
  textFrame?: TextFrame;
  id?: string;
  name?: string;
  animation?: AnimationSpec | readonly AnimationSpec[];
  opacity?: number;
}

interface TextFrame {
  text: TextContent;
  style?: TextStyleLike;
  padding?: Padding;
  textAlign?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  autoSize?: "none" | "shapeToFitText";
}
```

`ShapeStyleInput`:

```ts
interface ShapeStyleInput {
  base?: ThemeRef;
  fill?: FillValue;
  stroke?: StrokeValue;
  boxShadow?: ShadowValue;
  glow?: GlowValue;
  borderRadius?: RadiusValue;
  padding?: Padding;
}
type ShapeStyleLike = ShapeStyleInput | ThemeRef;
```

Builders:

```ts
shape({ geometry, frame, style, textFrame })
rect({ frame, style })
roundRect({ frame, style })
ellipse({ frame, style })
path({ frame, viewBox, commands, style })
presetShape({ name, frame, adjustments, style, textFrame })
line({ from, to, startArrow?, endArrow?, style? })
connector({ from, to, routing?, startArrow?, endArrow?, style? })
```

`line` is a straight free line; the compiler derives its frame and direction flips. Use `style.stroke` for the line stroke.

`connector` draws a bound native connector; anchors, connection sites, routing, and fallbacks are documented in §8 Connectors.

Boolean helper — `boolean({ op, shapes })` returns a plain authoring geometry; the compiler resolves it into one editable path shape. Operands must be shape nodes with explicit `frame` and `rect`, `roundRect`, `ellipse`, `preset`, or `path` geometry (curves and preset outlines are flattened; holes keep opposite winding; invalid operands report `VALUE_INVALID`). The resulting frame is computed from the operands:

```ts
boolean({
  op: "subtract",            // union | subtract | intersect | combine
  shapes: [rect({ frame: [0, 0, 400, 300] }), ellipse({ frame: [200, 100, 300, 300] })],
  style: { fill: "#111827" }, // defaults to the first shape's style
  id: "cutout",
})
```

Preset `adjustments` are partial overrides: omitted guides inherit the preset's official defaults, and values are rounded to integers. When any adjustment is authored, the generated OOXML contains the complete guide set in canonical order so PowerPoint accepts the geometry; when none are authored, `a:avLst` stays empty.

Icons:

```ts
import { libraryIcon } from "@faslide/sdk/icons";

libraryIcon({
  icon: "house",
  frame: [104, 220, 96, 96],
  style: { stroke: { color: theme.colors.primary, width: 2 } },
});

// Inside a Container:
libraryIcon({ icon: "house", size: { width: 96, height: 96 } });
```

Icons compile to native editable path geometry. They follow the same geometry context rules as other nodes and do not implicit-default to `28×28`.

## 8. Connectors

`connector({ from, to, routing?, startArrow?, endArrow?, style? })` draws a native connector line. Endpoints accept points (`[x, y]` / `{ x, y }`) or shape anchors (`{ node: "box-a", side: "right" }`). Connectors take no `frame`; the compiler derives the frame, direction flips, and route from the two endpoints.

### Native binding

A node anchor picks a native connection site on a top-level shape of the same slide:

- `side` — `"top" | "right" | "bottom" | "left"`. Picks the native site whose direction best matches the side. Defaults: `right` for `from`, `left` for `to`.
- `site` — an explicit native connection-site index (0-based), in the preset's DrawingML `cxnLst` order.

**Connection sites.** Every top-level preset shape exposes its native connection sites, resolved from ECMA-376 `cxnLst` and evaluated with the shape's adjustments and frame proportions (guides that use `min(w, h)` or `max(w, h)` follow the shape's aspect ratio). `side` matches the native connection angle first and uses the site's position relative to the centre as a tie-breaker. `rect` and `roundRect` have 4 sites (`0` top, `1` left, `2` bottom, `3` right); `ellipse` has 8 (the four cardinals plus the four 45° points: `0` top, `1` upper-left, `2` left, `3` lower-left, `4` bottom, `5` lower-right, `6` right, `7` upper-right). Other presets follow their native site list — `flowChartProcess` mirrors `rect`, `star5` has 5 sites, and `chartPlus` / `chartStar` / `chartX` / `funnel` have none. The diagonal ellipse sites sit at 45° (relative position `0.5 - √2/4 ≈ 0.1464`), so `side: "left"` on an ellipse binds site `2`, not site `1`.

```ts
connector({ from: { node: "step-a", side: "right" }, to: { node: "step-b", side: "left" }, routing: "elbow", endArrow: "triangle", style: { stroke: { color: "#111827", width: 2 } } })
connector({ from: { node: "oval", side: "bottom" }, to: { node: "card", side: "top" }, routing: "elbow" })  // oval bottom = site 4, card top = site 0
connector({ from: { node: "oval", site: 7 }, to: { node: "card", side: "left" }, routing: "curved" })      // oval upper-right 45° site
connector({ from: [120, 300], to: [520, 300] })                                                            // free points, no binding
```

**Routing.** `straight` writes `straightConnector1`; `elbow` writes `bentConnector3` (vertical-first when the `from` side is top/bottom); `curved` writes `curvedConnector3`. The compiler resolves the route points into Scene (`route`), and the browser preview paints those points. The stroke defaults to 1px `#111827`; set `style.stroke` and `startArrow` / `endArrow` on the connector.

**Binding.** Bound connectors write `a:stCxn` / `a:endCxn` with the target shape id and the resolved site index, so PowerPoint keeps both endpoints glued to those sites. Moving shapes in PowerPoint re-routes the connector natively (an elbow may switch to another bend count when the simple route becomes impossible); endpoints stay on the chosen sites.

**Fallbacks.** Top-level `rect`, `roundRect`, `ellipse`, and `preset` shapes expose native connection sites. Other targets (paths, lines, connectors, groups, tables, charts, pictures) anchor visually at the side midpoint with a `CONNECTOR_UNBOUND` warning. An explicit `site` outside the shape's site list also warns and falls back to the side anchor. Missing nodes error with `CONNECTOR_ANCHOR`.

## 9. Pictures and equations

```ts
interface Picture {
  kind: "picture";
  src: string;
  frame?: Rect;
  size?: Size;
  objectFit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  alt?: string;
  style?: {
    stroke?: StrokeValue;
    boxShadow?: ShadowValue;
    clip?: PictureClip;
  };
}

type PictureClip =
  | { kind: "ellipse" }
  | { kind: "roundRect"; radius?: RadiusValue }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox: Size; commands: readonly PathCommand[] };

interface Equation {
  kind: "equation";
  latex: string;
  frame?: Rect;
  size?: Size;
  fontSize?: number;
  color?: ColorValue;
  textAlign?: TextAlign;
  opacity?: number;
}
```

Pictures accept PNG, JPEG, GIF, and static SVG files. `style.clip` masks the picture with native geometry (`ellipse`, `roundRect`, any of the 177 presets, or a custom path); the mask and any stroke outline share the same contour in PowerPoint and the browser preview.

| Source format | PPTX representation | Target |
|---|---|---|
| PNG | Raster picture | PowerPoint 2007+ |
| JPEG | Raster picture | PowerPoint 2007+ |
| GIF | Raster picture | PowerPoint 2007+ |
| SVG | Vector picture via `asvg:svgBlip` | PowerPoint 2019+ |

SVG dimensions are read from `width`/`height` or `viewBox`. SVG input uses a static, self-contained profile; unsupported content is reported as `ASSET_UNSUPPORTED`.

For representation choices, see [Images and native graphics](design.md#5-images-and-native-graphics).

Equations export as native OMML using Cambria Math. Equations do not support object animation.

## 10. Container, Group, and authoring functions

`Container` is the only layout node.

```ts
interface Container {
  kind: "container";
  frame?: Rect;
  size?: Size;
  display: "flex" | "grid";
  flexDirection?: "row" | "column";
  gap?: SpacingValue;
  rowGap?: SpacingValue;
  columnGap?: SpacingValue;
  alignItems?: "flex-start" | "flex-end" | "center" | "stretch" | "start" | "end";
  justifyContent?: "flex-start" | "flex-end" | "center" | "space-between" | "space-around" | "start" | "end";
  gridTemplateColumns?: string;
  padding?: Padding;
  children: AuthorChildren;
}
```

Supported grid template syntax:

```ts
gridTemplateColumns: "repeat(3, minmax(0, 1fr))"
```

`Group` creates one native selectable group. Its children always use non-negative group-local `frame` coordinates. A top-level Group uses `frame` for canvas placement; when omitted, the compiler derives its frame from the children's bounds. A Group that is a direct Container child uses `size` like other layout children.

```ts
type AuthorNode = Shape | Picture | Equation | Table | Chart | Group | Container;
type AuthorChild = AuthorNode | false | null | undefined | readonly AuthorChild[];
type AuthorChildren = AuthorChild | readonly AuthorChildren[];
```

Ordinary TypeScript functions are authoring functions. Returned arrays inline nodes. IDs are assigned deterministically after flattening.

Functions execute while the entry module graph is loaded, before normalization. They may return nodes, `Slide`/`Slide[]`, `Presentation`, or plain data, but the final presentation must contain only serializable schema objects. Functions are not stored in the presentation or Scene.

Use ordinary synchronous functions directly. There is no special function type, `defineFunction`, registry, lifecycle, or hidden context. Keep functions deterministic, pass dependencies explicitly, and derive generated IDs from stable data keys. Do not use network requests, `Date.now()`, `Math.random()`, or async visual/page functions.

Functions may also generate geometry procedurally. Use loops, math, seeded pseudo-randomness, and `path()` commands to return native nodes. Keep generators deterministic, derive IDs from stable indices or content keys, and control node count. Do not bake generated artwork into images unless required. Visual functions may call other visual functions, and page functions may combine them without a component runtime.

Recommended project organization:

```text
data/   imported structured data
lib/    pure transforms and generation helpers
ui/     reusable visual functions
pages/  slide factories
```

## 11. Tables

```ts
interface TableStyleInput {
  base?: ThemeRef;
  header?: { fill?: FillValue; text?: TextStyleLike };
  body?: { fill?: FillValue; text?: TextStyleLike; stripeFill?: FillValue; stripeRows?: boolean };
  border?: StrokeValue;
  padding?: Padding;
}
type TableStyleLike = TableStyleInput | ThemeRef;

interface Cell {
  kind: "cell";
  text: TextContent;
  style?: TextStyleLike;
  align?: TextAlign;
  verticalAnchor?: VerticalAnchor;
  fill?: FillValue;
  colSpan?: number;
  rowSpan?: number;
  borders?: {
    top?: StrokeValue;
    right?: StrokeValue;
    bottom?: StrokeValue;
    left?: StrokeValue;
  } | "none";
  padding?: Padding;
}

interface Table {
  kind: "table";
  frame?: Rect;
  size?: Size;
  columns: readonly (number | { width?: number; align?: TextAlign })[];
  rows: readonly (readonly Cell[])[];
  style?: TableStyleLike;
  headerRows?: number;
  rowHeights?: readonly number[];
  border?: StrokeValue;
}
```

`TableStyleInput` groups `header`, `body`, `border`, and `padding`. Cell text styles patch the inherited header/body role.

## 12. Charts

```ts
interface Chart {
  kind: "chart";
  frame?: Rect;
  size?: Size;
  spec: ChartSpec;
}
```

`chart(...)` accepts the chart spec fields directly and wraps them in `spec`.

It returns a `Chart` authoring node. Reusable layout helpers should accept that built node and compose it, rather than accepting a second chart-input type.

```ts
interface Series {
  name: string;
  values: readonly number[];
  color?: ColorValue;
}
interface XYSeries extends Series { xValues: readonly number[] }
interface BubbleSeries extends XYSeries { sizeValues: readonly number[] }
interface OHLCSeries extends Series {
  openValues?: readonly number[];
  highValues: readonly number[];
  lowValues: readonly number[];
}
interface ComboSeries extends Series { type: "column" | "line" | "area" }

interface ChartCommon {
  title?: string;
  showLegend?: boolean;
  legendPosition?: "top" | "bottom" | "right";
  showDataLabels?: boolean;
  style?: ChartStyleLike;
  yAxis?: { title?: string; min?: number; max?: number; numberFormat?: "number" | "percent" | "integer" };
}

type ClassicChartSpec = ChartCommon & (
  | { type: "column" | "bar" | "line" | "area" | "waterfall"; categories: readonly string[]; series: readonly Series[] }
  | { type: "pie" | "doughnut"; categories: readonly string[]; series: readonly [Series]; pointColors?: readonly ColorValue[] }
  | { type: "scatter"; series: readonly XYSeries[] }
  | { type: "bubble"; series: readonly BubbleSeries[] }
  | { type: "radar"; categories: readonly string[]; series: readonly Series[]; radarStyle?: "standard" | "marker" | "filled" }
  | { type: "candlestick"; categories: readonly string[]; series: readonly OHLCSeries[] }
  | { type: "combo"; categories: readonly string[]; series: readonly ComboSeries[] }
);

interface HierarchyNode {
  id?: string;
  name: string;
  value?: number;
  color?: ColorValue;
  children?: readonly HierarchyNode[];
}
interface HierarchyChartSpec extends ChartCommon {
  type: "treemap" | "sunburst";
  nodes: readonly HierarchyNode[];
  name?: string;
  labelContent?: "category" | "value";
  maxDepth?: number;
}
type ChartSpec = ClassicChartSpec | HierarchyChartSpec;
```

Chart data rules:

| Rule | Meaning |
|---|---|
| Scatter / Bubble | Use `xValues` and `values`; `categories` is omitted |
| XY lengths | `xValues.length === values.length` |
| Bubble lengths | `sizeValues.length === values.length` |
| Circular colors | `pointColors.length === categories.length` |
| ChartEx depth | `maxDepth` is a positive integer; deeper nodes roll up into their parent |

`pointColors` accepts literal colors or same-theme color references and binds colors to category order.

```ts
chart({
  frame: [88, 320, 620, 280],
  type: "column",
  categories: ["Q1", "Q2"],
  series: [{ name: "Revenue", values: [12, 18] }],
  style: {
    base: theme.chartStyles.brand,
    title: { fontSize: 24 },
  },
});
```

```ts
interface ChartStyleInput {
  base?: ThemeRef;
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
type ChartStyleLike = ChartStyleInput | ThemeRef;
```

Data-label positions are chart-type specific:

| Chart family | Allowed `dataLabels.position` |
|---|---|
| column / bar | `outEnd`, `inEnd`, `center`, `insideBase` |
| line / area / scatter / bubble / radar / candlestick | `t`, `center` |
| pie | `outEnd`, `inEnd`, `center` |
| doughnut | No explicit position; use PowerPoint's default centered labels |
| combo | Intersection of the positions allowed by every series mark |
| waterfall | Custom rich-text labels; position is not applied |

Invalid combinations emit `CAPABILITY_APPROXIMATION` and use the chart default. Doughnut charts omit `c:dLblPos` even when a position is requested, because PowerPoint rejects an explicit position together with visible doughnut labels. Public names `center` and `insideBase` map to ChartML `ctr` and `inBase`.

Use the nested `title`, `label`, `axis`, and `legend` roles for chart text styling.

Supported families: column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, waterfall, combo, treemap, and sunburst.

## 13. Presentation, slides, backgrounds, animation, and transitions

```ts
type BackgroundInput = Exclude<FillValue, "none"> | {
  image: string;
  objectFit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  opacity?: number;
};

interface Section {
  kind: "section";
  id?: string;
  title?: string;
  background?: BackgroundInput;
  slides: readonly Slide[];
}

interface Slide {
  kind: "slide";
  id?: string;
  background?: BackgroundInput;
  notes?: string;
  transition?: TransitionSpec;
  children: AuthorChildren;
}

interface Presentation {
  kind: "presentation";
  schemaVersion: 1;
  title: string;
  theme: ThemeDefinition;
  size?: Size;
  language?: string;
  author?: string;
  subject?: string;
  fontEmbedding?: "none" | "subset" | "full";
  defaults?: { background?: BackgroundInput };
  sections: readonly Section[];
}
```

`fontEmbedding` defaults to `"subset"`. Use `"none"` explicitly to disable embedding.

Background precedence: slide → section → presentation defaults → theme background.

### Object animation

Animation is inline on eligible nodes (`animation?: AnimationSpec | readonly AnimationSpec[]`). Effect ids are PowerPoint gallery names, and every effect shares the same timing options:

```ts
interface AnimationTiming {
  start?: "onClick" | "withPrevious" | "afterPrevious"; // default "onClick"
  delay?: number;                        // ms, default 0
  duration?: number;                     // ms; defaults to the effect's PowerPoint default
  repeat?: number | "untilEndOfSlide";   // default 1
  autoReverse?: boolean;                 // default false
  rewind?: boolean;                      // rewind when done playing, default false
  easing?: { accel?: number; decel?: number }; // 0..1 fractions, accel + decel <= 1, default 0/0
}
```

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
| `teeter` | emphasis | `degrees?: 0<d≤30` (`4`) | always auto-reverses |
| `spin` | emphasis | `degrees?: ±3600, not 0` (`360`) | positive rotates clockwise |
| `growShrink` | emphasis | `scale?: 0.01..10, not 1` (`1.5`) | 1.5 grows to 150% |
| `transparency` | emphasis | `transparency?: 0..1` (`0.5`) | fades to that transparency |
| `fillColor` | emphasis | `color: ColorValue` (required) | shape targets only |
| `fontColor` | emphasis | `color: ColorValue` (required) | text shape targets only |
| `blink` | emphasis | — | discrete visibility toggle |
| `motionPath` | path | `path: MotionPathInput`, `rotateAlongPath?: boolean` (`false`) | |

- Presets PowerPoint names identically in the entrance and exit galleries (`fade`, `split`, `wipe`, `wheel`, `zoom`) pick the gallery with `category: "entrance" | "exit"` (default `entrance`). Every other effect implies its gallery and rejects `category`.
- Instant effects (`appear`, `disappear`) accept only `start` and `delay`.
- `pulse` and `teeter` reverse automatically; passing `autoReverse` is rejected.
- `motionPath` coordinates are logical pixel offsets from the node's layout position. Presets expand at compile time; `custom` takes L (line) and C (cubic Bezier) segments:

```ts
type MotionPathInput =
  | { type: "custom"; origin?: { x: number; y: number }; segments: readonly (
      | { type: "L"; x: number; y: number }
      | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
    )[] }
  | { type: "line"; direction: "up" | "right" | "down" | "left"; distance: number }
  | { type: "arc"; width: number; height: number; direction?: "clockwise" | "counterclockwise" }
  | { type: "turn"; direction: "up" | "right" | "down" | "left"; turn?: "left" | "right"; distance: number }
  | { type: "circle"; radius: number; startAngle?: number; sweep?: number };
```

```ts
rect({
  frame: [0, 0, 100, 100],
  style: { fill: theme.colors.primary },
  animation: { effect: "fade", duration: 400 },
});
```

Eligible targets are top-level shapes, pictures, tables, charts, chartex and groups. Layout containers, equations, and children inside native groups cannot be individual animation targets; animate the whole group instead. `fillColor` requires a shape target and `fontColor` requires a text shape target.

### Slide transitions

```ts
interface TransitionSpec {
  effect: "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom" | "morph";
  duration?: number;       // ms; default 500 (morph 2000)
  advanceAfter?: number;   // ms; auto-advance to the next slide (advTm)
  by?: "object" | "word" | "character"; // morph only, default "object"
}
```

`morph` writes the Office 2015 `p159:morph` extension with a `fade` fallback and requires PowerPoint 2019+. Adjacent slides are interpolated by matching shapes whose `name` starts with `!!` (for example `!!core`).

## 14. Build and diagnostics

```ts
compileDeck(presentation, options?): Promise<Compilation>
compileProject(entry, options?): Promise<Compilation>
writePptx(compilation, options?): Promise<{ bytes: Uint8Array; fontEmbedding: FontEmbeddingReport }>
buildProject(entry, options?): Promise<BuildResult>
```

```ts
interface CapabilityUsage {
  id: string;
  level: "native" | "approximation" | "unsupported";
  pageId?: string;
  nodeId?: string;
  minimumPowerPoint?: string;
  fallback?: string;
  note?: string;
}

interface CapabilityReport {
  items: CapabilityUsage[];
}

interface FontEmbeddingFaceReport {
  faceId: string;
  family: string;
  used: boolean;
  embedded: boolean;
  bytes?: number;
  subset?: boolean;
  reason?: string;
}

interface FontEmbeddingReport {
  mode: "none" | "subset" | "full";
  faces: FontEmbeddingFaceReport[];
}
```

`Compilation` includes `capabilities`. A successful `BuildResult` includes `outputPath`, `bytes`, `diagnostics`, `capabilities`, and `fontEmbedding`. The CLI prints a compact summary such as `Fonts: 2/2 embedded (subset) · Capabilities: 32`.

### Preview fidelity

`faslide render` (the web preview) matches PowerPoint for layout and paint: text baselines and anchors,
paragraph spacing, lists, preset text rectangles, strokes/dashes/arrowheads, gradients, preset shading,
tables, pictures and backgrounds. A small set of features is rendered by PowerPoint itself and only
**approximated** in the preview; these are registered in `PREVIEW_FIDELITY` and reported by `render` as a
single aggregated `PREVIEW_APPROXIMATION` line (full per-page details stay in `--json`):

| Feature | Preview approximation |
|---|---|
| `chart layout` | PowerPoint auto-scales axes and lays out the plot area, legend and labels; the preview uses its own layout |
| `ChartEx layout` | treemap / sunburst layout is native ChartEx in PowerPoint |
| `equation typography` | browser MathML vs PowerPoint OMML / Cambria Math |
| `pattern fill` | 8×8 tile approximation of OOXML preset patterns |
| `glow` | SVG blur approximation of DrawingML glow |
| `off-center radial gradient` | PowerPoint projects the focus radially; SVG interpolates circle centres |

`faslide build` never emits `PREVIEW_APPROXIMATION` — the exported PPTX is always native and is the
reference when preview and export differ. For the listed features, differences in the PNG preview are
expected and do not indicate an export problem.

## 15. Diagnostics

Diagnostics contain `code`, `severity`, `message`, and page/node context when available. Errors block output; warnings are reported without blocking and are printed by the CLI after a successful build.

| Code | Meaning | Typical fix |
|---|---|---|
| `UNKNOWN_OPTION` | A field is not part of the current schema | Remove it or use the documented nested field |
| `VALUE_INVALID` | A value has the wrong type or range | Use the expected type/range |
| `DOC_INVALID` | The document structure is invalid | Use SDK builders and required fields |
| `DOC_MISSING_FRAME` | A node has no geometry where one is required | Add `frame` on Slides or in Groups; use `size` in Containers |
| `DOC_DUPLICATE_ID` | Two IDs collide on a page | Use unique explicit IDs |
| `GROUP_COORDINATE_INVALID` | A group child has negative local coordinates | Use non-negative group-local `frame` values |
| `LAYOUT_OVERFLOW` | Warning: text, Container, or table content may exceed its frame | Review the layout; increase the frame, reduce font size, or shorten content |
| `THEME_INVALID` | The theme definition is invalid | Check theme fields and token names |
| `THEME_INVALID_COLOR` | A theme color is not strict `#RRGGBB` | Use a six-digit hex color |
| `THEME_UNKNOWN_FONT` | A font role/family cannot be resolved | Use a canonical family or valid local `{ file }` |
| `THEME_UNKNOWN_ROLE` | A theme reference path does not exist | Check the token/style name |
| `THEME_UNKNOWN_TYPE` | A text role is missing | Use a defined text style |
| `THEME_UNKNOWN_SHADOW` | A shadow token is missing | Define or reference an existing shadow |
| `THEME_REFERENCE_FOREIGN` | A handle belongs to another theme | Use a handle from the current theme |
| `FONT_MISSING` | A required font face is not loaded | Fetch the exact family or provide the local file |
| `FONT_MISSING_GLYPH` | The selected font lacks a character | Choose a font that contains the character |
| `ASSET_MISSING` | An image/font asset cannot be found | Check the project-relative path |
| `ASSET_UNSUPPORTED` | An asset type/path is unsupported | Use a supported project-local asset |
| `FORMULA_INVALID` | LaTeX could not be parsed | Fix the formula source |
| `CHART_INVALID_DATA` | Chart data is malformed | Check series/categories lengths and values |
| `CHART_UNSUPPORTED_TYPE` | The chart family is unsupported | Use a supported chart type |
| `TABLE_INVALID_STRUCTURE` | Table rows/columns/merges are invalid | Check table dimensions and spans |
| `LIST_INVALID_KIND` | List type is not bullet/number | Use `type: "bullet"` or `"number"` |
| `LIST_INVALID_LEVEL` | List level is outside `0..8` | Use an integer from 0 through 8 |
| `LIST_INVALID_START` | Number start is invalid | Use a positive integer |
| `OPACITY_UNSUPPORTED` | The target cannot carry opacity | Remove opacity or use a supported target |
| `MOTION_TARGET_UNSUPPORTED` | The target cannot be animated | Animate an eligible node or whole group |
| `MOTION_INVALID` | Animation metadata is invalid | Check effect and parameters |
| `MOTION_EFFECT_UNSUPPORTED` | The animation effect is unknown | Use a supported effect |
| `MOTION_PARAM_INVALID` | An animation parameter is invalid | Use the documented range/value |
| `MOTION_TARGET_MISSING` | The animation target does not exist | Check the target node |
| `TRANSITION_UNSUPPORTED` | The slide transition is unknown | Use a supported transition |
| `TRANSITION_PARAM_INVALID` | A transition parameter is invalid | Use the documented range/value or effect |
| `CAPABILITY_UNSUPPORTED` | A feature is not implemented for this target | Use the supported alternative |
| `CAPABILITY_APPROXIMATION` | A feature uses an approximation | Review the capability report |
| `CAPABILITY_VERSION` | A feature requires a newer target version | Use a compatible target |
| `BUILD_FAILED` | Project loading or export failed | Read the message and fix the reported stage |
| `OUTPUT_WRITE_FAILED` | The PPTX could not be written or replaced | Check permissions and close the file in PowerPoint, then retry |
| `CONNECTOR_ANCHOR` | A connector references a missing node id | Use an id that exists on the same slide |
| `CONNECTOR_UNBOUND` | Warning: a connector target has no native connection sites or the explicit site is invalid | Bind to a top-level rect/roundRect/ellipse/preset shape, or pass a valid `site` |
| `PREVIEW_APPROXIMATION` | Warning (render only): the page uses preview approximations (see Preview fidelity) | Review the PNG; the exported PPTX is the reference for these features |

Line stroke errors use `UNKNOWN_OPTION` with a `style.stroke` hint.
