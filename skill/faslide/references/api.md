# FaSlide API Reference

`@faslide/sdk` creates a serializable authoring schema. Builders are thin helpers; the compiler validates and normalizes the schema once.

## 1. Runtime exports

```ts
// @faslide/sdk
Theme, Presentation, Section, Slide
paragraph, span, inlineMath
text, shape, rect, roundRect, ellipse, path, presetShape, line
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
type BoxInput = readonly [number, number, number, number] | Rect;
interface Size { width: number; height: number }
interface Point { x: number; y: number }
type PointInput = readonly [number, number] | Point;
type TextAlign = "start" | "center" | "end" | "justify";
type VerticalAnchor = "top" | "middle" | "bottom";
type ArrowType = "none" | "triangle" | "stealth" | "diamond" | "oval";
type PaddingSide = { top?: SpacingValue; right?: SpacingValue; bottom?: SpacingValue; left?: SpacingValue };
type Padding = SpacingValue | PaddingSide;
```

Builders accept `box` or `frame`; canonical schema objects use `frame`. `box` and `frame` are aliases and cannot be combined. `frame` and `size` are mutually exclusive.

Geometry is context-dependent:

| Context | Allowed geometry |
|---|---|
| Slide-level node | `frame` / `box` |
| Direct `Container` child | `size`, or omit it for intrinsic sizing |
| `Group` child | local `frame` / `box` |
| Top-level `Group` | `frame` / `box`, or omit it to derive bounds |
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
type FillValue = ColorValue | SolidFill | LinearGradientFill | "none";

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
```

Rules:

- Colors are strict `#RRGGBB` or same-theme references.
- Opacity is finite in `[0,1]`.
- Gradients require at least two stops with positions in `[0,1]`.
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
  grid?: { color?: ThemeColorValue };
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
  box: [88, 148, 1000, 170],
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
  | { kind: "line"; flipH?: boolean; flipV?: boolean; startArrow?: ArrowType; endArrow?: ArrowType };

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
```

`line` is straight only. The compiler derives its frame and direction flips. Use `style.stroke` for the line stroke.

Icons:

```ts
import { libraryIcon } from "@faslide/sdk/icons";

libraryIcon({
  icon: "house",
  box: [104, 220, 96, 96],
  style: { stroke: { color: theme.colors.primary, width: 2 } },
});

// Inside a Container:
libraryIcon({ icon: "house", size: { width: 96, height: 96 } });
```

Icons compile to native editable path geometry. They follow the same geometry context rules as other nodes and do not implicit-default to `28×28`.

## 8. Pictures and equations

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
    borderRadius?: RadiusValue;
  };
}

interface Equation {
  kind: "equation";
  latex: string;
  frame?: Rect;
  size?: Size;
  fontFamily?: FontValue;
  fontSize?: number;
  color?: ColorValue;
  textAlign?: TextAlign;
  opacity?: number;
}
```

Equations export as native OMML. They do not support object animation.

## 9. Container, Group, and authoring functions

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

`Group` creates one native selectable group. Its children always use non-negative group-local `frame`/`box` coordinates. A top-level Group uses `frame`/`box` for canvas placement; when neither is provided, the compiler derives its frame from the children's bounds. A Group that is a direct Container child uses `size` like other layout children.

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

## 10. Tables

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

## 11. Charts

```ts
interface Chart {
  kind: "chart";
  frame?: Rect;
  size?: Size;
  spec: ChartSpec;
}
```

`chart(...)` accepts the chart spec fields directly and wraps them in `spec`.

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
  | { type: "pie" | "doughnut"; categories: readonly string[]; series: readonly [Series] }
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
  levels?: number;
}
type ChartSpec = ClassicChartSpec | HierarchyChartSpec;
```

```ts
chart({
  box: [88, 320, 620, 280],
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
  grid?: { color?: ColorValue };
}
type ChartStyleLike = ChartStyleInput | ThemeRef;
```

There are no flattened `titleSize` or `titleColor` fields.

Supported families: column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, waterfall, combo, treemap, and sunburst.

## 12. Presentation, slides, backgrounds, and animation

```ts
type BackgroundInput = Exclude<FillValue, "none"> | {
  image: string;
  objectFit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  opacity?: number;
};

type AnimationSpec =
  | { effect: "appear" | "fadeIn" | "fadeOut" | "disappear" | "zoom" | "zoomOut"; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "flyIn"; from?: AnimationEdge; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "flyOut"; to?: AnimationEdge; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "wipe" | "wipeOut"; direction?: AnimationDirection; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "pulse"; scale?: number; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "grow"; scale?: number; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "spin"; degrees?: number; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "motionPath"; path: AnimationPath; start?: AnimationStart; duration?: number; delay?: number };

type AnimationStart = "onClick" | "withPrevious" | "afterPrevious";
type AnimationEdge = "top" | "right" | "bottom" | "left";
type AnimationDirection = "up" | "right" | "down" | "left";
interface AnimationPath {
  origin?: { x: number; y: number };
  segments: readonly (
    | { type: "L"; x: number; y: number }
    | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  )[];
}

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
  transition?: SlideTransition;
  children: AuthorChildren;
}

type SlideTransition = "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom";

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

Background precedence: slide → section → presentation defaults → theme background.

Animation is inline on eligible nodes:

```ts
rect({
  box: [0, 0, 100, 100],
  style: { fill: theme.colors.primary },
  animation: { effect: "fadeIn", duration: 400 },
});
```

Layout containers, equations, formula-bearing nodes, and children inside native groups cannot be individual animation targets.

## 13. Build and diagnostics

```ts
compileDeck(presentation, options?): Promise<Compilation>
compileProject(entry, options?): Promise<Compilation>
writePptx(compilation, options?): Promise<Uint8Array>
buildProject(entry, options?): Promise<BuildResult>
```

## 14. Diagnostics

Diagnostics contain `code`, `severity`, `message`, and page/node context when available. Errors block output; warnings are reported without blocking and are printed by the CLI after a successful build.

| Code | Meaning | Typical fix |
|---|---|---|
| `UNKNOWN_OPTION` | A field is not part of the current schema | Remove it or use the documented nested field |
| `VALUE_INVALID` | A value has the wrong type or range | Use the expected type/range |
| `DOC_INVALID` | The document structure is invalid | Use SDK builders and required fields |
| `DOC_MISSING_FRAME` | A node has no geometry where one is required | Add `frame`/`box` on Slides or in Groups; use `size` in Containers |
| `DOC_DUPLICATE_ID` | Two IDs collide on a page | Use unique explicit IDs |
| `GROUP_COORDINATE_INVALID` | A group child has negative local coordinates | Use non-negative group-local `box` values |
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
| `CAPABILITY_UNSUPPORTED` | A feature is not implemented for this target | Use the supported alternative |
| `BUILD_FAILED` | Project loading or export failed | Read the message and fix the reported stage |
| `OUTPUT_WRITE_FAILED` | The PPTX could not be written or replaced | Check permissions and close the file in PowerPoint, then retry |

Line stroke errors use `UNKNOWN_OPTION` with a `style.stroke` hint.
