# FaSlide API Reference

Authoring code imports values from `@faslide/sdk` and outline icons from `@faslide/sdk/icons`. The SDK builds plain authoring values; `faslide build` compiles them into one deterministic Scene and exports native editable PowerPoint. This reference describes the frozen authoring contract.

## 1. Public runtime exports

From `@faslide/sdk`:

```text
defineTheme
defineDeck, section, slide
paragraph, span, inlineMath
text, shape, rect, roundRect, ellipse, path, presetShape, line, image, formula
cell, table, chart
stack, row, grid, group
```

From `@faslide/sdk/icons`:

```text
libraryIcon
```

All values are plain data plus opaque handles created by `defineTheme`. Builders preserve author fields; the compiler performs semantic validation and layout. Internal node tags are non-enumerable.

## 2. Color, references, and numeric units

```ts
type HexColor = `#${string}`;                 // exactly six hex digits at runtime
type ColorValue = HexColor | ColorRef;

interface ColorRef<Name extends string = string> { readonly kind: "color"; readonly name: Name; readonly theme: Theme }
interface FontRef<Name extends string = string> { readonly kind: "font"; readonly name: Name; readonly theme: Theme }
interface NumberRef<K extends "spacing" | "radius" | "strokeWidth" = "spacing", Name extends string = string> {
  readonly kind: K; readonly name: Name; readonly theme: Theme;
}
type SpacingRef = NumberRef<"spacing">;
type RadiusRef = NumberRef<"radius">;
type StrokeWidthRef = NumberRef<"strokeWidth">;

interface ShadowRef { readonly kind: "shadow"; readonly name: string; readonly theme: Theme }
interface TextStyleRef { readonly kind: "textStyle"; readonly name: string; readonly theme: Theme }
interface SurfaceStyleRef { readonly kind: "surfaceStyle"; readonly name: string; readonly theme: Theme }
interface TableStyleRef { readonly kind: "tableStyle"; readonly name: string; readonly theme: Theme }
interface ChartStyleRef { readonly kind: "chartStyle"; readonly name: string; readonly theme: Theme }
```

- Colors are strict six-digit hex strings or same-theme color handles. Opacity is a separate finite `opacity` field from `0` through `1`; alpha is not encoded in a color string.
- Handles come from `defineTheme`. A value from another theme is rejected with `THEME_REFERENCE_FOREIGN`; handwritten look-alike objects are invalid.
- Token and custom role keys match `^[A-Za-z][A-Za-z0-9_-]*$`.
- Bare token strings (`"primary"`, `"body"`, `"soft"`, `"card"`) are valid only inside `defineTheme` configuration. Authored nodes and local styles use `#RRGGBB`, numbers, or explicit theme handles such as `theme.colors.primary`, `theme.fonts.heading`, `theme.spacing.md`, `theme.radii.card`, `theme.shadows.soft`, `theme.textStyles.title`, `theme.surfaceStyles.card`, `theme.tableStyles.report`, and `theme.chartStyles.brand`.
- Layout uses logical pixels at 96 DPI. Default page size is 1280×720. Angles are degrees. Numeric values are finite: sizes, line heights, and font sizes are positive; widths, blur, radii, padding, gaps, and paragraph spacing are non-negative; opacity is in `[0,1]`. Invalid values produce diagnostics and are never clamped.
- Readonly and ordinary arrays are accepted.

## 3. Theme

```ts
interface FontDefinition { file: string }
type FontDefinitionInput = string | FontDefinition;

interface ShadowTokenInput { color: string | ColorRef; blur: number; offsetX?: number; offsetY?: number; opacity?: number }
interface ChartPalettesInput { categorical?: readonly HexColor[] }

interface ThemeInput {
  name?: string;
  colors: Record<string, string>;
  fonts?: Record<string, FontDefinitionInput>;
  spacing?: Record<string, number>;
  radii?: Record<string, number>;
  strokeWidths?: Record<string, number>;
  shadows?: Record<string, ShadowTokenInput>;
  chartPalettes?: ChartPalettesInput;
  textStyles?: Record<string, ThemeTextStyleInput>;
  surfaceStyles?: Record<string, ThemeSurfaceStyleInput>;
  tableStyles?: Record<string, ThemeTableStyleInput>;
  chartStyles?: Record<string, ThemeChartStyleInput>;
}
function defineTheme(input: ThemeInput): Theme;
```

`Theme` exposes readonly handle maps: `colors`, `fonts`, `spacing`, `radii`, `strokeWidths`, `shadows`, `chartPalettes.categorical`, `textStyles`, `surfaceStyles`, `tableStyles`, and `chartStyles`. Index access yields the typed handle for a default or custom token. Defining a theme value makes a handle available; it does not style any node until referenced.

### 3.1 Theme defaults

- Required colors: `background`, `surface`, `text`, `muted`, `primary`, `onPrimary`, `border`. Optional semantic colors `accent`, `onAccent`, `positive`, `warning`, `danger`, `info` derive from the defaults when omitted. Custom color keys are allowed. Every color value is a strict hex string.
- Default colors: background/surface `#ffffff`, text `#111827`, muted `#52606d`, primary `#2456d6`, onPrimary `#ffffff`, accent `#2456d6`, onAccent `#ffffff`, border `#d7dde8`, positive `#15803d`, warning `#b45309`, danger `#dc2626`, info `#2563eb`.
- Default font roles: `heading`, `body`, `emphasis`, `mono` = `"MiSans"`.
- Default spacing: `xs:4, sm:8, md:16, lg:24, xl:32, xxl:48, huge:64`.
- Default radii: `none:0, sm:4, md:12, lg:20, xl:28, pill:9999`.
- Default stroke widths: `hairline:1, regular:1.5, strong:2`.
- Default shadows: `soft { color:"#000000", blur:24, offsetY:8, opacity:0.08 }`, `lifted { color:"#000000", blur:36, offsetY:14, opacity:0.12 }`.
- Default text roles: `display`, `h1`, `h2`, `h3`, `eyebrow`, `lead`, `body`, `small`, `caption`, `metric`, `tableHeader`, `tableBody`.
- Default surface roles: `card { fill:"surface", stroke:{color:"border",width:1}, shadow:"soft" }`, `plain {}`.
- Default table role `default`:

