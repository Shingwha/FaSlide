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

function Theme(input: ThemeInput): Theme;
```

Theme configuration is partial. Missing values use centralized defaults.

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

Inline spans support `fontFamily`, `color`, `fontStyle`, and `textDecoration`.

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
interface Shape {
  kind: "shape";
  frame?: Rect;
  size?: SizeInput;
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
  autoSize?: "none" | "shapeToFitText" | "textToFitShape";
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
```

Builders:

```ts
shape({ geometry, frame, style, textFrame })
rect({ frame, style })
roundRect({ frame, style })
ellipse({ frame, style })
path({ frame, viewBox, commands, style })
presetShape({ name, frame, adjustments, style, textFrame })
line({ from, to, stroke?, startArrow?, endArrow?, style? })
```

`line` is straight only. The compiler derives its frame and direction flips.

Icons:

```ts
import { libraryIcon } from "@faslide/sdk/icons";

libraryIcon({
  icon: "house",
  frame: [0, 0, 28, 28],
  style: { stroke: { color: theme.colors.primary, width: 2 } },
});
```

Icons compile to native editable path geometry.

## 8. Pictures and equations

```ts
interface Picture {
  kind: "picture";
  src: string;
  frame?: Rect;
  size?: SizeInput;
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
  size?: SizeInput;
  fontFamily?: FontValue;
  fontSize?: number;
  color?: ColorValue;
  textAlign?: TextAlign;
  opacity?: number;
}
```

Equations export as native OMML. They do not support object animation.

## 9. Container, Group, and components

`Container` is the only layout node.

```ts
interface Container {
  kind: "container";
  frame: Rect;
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

`Group` creates one native selectable group. Its children use canvas coordinates and are converted to group-local coordinates during compilation.

```ts
type AuthorNode = Shape | Picture | Equation | Table | Chart | Group | Container;
type AuthorChild = AuthorNode | false | null | undefined | readonly AuthorChild[];
type AuthorChildren = AuthorChild | readonly AuthorChildren[];
type Component<Props = Record<string, never>> = (props: Props) => AuthorChildren;
```

Ordinary functions are components. Returned arrays inline nodes. IDs are assigned deterministically after flattening.

## 10. Tables

```ts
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
  size?: SizeInput;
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
  size?: SizeInput;
  spec: ChartSpec;
}
```

`chart(...)` accepts the chart spec fields directly and wraps them in `spec`.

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

`ChartStyleInput` contains `palette`, `fontFamily`, `title`, `label`, `axis`, `legend`, and `grid.color`. There are no flattened `titleSize` or `titleColor` fields.

Supported families: column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, waterfall, combo, treemap, and sunburst.

## 12. Presentation, slides, backgrounds, and animation

```ts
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

Diagnostics contain `code`, `severity`, `message`, and page/node context when available. Errors block output; warnings are reported without blocking by default.