```ts
{
  header: { fill: "primary", text: "tableHeader" },
  body: { fill: "surface", text: "tableBody", stripeFill: "background" },
  border: { color: "border", width: 1 },
  cellPadding: { horizontal: 14, vertical: 10 },
}
```

`stripeRows` defaults to `false`; the declared `stripeFill` applies only when `stripeRows: true`.

- Default chart role `default`: font role `body`, title/label/axis/legend sizes `20/13/12/13`, text colors `text/text/muted/text`, grid color `border`. Native charts omitted `style` use the neutral chart baseline, not the author's theme chart styles.

### 3.2 Fonts

```ts
defineTheme({
  colors: { /* required + custom keys */ },
  fonts: {
    heading: "Source Han Serif CN",                      // canonical name from `faslide fonts list`
    body: "MiSans",
    brand: { file: "assets/fonts/Brand-Regular.ttf" },  // project-local TTF/OTF, single field
  },
  textStyles: {
    title: { font: "heading", size: 56, lineHeight: 1.12, color: "text" },
  },
});
```

- Library font strings must be exact canonical family names printed by `faslide fonts list`.
- Local fonts use `{ file: "assets/fonts/Name.ttf" }` relative to the deck root. The family is read from the font bytes. Static TTF/OTF within the project are supported.
- `textStyles`, `tableStyles`, and `chartStyles` inside `defineTheme` may name a theme font role by its key string. Node properties and local styles accept only `theme.fonts.<role>` handles.
- The compiler and `build` are offline. Fetch selected library families explicitly with `faslide fonts fetch <family...>`.

### 3.3 Theme text styles

```ts
interface TextStyleInput {
  font?: FontRef; size?: number; lineHeight?: number; tracking?: number;
  color?: ColorValue; italic?: boolean; underline?: boolean;
}
type TextStyleLike = TextStyleInput | TextStyleRef;

type ThemeTextStyleInput = Omit<TextStyleInput, "font" | "color"> & {
  font?: string | FontRef;     // theme role name or handle
  color?: string | ColorRef;   // theme color token name, hex, or handle
};
type ThemeTextStyleLike = ThemeTextStyleInput | TextStyleRef | string;
```

Each `theme.textStyles.*` entry may be partial and materializes into a complete role. Omitted fields use the theme role baseline: the theme's `body` font role, size 18, line height 1.4, color `theme.colors.text`, tracking 0, italic false, underline false. A theme entry inherits no other named role. The handle `theme.textStyles.title` is always a complete style.

### 3.4 Theme surface styles

```ts
type ThemeColorValue = string | ColorRef;
type ThemeFillValue = ThemeColorValue | { color: ThemeColorValue; opacity?: number }
  | { kind: "linearGradient"; angle: number; stops: readonly { position: number; color: ThemeColorValue; opacity?: number }[] } | null;
type ThemeStrokeValue = string | ColorRef | { color: string | ColorRef; width?: number | StrokeWidthRef | string; dash?: StrokeDash; opacity?: number } | null;
type ThemeShadowValue = string | ShadowRef | { color: string | ColorRef; blur: number; offsetX?: number; offsetY?: number; opacity?: number } | null;

type ThemeInsetsInput = number | SpacingRef | string | Partial<Record<"top" | "right" | "bottom" | "left", number | SpacingRef | string>>;

interface ThemeSurfaceStyleInput {
  fill?: ThemeFillValue; stroke?: ThemeStrokeValue; shadow?: ThemeShadowValue;
  radius?: number | RadiusRef | string; padding?: ThemeInsetsInput;
}
```

Strings inside theme configuration are token names for that theme: color tokens for colors, stroke-width tokens for a stroke `width`, shadow tokens for `shadow`, radius tokens for `radius`, and spacing tokens for `padding`.

### 3.5 Theme table styles

```ts
type ThemeTextStyleLike = ThemeTextStyleInput | TextStyleRef | string;
interface ThemeTableHeaderStyleInput { fill?: ThemeFillValue; text?: ThemeTextStyleLike }
interface ThemeTableBodyStyleInput { fill?: ThemeFillValue; text?: ThemeTextStyleLike; stripeFill?: ThemeFillValue; stripeRows?: boolean }
type ThemeCellPaddingAxes = { horizontal?: number | SpacingRef | string; vertical?: number | SpacingRef | string };
type ThemeCellPaddingInput = number | SpacingRef | string | ThemeCellPaddingAxes;
interface ThemeTableStyleInput {
  header?: ThemeTableHeaderStyleInput;
  body?: ThemeTableBodyStyleInput;
  border?: ThemeStrokeValue;
  cellPadding?: ThemeCellPaddingInput;
}
```

Table theme roles are declared as grouped header/body surfaces, text roles, border, stripe behavior, and cell padding. A configured entry with the name `default` replaces the default entry; missing fields fall back to the neutral table baseline.

### 3.6 Theme chart styles

```ts
interface ThemeChartStyleInput {
  palette?: readonly (string | ColorRef)[];
  font?: string | FontRef;
  title?: ThemeTextStyleLike; label?: ThemeTextStyleLike; axis?: ThemeTextStyleLike; legend?: ThemeTextStyleLike;
  titleSize?: number; labelSize?: number; axisSize?: number; legendSize?: number;
  titleColor?: string | ColorRef; labelColor?: string | ColorRef; axisColor?: string | ColorRef;
  legendColor?: string | ColorRef; gridColor?: string | ColorRef;
}
```

Theme chart styles accept token names for colors and font roles, theme text-style names, handles, or inline `ThemeTextStyleInput` objects. `palette` is the categorical series palette. `theme.chartPalettes.categorical` supplies explicitly reusable color handles.

## 4. Plain drawing values

```ts
type StrokeDash = "solid" | "dash" | "dot";
type ArrowType = "none" | "triangle" | "stealth" | "diamond" | "oval";

interface SolidFill { color: ColorValue; opacity?: number }
interface LinearGradientStop { position: number; color: ColorValue; opacity?: number }
interface LinearGradientFill { kind: "linearGradient"; angle: number; stops: readonly LinearGradientStop[] }
type FillValue = ColorValue | SolidFill | LinearGradientFill | null;

interface StrokeDescriptor { color: ColorValue; width?: number | StrokeWidthRef; dash?: StrokeDash; opacity?: number }
type StrokeValue = ColorValue | StrokeDescriptor | null;

interface ShadowDescriptor { color: ColorValue; blur: number; offsetX?: number; offsetY?: number; opacity?: number }
type ShadowValue = ShadowDescriptor | ShadowRef | null;
```

Examples:

```ts
fill: theme.colors.primary
fill: { color: theme.colors.primary, opacity: 0.12 }
fill: { kind: "linearGradient", angle: 90, stops: [
  { position: 0, color: theme.colors.primary },
  { position: 1, color: theme.colors.surface, opacity: 0.8 },
]}
fill: null
stroke: theme.colors.border
stroke: { color: theme.colors.primary, width: theme.strokeWidths.strong, dash: "dash", opacity: 0.8 }
stroke: null
shadow: { color: "#000000", blur: 24, offsetX: 0, offsetY: 8, opacity: 0.08 }
shadow: theme.shadows.soft
shadow: null
```

- `fill`: color means a solid fill; a solid descriptor requires `color` and optional opacity; a gradient requires a finite `angle` and at least two stops with finite positions in `[0,1]`; `null` is transparent. Omitted fill inherits from the referenced style or remains unpainted.
- `stroke`: color shorthand means that color at width 1, dash `solid`; a descriptor requires `color`, defaults `width` to 1, `dash` to `"solid"`, and accepts a spacing-compatible stroke-width handle or non-negative px; `null` is no stroke. Zero width is valid.
- `shadow`: descriptor requires `color` and `blur >= 0`; offsets default to 0, opacity to 1. `theme.shadows.*` references a token; `null` clears a lower layer.
- Unknown descriptor keys and invalid structures are diagnosed with `UNKNOWN_OPTION` or `VALUE_INVALID`.

## 5. Text, typography, and native lists

```ts
interface SpanProps { font?: FontRef; color?: ColorValue; italic?: boolean; underline?: boolean }
interface InlineSpan extends SpanProps { readonly text: string }
interface InlineMath { readonly latex: string }
type InlinePart = string | InlineSpan | InlineMath;

interface ListInput { kind: "bullet" | "number"; level?: number; start?: number }
interface Paragraph extends TextStyleInput {
  style?: TextStyleLike;
  parts: readonly InlinePart[];
  align?: TextAlign;                         // "start" | "center" | "end"
  list?: ListInput;
  spaceBefore?: number; spaceAfter?: number; // non-negative px
}
type TextContent = string | Paragraph | readonly (string | Paragraph)[];

function span(text: string, props?: SpanProps): InlineSpan;
function inlineMath(latex: string): InlineMath;
function paragraph(input: Paragraph): Paragraph;

interface TextSpec extends TextStyleInput {
  id?: string; motion?: MotionSpec | readonly MotionSpec[];
  opacity?: number; box?: BoxInput; text: TextContent; style?: TextStyleLike;
  align?: TextAlign; verticalAlign?: "top" | "middle" | "bottom";
  inset?: InsetsInput; fit?: "fixed" | "growShape";
}
function text(input: TextSpec): TextSpec;
```

Construct text content with `paragraph(...)`, `span(...)`, and `inlineMath(...)`. These builders attach non-enumerable SDK identity to the plain returned data; arrays and strings are used directly. Use the SDK node, cell, chart, and theme builders for all other branded authoring values.

### 5.1 Strict text cascade

The neutral complete baseline is body-role default font (MiSans), size 18, line height 1.4, color `#111827`, tracking 0, italic false, underline false.

1. **Node:** start from the neutral baseline. A theme `style` handle replaces the complete role. A plain `style` object patches only its written fields. Then node explicit `font`, `size`, `lineHeight`, `tracking`, `color`, `italic`, and `underline` override their own properties.
2. **Paragraph:** inherit the node's final role. A paragraph theme `style` handle replaces that base completely. A plain paragraph `style` patches only written fields over the inherited role. Then paragraph explicit typography properties override their own fields. A paragraph without `style` keeps every inherited property it does not explicitly change.
3. **Inline span:** overrides only `font`, `color`, `italic`, and `underline` on the containing paragraph role. Explicit `false` cancels an inherited italic or underline. Span size and tracking are not properties; style them at paragraph or node level.
4. `undefined` inherits. `null` is invalid for text properties. Invalid values diagnose and never reset unrelated inherited properties.

A plain local style is always a patch, including `{ italic: true }`. Theme handles are always complete roles. Synthesized roles are interned by all effective properties (font, size, line height, color, tracking, italic, underline).

### 5.2 Text content

- `text` creates an editable native text box. A plain string splits on `\n` into paragraphs. An array mixes strings and `paragraph(...)` values. Empty content yields one empty paragraph.
- Use `span` for semantic inline emphasis. Use `inlineMath(latex)` for native OMML within paragraph parts. Paragraphs containing one formula alone export display math (`m:oMathPara`) when they are not list items; mixed text/formulas use inline math (`m:oMath`) in the same native paragraph.
- `align` defaults to start; `verticalAlign` defaults to top and `"middle"` centers the typographic line boxes, not optical ink bounds. `fit:"growShape"` grows only the node's own height for wrapped content; `"fixed"` keeps the box and reports `LAYOUT_OVERFLOW` when measured content exceeds the available region. Text never auto-shrinks.
- `inset` accepts a non-negative number, `theme.spacing.*` handle, or partial `{top,right,bottom,left}` with omitted sides equal to 0.

### 5.3 Native lists

`paragraph.list` supports bullets and numbering:

- `kind` is `"bullet"` or `"number"`.
- `level` defaults to integer 0 and must be an integer from 0 through 8. The compiler owns indentation: `hanging = round(fontSize * 1.5, 2)` px and `indent = hanging * (level + 1)`.
- `start` is a positive integer valid only for numbered items; bullets reject it. It defaults to 1 at the beginning of a run.
- `parts` contain only the user's content; no `• ` or `1. ` prefix is authored or stored in Scene runs.

Numbering semantics:

- Consecutive numbered paragraphs with the same `level` form one run and increment in PowerPoint. Different levels form separate runs.
- A bullet, ordinary paragraph, or a numbered item at another level interrupts the run.
- On a new run, `start` selects its first number. When `start` is omitted, PowerPoint starts at 1. A run whose first number is `k > 1` writes native `startAt="k"` on every numbered paragraph in that run. PowerPoint groups consecutive `buAutoNum` paragraphs by native outline level and effective starting value, so repeating `startAt="k"` yields `k, k+1, k+2, …`.
- On a continuation item, specifying `start` explicitly restarts numbering at that value, including `start: 1` and reusing the same start value as the preceding run. Runs starting at 1 use PowerPoint's implicit default identity and omit `startAt`.
- When two adjacent restarted runs would otherwise share the same native identity, the compiler isolates the later run with a distinct native DrawingML outline level while preserving authored `level`, hanging indent, and measured geometry. Bullets, ordinary paragraphs, and a change of authored level also end the previous numbering run.
- Each logical paragraph exports one native `<a:p>`. PowerPoint wraps the full logical text; measured visual lines exist only for overflow diagnostics and are never emitted as extra paragraphs or hard breaks. Newlines authored inside a paragraph produce `<a:br/>`; a string split into multiple paragraphs produces multiple native paragraphs.

DrawingML emitted for list items includes `<a:pPr>` with `lvl`, `marL`, negative `indent`, and left alignment; bullets use Arial `buFont` and `buChar` from the level glyph rotation `• ◦ ▪ –`; numbering uses Arial `buFont` and `buAutoNum type="arabicPeriod"` with `startAt` on runs that begin above 1. `lvl` equals the authored `level` on ordinary runs; an adjacent restarted run that reuses the previous native start identity receives a distinct `lvl` solely to isolate it as a new native list, with the same `marL` and `indent` as its authored level. Ordinary paragraphs use `<a:buNone/>` and no hanging indent.

List validation codes: `LIST_INVALID_KIND`, `LIST_INVALID_LEVEL`, `LIST_INVALID_START`; extra keys in the list object produce `UNKNOWN_OPTION`.

## 6. Shapes, surfaces, geometry, lines, icons

```ts
interface Insets { top: number; bottom: number; left: number; right: number }
type InsetsInput = number | SpacingRef | Partial<Insets>;

interface SurfaceStyleInput { fill?: FillValue; stroke?: StrokeValue; shadow?: ShadowValue; radius?: number | RadiusRef; padding?: InsetsInput }
type SurfaceStyleLike = SurfaceStyleInput | SurfaceStyleRef;

interface ShapeSpec extends VisualProps {
  geometry: GeometryInput; box?: BoxInput;
  style?: SurfaceStyleLike; fill?: FillValue; stroke?: StrokeValue; shadow?: ShadowValue; radius?: number | RadiusRef;
  text?: TextContent; textStyle?: TextStyleLike; textColor?: ColorValue; textAlign?: TextAlign;
  verticalAlign?: VerticalAlign; inset?: InsetsInput; fit?: "fixed" | "growShape";
}
type ShapeProps = Omit<ShapeSpec, "geometry">;

interface VisualProps extends Animated { id?: string; motion?: MotionSpec | readonly MotionSpec[]; opacity?: number }
type BoxInput = [number, number, number, number] | { x: number; y: number; width: number; height: number };
type PointInput = [number, number] | { x: number; y: number };
type PageSizeInput = "16:9" | "4:3" | { width: number; height: number };
```

Builders: `shape(input: ShapeSpec)`, `rect(input?: ShapeProps)`, `roundRect(input?: ShapeProps & { radius?: number | RadiusRef })`, `ellipse(input?: ShapeProps)`, `path(input: ShapeProps & { viewBox:{width:number;height:number}; commands:readonly PathCommand[] })`, `presetShape(input: ShapeProps & { name: PresetShapeName })`, `line(input: LineInput)`.

### 6.1 Geometry

```ts
type GeometryInput =
  | { kind: "rect" }
  | { kind: "roundRect"; radius?: number | RadiusRef }
  | { kind: "ellipse" }
  | { kind: "path"; viewBox: { width: number; height: number }; commands: readonly PathCommand[] }
  | { kind: "line"; flipH?: boolean; flipV?: boolean };

type PathCommand =
  | { type: "M" | "L"; x: number; y: number }
  | { type: "Q"; cx: number; cy: number; x: number; y: number }
  | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  | { type: "Z" };
```

- Paths fill with the non-zero winding rule; author holes with reverse-wound contours. `path` accepts viewBox and commands as plain data and always produces non-zero path geometry.
- `roundRect` radius defaults to 12 px and accepts px or `theme.radii.*`. `radius` on a shape or surface style applies to rounded-rectangle geometry.
- `rect`, `ellipse`, and `path` have no paint until `style` or explicit fill/stroke/shadow is supplied. `shape({ geometry, ... })` combines arbitrary geometry with shape props.
- `presetShape` accepts names from `faslide shapes list`, throws `TypeError` immediately for an unknown name, creates native editable path geometry in a 100×100 viewBox with default box `[0,0,80,80]`, and leaves ID assignment to the compiler when omitted. Preset text uses the rectangular frame; keep labels short.

### 6.2 Surface cascade

Unpainted neutral baseline → `style` (theme handle or plain object) → node explicit `fill`, `stroke`, `shadow`, `radius`. Each explicit field overrides only itself. `null` makes fill transparent, removes stroke, or clears shadow respectively. Theme definitions are opt-in and never paint a shape automatically.

- `padding` in a surface style provides the default inset for embedded shape text. An explicit node `inset` overrides it. Padding never changes the outer frame.
- `fill` only with direct fields does not bring padding. No fill/stroke on `text(...)`; use a shape with `text` for a filled labeled container.
- Shape embedded text uses `text`, `textStyle`, `textColor`, `textAlign`, `verticalAlign`, `inset`, and `fit`. It has no direct font/size props; use a text style handle or plain text-style patch for `textStyle`, and `textColor` for an explicit color.

### 6.3 Lines

```ts
interface LineInput extends VisualProps {
  from: PointInput; to: PointInput;
  stroke?: StrokeValue; startArrow?: ArrowType; endArrow?: ArrowType;
  shadow?: ShadowValue;
}
function line(input: LineInput): ShapeSpec;
```

`line` builds a straight native editable line between two points (`[x,y]` or `{x,y}`). The frame is derived with a minimum width/height of 1 px and direction flips. When `stroke` is omitted it uses the plain neutral descriptor `{ color:"#111827", width:1, dash:"solid" }`; `stroke:null` hides the line. Arrow options belong to the line and its emitted stroke, not to reusable stroke descriptors. Fill is unset. Use an explicit `id` or the compiler's automatic ID; no arrow appears on non-line geometry.

### 6.4 Icons

```ts
// import { libraryIcon, type LibraryIconName, type IconOptions, type IconStroke } from "@faslide/sdk/icons";
type IconStroke = ColorValue | { color: ColorValue; width?: number };
interface IconOptions extends Animated {
  name: LibraryIconName; box?: BoxInput; stroke?: IconStroke; opacity?: number;
}
function libraryIcon(options: IconOptions): ShapeSpec;
```

- Names come from `faslide icons list`, a bundled Lucide outline catalog. Unknown names throw `TypeError` immediately. `LibraryIconName` is the compile-time union; no runtime name list is exported from the icon entry.
- Output is an editable native path shape with a 24×24 viewBox, default box `[0,0,28,28]`, no fill, and a single stroke.
- Omitted `stroke` uses neutral `#111827` at width 2. A color string/handle uses width 2. `{ color, width? }` supplies an explicit width, defaulting to 2. Width is non-negative and finite. `stroke:null` is invalid for icons.
- `id`, `motion`, and `opacity` forward like other visual nodes.

## 7. Images, formulas, layouts, groups

```ts
interface ImageSpec extends VisualProps {
  src: string; box?: BoxInput; fit?: "cover" | "contain";
  crop?: { left?: number; top?: number; right?: number; bottom?: number };
  alt?: string; radius?: number | RadiusRef; stroke?: StrokeValue; shadow?: ShadowValue;
}
function image(input: ImageSpec): ImageSpec;

interface FormulaSpec extends Identified {
  latex: string; box?: BoxInput; fontSize?: number; color?: ColorValue; align?: TextAlign; opacity?: number;
}
function formula(input: FormulaSpec): FormulaSpec;
```

- Images: `src` is a non-empty project-root-relative PNG/JPEG/GIF. `fit` defaults to `cover`; `contain` preserves full asset aspect. `crop` fractions clip each side; `radius` applies a rounded-rectangle mask. Outline uses `stroke` (same StrokeValue), with `shadow` and opacity. Missing/unsupported assets diagnose `ASSET_MISSING`/`ASSET_UNSUPPORTED`. Provide `alt` for informative images.
- Formulas: block `formula({ latex, box?, fontSize?, color?, align?, opacity? })` compiles LaTeX to native editable OMML. `fontSize` is a finite px value from 8 through 200. Formula nodes accept no `motion`. Invalid LaTeX produces `FORMULA_INVALID`. Complex formula rendering is a PowerPoint target-machine check.

### 7.1 Layout containers

```ts
type SizeInput = number | SpacingRef;
type StackAlign = "start" | "center" | "end" | "stretch";
interface StackSpec extends Identified { box: BoxInput; gap?: SizeInput; padding?: InsetsInput; align?: StackAlign; children: AuthorChildren }
interface RowSpec extends Identified { box: BoxInput; gap?: SizeInput; padding?: InsetsInput; align?: StackAlign; children: AuthorChildren }
interface GridSpec extends Identified {
  box: BoxInput; columns: number; gap?: SizeInput; columnGap?: SizeInput; rowGap?: SizeInput; padding?: InsetsInput; align?: StackAlign; children: AuthorChildren;
}
function stack(input: StackSpec): StackSpec;
function row(input: RowSpec): RowSpec;
function grid(input: GridSpec): GridSpec;
```

- `stack` lays children vertically; `row` lays them horizontally; `grid` divides into equal columns. `gap`, `columnGap`, `rowGap`, and `padding` use non-negative px or `theme.spacing.*`. Grid axis gaps override uniform `gap`.
- Box is required and must be valid. Content overflow diagnoses `LAYOUT_OVERFLOW`. Child boxes may be inferred according to container rules; explicit sizes make placement predictable. `growShape` text can increase its own height while siblings keep their positions.
- `align` controls cross-axis placement: stack horizontal, row vertical, grid vertical within each row. `stretch` is the default for stack/row and non-container grid items; explicit `start`, `center`, or `end` keeps intrinsic heights for grid children.
- Layout containers are compile-time authoring values. They accept only `id`, `box`, gaps/padding/alignment, grid columns, and `children`; they have no motion or opacity. Their children become ordinary positioned Scene nodes in order.

### 7.2 Native groups

```ts
interface GroupSpec extends VisualProps { box?: BoxInput; children: AuthorChildren }
function group(input: GroupSpec): GroupSpec;
```

A group is a selectable native PowerPoint group. Its children use the same canvas coordinates as the surrounding page; the compiler converts them to group-local coordinates. When `box` is omitted, bounds derive from the children's declared frames. `group.children` may contain any author nodes, including nested layouts (expanded before grouping) and nested groups.

- Group `opacity` from 0 through 1 applies when descendants are shapes, images, or ordinary groups. If any descendant is a native table, chart, or formula, explicit group opacity diagnoses `OPACITY_UNSUPPORTED`.
- Group `motion` animates the whole group when it is an eligible target. Descendant nodes inside a native group cannot carry individual motion.
- Visual nodes support `opacity` from 0 through 1, including text, shapes, images, formulas, and eligible groups. Tables and charts do not expose whole-object opacity.

## 8. Components and children

```ts
type AuthorNode = TextSpec | ShapeSpec | ImageSpec | FormulaSpec | TableSpec | ChartSpec | StackSpec | RowSpec | GridSpec | GroupSpec;
type AuthorChild = AuthorNode | false | null | undefined | readonly AuthorChild[];
type AuthorChildren = AuthorChild | readonly AuthorChildren[];
type Component<Props = Record<string, never>> = (props: Props) => AuthorChildren;
```

`slide.children`, `group.children`, and layout `children` accept `AuthorChildren`. The compiler flattens nested arrays depth-first in source order, drops `false`, `null`, and `undefined`, and diagnoses other truthy values with `DOC_INVALID` and the original child path. SDK builders do not flatten; arrays are inlined into the page as ordinary Scene nodes. Native grouping occurs only when a function returns `group(...)`.

`Component` is a compile-time function type. Ordinary project functions are the component mechanism: no hooks, registry, component runtime, or hidden theme context. Pass explicit props/styles or use normal lexical imports. Omitted IDs become deterministic per-page IDs such as `pageId:n0`, `pageId:n1` in preorder after flattening, including layout containers. Explicit IDs are preserved; duplicate explicit or generated IDs on one page diagnose `DOC_DUPLICATE_ID`. Repeated calls without explicit IDs do not collide. See [components.md](components.md).

## 9. Tables

```ts
interface TableStyleInput {
  header?: { fill?: FillValue; text?: TextStyleLike };
  body?: { fill?: FillValue; text?: TextStyleLike; stripeFill?: FillValue; stripeRows?: boolean };
  border?: StrokeValue;
  cellPadding?: number | SpacingRef | { horizontal?: number | SpacingRef; vertical?: number | SpacingRef };
}
type TableStyleLike = TableStyleInput | TableStyleRef;

interface TableColumnInput { width?: number; align?: TextAlign }
interface TableCellBordersInput { top?: StrokeValue; right?: StrokeValue; bottom?: StrokeValue; left?: StrokeValue }
interface CellInput {
  text: TextContent; style?: TextStyleLike;
  align?: TextAlign; verticalAlign?: VerticalAlign;
  fill?: FillValue; colSpan?: number; rowSpan?: number;
  borders?: TableCellBordersInput | null; padding?: InsetsInput;
}
interface TableSpec extends Animated {
  box?: BoxInput; columns: readonly (number | TableColumnInput)[];
  rows: readonly (readonly CellInput[])[]; style?: TableStyleLike;
  headerRows?: number; rowHeights?: readonly number[]; border?: StrokeValue;
}
function cell(input: CellInput): CellInput;
function table(input: TableSpec): TableSpec;
```

### 9.1 Table style resolution

- A referenced theme table-style handle is complete. A local plain `TableStyleInput` or custom theme entry resolves from the neutral table baseline; unspecified fields retain baseline values. The neutral baseline is readable independently of author theme text styles: header fill `#2456d6` with white header text, body fill `#ffffff` with dark `#111827` text, stripe fill `#f6f7f9`, non-default stripe off, border `#d5cdbd` width 1, cell padding horizontal 14 / vertical 10.
- `theme.tableStyles.default` uses theme tokens: header fill `primary`, header text role `tableHeader`, body fill `surface`, body text `tableBody`, declared stripe fill `background`, border token `border`, and padding 14/10. `stripeRows` is false unless explicitly `true`.
- `stripeRows:true` applies `stripeFill` on alternating body rows. `null` fill is transparent. `body.stripeFill` can be set independently while stripes stay off.
- In a plain local table style, `header.text` / `body.text` are TextStyleLike: a theme handle replaces that table role; a plain object patches only its fields over the active header/body role. Theme table configuration inline text objects materialize as complete theme roles.
- Custom dark header fills need an explicit light header text color. The engine does not guess contrast.
- `cellPadding` number or spacing handle applies to every cell; `{ horizontal, vertical }` supplies axis defaults; omitted axes keep neutral baseline values. Cell `padding` is an explicit InsetsInput overriding all table defaults.
- Table `border` overrides the style border as a whole; `border:null` removes all table borders. Cell `borders:null` clears all four sides; a side set to `null` clears only that side; omitted sides inherit the effective table border. Border strokes use the same `StrokeValue` shape, including color, width, dash, and opacity.

### 9.2 Grid and cell cascade

- Columns are numbers (fixed widths) or `{ width?, align? }`; unspecified widths share remaining width. `headerRows` defaults to 1 and is a non-negative integer. `rowHeights` are non-negative minimum heights; rows grow to fit wrapped content. Merged cells declare only the origin with `colSpan`/`rowSpan`; covered positions contain no placeholder cells.
- Each cell starts from its table style's complete header or body text role. Cell `style` is a text style: a plain object patches only provided fields over that role; a theme text-style handle replaces that role completely. Paragraphs inside the cell then follow the same inherited cascade as all text. Cell `align`, `verticalAlign`, `fill`, `borders`, and `padding` override their own presentation.
- Cell opacity and direct typography fields (`font`, `size`, `color`, `italic`, `underline`) are not part of `CellInput`; typography belongs in `style`. Whole-table opacity is unsupported and diagnoses `OPACITY_UNSUPPORTED`.
- Tables export as native editable `a:tbl`; cells remain native text. Numbers can infer end alignment for unstyled body cells; columns/cells can set alignment explicitly. Invalid merge structure diagnoses `TABLE_INVALID_STRUCTURE`.

## 10. Charts

```ts
interface ChartStyleInput {
  palette?: readonly ColorValue[];
  font?: FontRef;
  title?: TextStyleLike; label?: TextStyleLike; axis?: TextStyleLike; legend?: TextStyleLike;
  titleSize?: number; labelSize?: number; axisSize?: number; legendSize?: number;
  titleColor?: ColorValue; labelColor?: ColorValue; axisColor?: ColorValue; legendColor?: ColorValue; gridColor?: ColorValue;
}
type ChartStyleLike = ChartStyleInput | ChartStyleRef;

interface ValueSeries { name: string; values: readonly number[]; color?: ColorValue }
interface XYSeries extends ValueSeries { xValues: readonly number[] }
interface BubbleSeries extends XYSeries { sizeValues: readonly number[] }
interface OHLCSeries extends ValueSeries { openValues?: readonly number[]; highValues: readonly number[]; lowValues: readonly number[] }
interface ComboSeries extends ValueSeries { type: "column" | "line" | "area" }
interface ChartYAxis { title?: string; min?: number; max?: number; numberFormat?: "number" | "percent" | "integer" }

interface ChartCommon extends Animated {
  categories: readonly string[]; box?: BoxInput; title?: string;
  showLegend?: boolean; legendPosition?: "top" | "bottom" | "right"; showDataLabels?: boolean;
  style?: ChartStyleLike; yAxis?: ChartYAxis;
}
```

`ChartSpec` is the union of classic families over `ChartCommon`: `column`, `bar`, `line`, `area`, `waterfall` with `ValueSeries[]`; `pie`/`doughnut` with a single `ValueSeries` tuple; `scatter` with `XYSeries[]`; `bubble` with `BubbleSeries[]`; `radar` with `ValueSeries[]` and optional `radarStyle:"standard"|"marker"|"filled"`; `candlestick` with `OHLCSeries[]`; `combo` with `ComboSeries[]`.

Hierarchy families:

```ts
interface HierarchyNode { id?: string; name: string; value?: number; color?: ColorValue; children?: readonly HierarchyNode[] }
interface HierarchyChartSpec extends Animated {
  type: "treemap" | "sunburst"; nodes: readonly HierarchyNode[];
  name?: string; box?: BoxInput; title?: string; style?: ChartStyleLike;
  showLegend?: boolean; legendPosition?: "top" | "bottom" | "right"; showDataLabels?: boolean;
  labelContent?: "category" | "value"; levels?: number;
}
function chart(input: ChartSpec): ChartSpec;
```

### 10.1 Chart style semantics

- Omitted `style` uses the neutral chart baseline: font stack `__baseline` (MiSans), title/label/axis/legend sizes 20/13/12/13, colors `#17272b/#17272b/#52606a/#17272b`, grid `#d5cdbd`, and the neutral categorical palette. Authored theme chart styles apply only when referenced.
- A referenced chart style starts from the complete neutral title/label/axis/legend roles. `font` sets the default font role for all four; a role value then applies to that role: a theme text-style handle replaces it completely, and a plain local `TextStyleInput` patches only its explicit fields. Theme-configured inline text objects are materialized complete theme roles. Explicit `titleSize/titleColor`, `labelSize/labelColor`, `axisSize/axisColor`, `legendSize/legendColor` override the corresponding final role field. `gridColor` styles chart grid/axis chrome. `legendColor` controls legend text independently of labels.
- `palette` is the categorical palette for series and circular slices. A theme palette handle array such as `theme.chartPalettes.categorical` works as a plain local palette. An explicit `series.color` overrides that series. Default theme palette values do not auto-apply to unstyled charts.
- Resolved chart roles carry font family, size, color, italic, underline, tracking, and line-height metadata. Native chart XML emits the resolved font family, size, color, italic, underline, and tracking for titles, labels, axes, and legends. Chart text is single-line, so role line height remains resolved style metadata without changing native chart layout.
- `showLegend` defaults to true for classic charts; `legendPosition` defaults to bottom. Circular charts use `yAxis.numberFormat` for data-label number formatting. Combo overlays `column`/`line`/`area` series types on the same primary axes; there is no secondary axis option.
- Unknown options on the node, style, series, or hierarchy node diagnose `UNKNOWN_OPTION`; whole-chart opacity diagnoses `OPACITY_UNSUPPORTED`. Invalid data or unsupported chart types diagnose `CHART_INVALID_DATA` or `CHART_UNSUPPORTED_TYPE`.
- Classic chart families export native ChartML and an embedded workbook. `treemap` and `sunburst` export native Microsoft ChartEx parts and workbooks; they target modern desktop PowerPoint (Office 2016+) and depend on that application for final layout and label rendering. `waterfall` exports as a native stacked-column approximation with derived signed labels, without native connectors or total bars. Candlesticks accept consistent OHLC or HLC channel modes. A single circular series without explicit color cycles the categorical palette across slices.

## 11. Deck, sections, slides, backgrounds

```ts
interface BackgroundImage { image: string; fit?: "cover" | "contain"; crop?: { left?: number; top?: number; right?: number; bottom?: number }; opacity?: number }
type BackgroundInput = Exclude<FillValue, null> | BackgroundImage;

interface DeckInput {
  title: string; theme: Theme;
  size?: PageSizeInput;
  language?: string; author?: string; subject?: string;
  fontEmbedding?: "none" | "subset" | "full";
  defaults?: { background?: BackgroundInput };
  sections: readonly SectionSpec[];
}
interface SectionInput { id?: string; title?: string; background?: BackgroundInput; slides: readonly SlideSpec[] }
interface SlideInput { id?: string; background?: BackgroundInput; notes?: string; transition?: SlideTransition; children?: AuthorChildren }
type SlideTransition = "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom";

function defineDeck(input: DeckInput): DeckSpec;
function section(input: SectionInput): SectionSpec;
function slide(input: SlideInput): SlideSpec;
```

- `title` is required and non-empty. `theme` is the value returned by `defineTheme`. `size` defaults to `"16:9"` = 1280×720; `"4:3"` = 1024×768; a custom `{width,height}` must be positive finite.
- `defineDeck` consumes sections ordered left to right; each section contains slides ordered as authored. Omitted section/slide IDs receive deterministic IDs (`section-1`, `<sectionId>-slide-1`, …). Explicit IDs must be unique across sections and slides (`DOC_DUPLICATE_ID`).
- Background accepts a color/handle, `{color,opacity}`, plain `{kind:"linearGradient",angle,stops}`, or `{image,...}` with project-relative PNG/JPEG/GIF, fit, crop, and opacity. `null` is not a background. Slide background overrides section background, which overrides deck `defaults.background`; otherwise page background uses the theme `background` token.
- `notes` is a plain string for native speaker notes. `transition` is one of the six listed values and exports native page transition; an invalid value diagnoses `TRANSITION_UNSUPPORTED`.
- `fontEmbedding` defaults to `"subset"`. `"subset"` embeds used-glyph subsets of faces actually used by the compiled Scene; `"full"` embeds complete used faces; `"none"` disables embedding explicitly. The setting is authored per deck; there is no CLI override.

## 12. Motion

Motion is declared inline on a node as `motion: MotionSpec | readonly MotionSpec[]`. `MotionSpec` has `effect`, optional `start` (`"onClick"` default, `"withPrevious"`, `"afterPrevious"`), `duration` (1–600000 ms), `delay` (0–600000 ms), and effect parameters. Playback order follows node declaration order after flattening.

- Entrance/emphasis/exit effects: `appear`, `fadeIn`, `flyIn`, `wipe`, `zoom`, `pulse`, `grow`, `spin`, `fadeOut`, `disappear`, `flyOut`, `wipeOut`, `zoomOut`, `motionPath`.
- Parameters: `flyIn.from` and `flyOut.to` accept `top|right|bottom|left` (default bottom); `wipe`/`wipeOut.direction` accepts `up|right|down|left` (default down); `pulse.scale` defaults 1.08 and must be `>1` and `<=4`; `grow.scale` defaults 1.5 and must be `0.01..10`, not 1; `spin.degrees` defaults 360 and must be non-zero finite with absolute value `<=3600`; `motionPath.path` is `{ origin?:{x,y}, segments: readonly ({type:"L",x,y}|{type:"C",c1x,c1y,c2x,c2y,x,y})[] }`, non-empty, at most 32 segments, offsets as slide fractions. Instant effects reject `duration`.
- Allowed targets: eligible text/shape/image nodes, native tables and classic/chartex chart nodes, and native groups, provided the target contains no native formula and is not a child of a native group. Formula-bearing nodes include formula nodes, shapes/text with inline math, tables with formula cells, and groups containing any of those. Native table/chart nodes carry motion but no whole-object opacity.
- Rejected targets diagnose `MOTION_TARGET_UNSUPPORTED`: explicit motion on a formula node, a formula-bearing node, a layout container (stack/row/grid), or any node inside a native group. Animate an ordinary node or return a native `group` and animate the group. Slide transitions are independent of object motion.
- Invalid effect names, parameters, and unknown motion fields diagnose `MOTION_*` codes. Playback is a desktop PowerPoint target-machine behavior and should only be reported as observed when actually played there.

## 13. Output and diagnostics

`compileDeck(source, options?)` and `compileProject(entry, options?)` are compiler APIs used by tools; authors normally run `faslide build`. Compilation is deterministic for identical input, assets, and fonts. Errors block PPTX writing atomically and leave an existing output untouched. Scene contains resolved values only (actual hex colors, font stacks/roles, concrete geometry, logical runs) with no author handles.

Stable diagnostic codes include:

| Area | Codes |
|---|---|
| Options and ranges | `UNKNOWN_OPTION`, `VALUE_INVALID`, `DOC_INVALID`, `DOC_MISSING_FRAME`, `DOC_DUPLICATE_ID`, `LAYOUT_OVERFLOW` |
| Theme | `THEME_INVALID`, `THEME_INVALID_COLOR`, `THEME_UNKNOWN_FONT`, `THEME_UNKNOWN_ROLE`, `THEME_UNKNOWN_TYPE`, `THEME_UNKNOWN_SHADOW`, `THEME_REFERENCE_FOREIGN` |
| Fonts and assets | `FONT_MISSING`, `FONT_MISSING_GLYPH`, `ASSET_MISSING`, `ASSET_UNSUPPORTED` |
| Native lists | `LIST_INVALID_KIND`, `LIST_INVALID_LEVEL`, `LIST_INVALID_START` |
| Capability modifiers | `OPACITY_UNSUPPORTED`, `MOTION_TARGET_UNSUPPORTED`, `MOTION_INVALID`, `MOTION_EFFECT_UNSUPPORTED`, `MOTION_PARAM_INVALID`, `MOTION_TARGET_MISSING`, `TRANSITION_UNSUPPORTED` |
| Content formats | `FORMULA_INVALID`, `CHART_INVALID_DATA`, `CHART_UNSUPPORTED_TYPE`, `TABLE_INVALID_STRUCTURE`, `CAPABILITY_UNSUPPORTED` |

Diagnostics carry a code, severity, English message, and page/node context when available. Fix the authored value or structure rather than relying on a field being ignored.
