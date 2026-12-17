# FaSlide API Reference

`@faslide/sdk` builds plain authoring values and opaque theme handles; `faslide build` validates, normalizes, and exports native editable PowerPoint. Types below are exported from the SDK root unless noted. `readonly` arrays accept ordinary arrays too.

## 1. Runtime exports and values

```ts
// @faslide/sdk
defineTheme
defineDeck, section, slide
paragraph, span, inlineMath
text, shape, rect, roundRect, ellipse, path, presetShape, line, image, formula
cell, table, chart
stack, row, grid, group
// @faslide/sdk/icons
libraryIcon
```

```ts
type HexColor = `#${string}`;            // runtime: exactly six hex digits
type ColorValue = HexColor | ColorRef;
type StrokeDash = "solid" | "dash" | "dot";
type ArrowType = "none" | "triangle" | "stealth" | "diamond" | "oval";
// Every exported handle has this structure; the aliases below name its kind.
type Handle<K extends string, Name extends string = string> = { readonly kind: K; readonly name: Name; readonly theme: Theme };
type ColorRef<Name extends string = string> = Handle<"color", Name>; type FontRef<Name extends string = string> = Handle<"font", Name>; type ShadowRef<Name extends string = string> = Handle<"shadow", Name>;
type TextStyleRef<Name extends string = string> = Handle<"textStyle", Name>; type SurfaceStyleRef<Name extends string = string> = Handle<"surfaceStyle", Name>;
type TableStyleRef<Name extends string = string> = Handle<"tableStyle", Name>; type ChartStyleRef<Name extends string = string> = Handle<"chartStyle", Name>;
type NumberRef<K extends "spacing" | "radius" | "strokeWidth" = "spacing", Name extends string = string> = Handle<K, Name>;
type SpacingRef = NumberRef<"spacing">; type RadiusRef = NumberRef<"radius">; type StrokeWidthRef = NumberRef<"strokeWidth">;
```

- Hex colors and colors handles are local values. Bare token names (`"primary"`, `"body"`, `"soft"`, `"card"`) work only inside `defineTheme`. Outside it, use `theme.colors.primary`, `theme.fonts.heading`, `theme.spacing.md`, `theme.radii.card`, `theme.shadows.soft`, `theme.textStyles.title`, `theme.surfaceStyles.card`, `theme.tableStyles.report`, `theme.chartStyles.brand`, or literal values.
- Handles come only from `defineTheme`. A handle from another theme diagnoses `THEME_REFERENCE_FOREIGN`.
- Units are logical px at 96 DPI; default canvas 1280×720. Sizes, font sizes, and line heights are positive finite numbers. Widths, radii, padding, gaps, blur, and paragraph spacing are finite and non-negative. Opacity is finite in `[0,1]`. Angles, offsets, and tracking are finite. Invalid values are diagnosed, not clamped.

## 2. Drawing values

```ts
interface SolidFill { color: ColorValue; opacity?: number }
interface LinearGradientStop { position: number; color: ColorValue; opacity?: number }
interface LinearGradientFill { kind: "linearGradient"; angle: number; stops: readonly LinearGradientStop[] }
type FillValue = ColorValue | SolidFill | LinearGradientFill | null;
interface StrokeDescriptor { color: ColorValue; width?: number | StrokeWidthRef; dash?: StrokeDash; opacity?: number }
type StrokeValue = ColorValue | StrokeDescriptor | null;
interface ShadowDescriptor { color: ColorValue; blur: number; offsetX?: number; offsetY?: number; opacity?: number }
type ShadowValue = ShadowDescriptor | ShadowRef | null;
```

| Value | Color shorthand | Object form | `null` |
|---|---|---|---|
| `fill` | that color | `{color, opacity?}` solid or `{kind:"linearGradient", angle, stops}` | transparent |
| `stroke` | that color, width 1, solid | `{color, width?, dash?, opacity?}`; width defaults 1, dash `"solid"` | no stroke |
| `shadow` | — | `{color, blur, offsetX?, offsetY?, opacity?}`; blur ≥ 0, offsets default 0 | clear lower shadow |

Gradients require at least two stops with finite positions in `[0,1]`. Omitting fill/stroke/shadow inherits a referenced style; without one, nothing is painted. Descriptor keys are closed sets and diagnose `UNKNOWN_OPTION` when misspelled.

```ts
fill: { color: theme.colors.primary, opacity: 0.12 }
fill: { kind: "linearGradient", angle: 90, stops: [{ position: 0, color: theme.colors.primary }, { position: 1, color: "#FFFFFF" }] }
stroke: { color: theme.colors.border, width: theme.strokeWidths.hairline, dash: "dash", opacity: 0.8 }
shadow: theme.shadows.soft
```

## 3. Theme

```ts
type FontDefinitionInput = string | { file: string };
interface ShadowTokenInput { color: string | ColorRef; blur: number; offsetX?: number; offsetY?: number; opacity?: number }
interface ChartPalettesInput { categorical?: readonly HexColor[] }
interface ThemeInput {
  name?: string; colors: Record<string, string>; fonts?: Record<string, FontDefinitionInput>;
  spacing?: Record<string, number>; radii?: Record<string, number>; strokeWidths?: Record<string, number>;
  shadows?: Record<string, ShadowTokenInput>; chartPalettes?: ChartPalettesInput;
  textStyles?: Record<string, ThemeTextStyleInput>; surfaceStyles?: Record<string, ThemeSurfaceStyleInput>;
  tableStyles?: Record<string, ThemeTableStyleInput>; chartStyles?: Record<string, ThemeChartStyleInput>;
}
type DefineThemeInput = ThemeInput; function defineTheme(input: ThemeInput): Theme;
```

A theme exposes readonly handle maps `colors`, `fonts`, `spacing`, `radii`, `strokeWidths`, `shadows`, `chartPalettes.categorical`, `textStyles`, `surfaceStyles`, `tableStyles`, and `chartStyles`. Defining values never applies them; reference the handles you want.

**Color rules.** `colors` requires strict hex values for `background,surface,text,muted,primary,onPrimary,border`. Optional `accent,onAccent,positive,warning,danger,info` derive when absent: accent = primary, onAccent = higher-contrast black/white, status colors depend on background luminance, onPrimary defaults to white. Custom keys are allowed. Defaults: `background/surface #ffffff`, `text #111827`, `muted #52606d`, `primary #2456d6`, `onPrimary #ffffff`, `accent #2456d6`, `onAccent #ffffff`, `border #d7dde8`, `positive #15803d`, `warning #b45309`, `danger #dc2626`, `info #2563eb`.

**Built-in defaults.**

`DefaultColorName`, `DefaultFontName`, `DefaultTextStyleName`, `DefaultSurfaceStyleName`, `DefaultSpacingName`, `DefaultRadiusName`, `DefaultStrokeWidthName`, and `DefaultShadowName` are literal-union helper types of built-in keys.

| Tokens | Defaults |
|---|---|
| `fonts` | `heading,body,emphasis,mono` = `"MiSans"` |
| `spacing` | `xs 4, sm 8, md 16, lg 24, xl 32, xxl 48, huge 64` |
| `radii` | `none 0, sm 4, md 12, lg 20, xl 28, pill 9999` |
| `strokeWidths` | `hairline 1, regular 1.5, strong 2` |
| `shadows` | `soft {#000000, blur 24, offsetY 8, opacity .08}`, `lifted {#000000, blur 36, offsetY 14, opacity .12}` |
| `textStyles` | `display,h1,h2,h3,eyebrow,lead,body,small,caption,metric,tableHeader,tableBody` |
| `surfaceStyles` | `card {fill:"surface",stroke:{color:"border",width:1},shadow:"soft"}`, `plain {}` |
| `chartStyles.default` | font `body`; title/label/axis/legend sizes `20/13/12/13`; colors `text/text/muted/text`; grid `border` |
| neutral chart data | categorical `#2456d6,#b4532a,#1f6b4f,#5b6d9e,#8a5d8c,#3f7e8c`; `theme.chartPalettes.categorical` exposes only colors configured in `chartPalettes` |

Default `tableStyles.default` is defined under [Tables](#7-tables). Token/style keys match `^[A-Za-z][A-Za-z0-9_-]*$`. Unknown configuration keys are errors.

### 3.1 Fonts

```ts
defineTheme({
  colors: { background: "#FFFFFF", surface: "#FFFFFF", text: "#111827", muted: "#52606D", primary: "#1F3A93", onPrimary: "#FFFFFF", border: "#D7DDE8" },
  fonts: { heading: "Source Han Serif CN", body: "MiSans", brand: { file: "assets/fonts/Brand-Regular.ttf" } },
  textStyles: { title: { font: "heading", size: 56, lineHeight: 1.12, color: "text" } },
});
```

- A string is an exact canonical family printed by `faslide fonts list`.
- A local font is `{file}` only, project-root-relative `.ttf` or `.otf`; its family comes from the bytes.
- Inside `defineTheme`, text/table/chart styles may use a font role name string. Nodes and local styles accept only `theme.fonts.<role>` handles.
- `build` never downloads fonts. Fetch selected families explicitly with `faslide fonts fetch <family...>`.

### 3.2 Typography, surfaces, tables, charts in a theme

```ts
interface TextStyleInput { font?: FontRef; size?: number; lineHeight?: number; tracking?: number; color?: ColorValue; italic?: boolean; underline?: boolean }
type TextStyleLike = TextStyleInput | TextStyleRef;
type ThemeColorValue = string | ColorRef;
type ThemeTextStyleInput = Omit<TextStyleInput, "font" | "color"> & { font?: string | FontRef; color?: ThemeColorValue };
type ThemeTextStyleLike = ThemeTextStyleInput | TextStyleRef | string;
interface ThemeSolidFill { color: ThemeColorValue; opacity?: number }; interface ThemeLinearGradientStop { position: number; color: ThemeColorValue; opacity?: number }
interface ThemeLinearGradientFill { kind: "linearGradient"; angle: number; stops: readonly ThemeLinearGradientStop[] }
type ThemeFillValue = ThemeColorValue | ThemeSolidFill | ThemeLinearGradientFill | null;
interface ThemeStrokeDescriptor { color: ThemeColorValue; width?: number | StrokeWidthRef | string; dash?: StrokeDash; opacity?: number }
type ThemeStrokeValue = ThemeColorValue | ThemeStrokeDescriptor | null;
interface ThemeShadowDescriptor { color: ThemeColorValue; blur: number; offsetX?: number; offsetY?: number; opacity?: number }
type ThemeShadowValue = ThemeShadowDescriptor | ShadowRef | string | null;
type ThemeInsetsInput = number | SpacingRef | string | Partial<Record<"top" | "right" | "bottom" | "left", number | SpacingRef | string>>;
interface Insets { top: number; right: number; bottom: number; left: number }; type InsetsInput = number | SpacingRef | Partial<Insets>;
interface SurfaceStyleInput { fill?: FillValue; stroke?: StrokeValue; shadow?: ShadowValue; radius?: number | RadiusRef; padding?: InsetsInput }
type SurfaceStyleLike = SurfaceStyleInput | SurfaceStyleRef;
interface ThemeSurfaceStyleInput { fill?: ThemeFillValue; stroke?: ThemeStrokeValue; shadow?: ThemeShadowValue; radius?: number | RadiusRef | string; padding?: ThemeInsetsInput }
interface TableHeaderStyleInput { fill?: FillValue; text?: TextStyleLike }
interface TableBodyStyleInput { fill?: FillValue; text?: TextStyleLike; stripeFill?: FillValue; stripeRows?: boolean }
interface CellPaddingAxes { horizontal?: number | SpacingRef; vertical?: number | SpacingRef }
interface TableStyleInput { header?: TableHeaderStyleInput; body?: TableBodyStyleInput; border?: StrokeValue; cellPadding?: CellPaddingInput }
type TableStyleLike = TableStyleInput | TableStyleRef;
type CellPaddingInput = number | SpacingRef | CellPaddingAxes;
interface ThemeTableHeaderStyleInput { fill?: ThemeFillValue; text?: ThemeTextStyleLike }
interface ThemeTableBodyStyleInput { fill?: ThemeFillValue; text?: ThemeTextStyleLike; stripeFill?: ThemeFillValue; stripeRows?: boolean }
interface ThemeCellPaddingAxes { horizontal?: number | SpacingRef | string; vertical?: number | SpacingRef | string }
type ThemeCellPaddingInput = number | SpacingRef | string | ThemeCellPaddingAxes;
interface ThemeTableStyleInput { header?: ThemeTableHeaderStyleInput; body?: ThemeTableBodyStyleInput; border?: ThemeStrokeValue; cellPadding?: ThemeCellPaddingInput }
interface ChartStyleInput {
  palette?: readonly ColorValue[]; font?: FontRef; title?: TextStyleLike; label?: TextStyleLike; axis?: TextStyleLike; legend?: TextStyleLike;
  titleSize?: number; labelSize?: number; axisSize?: number; legendSize?: number; titleColor?: ColorValue; labelColor?: ColorValue; axisColor?: ColorValue; legendColor?: ColorValue; gridColor?: ColorValue;
}
type ChartStyleLike = ChartStyleInput | ChartStyleRef;
interface ThemeChartStyleInput {
  palette?: readonly ThemeColorValue[]; font?: string | FontRef; title?: ThemeTextStyleLike; label?: ThemeTextStyleLike; axis?: ThemeTextStyleLike; legend?: ThemeTextStyleLike;
  titleSize?: number; labelSize?: number; axisSize?: number; legendSize?: number; titleColor?: ThemeColorValue; labelColor?: ThemeColorValue; axisColor?: ThemeColorValue; legendColor?: ThemeColorValue; gridColor?: ThemeColorValue;
}
```

- **Theme text roles:** each `textStyles.*` entry may be partial and materializes to a complete role: theme `body` font role, size 18, line height 1.4, color `theme.colors.text`, tracking 0, italic/underline false. It inherits no other named role. `theme.textStyles.*` is always a complete handle.
- **Theme strings:** inside theme configuration they name that theme's tokens—colors, font roles, stroke-width roles, shadow tokens, radius tokens, spacing tokens, text-style roles. Theme shadows are plain descriptors; a named shadow string references a defined token (default or `shadows.*`).
- **Insets:** number or spacing handle applies to all four sides; `{top?,right?,bottom?,left?}` sets omitted sides to 0; `undefined` inherits. `cellPadding` axes default to the table baseline axis when omitted.
- **Theme surface styles:** missing fields are unset; `null` clears paint/stroke/shadow. Radius applies to rounded rectangles. Padding is the default inset for embedded shape text.
- **Theme table styles:** missing fields fall back to the neutral table baseline. `header.text`/`body.text` accept a named theme role, a `TextStyleRef`, or an inline complete `ThemeTextStyleInput`. `cellPadding` accepts a uniform value or horizontal/vertical axes.
- **Theme chart styles:** styles resolve title/label/axis/legend roles. `font` sets the default font for all four; a named role, inline theme role, or handle supplies a complete role for its part; explicit `*Size` and `*Color` override the final role. `palette` is the categorical palette; `legendColor` styles legend text independently of `labelColor`. Declared theme values remain opt-in.

## 4. Text, typography, and lists

```ts
interface SpanProps { font?: FontRef; color?: ColorValue; italic?: boolean; underline?: boolean }
interface InlineSpan extends SpanProps { readonly text: string }
interface InlineMath { readonly latex: string }
type InlinePart = string | InlineSpan | InlineMath;
type TextAlign = "start" | "center" | "end";
type VerticalAlign = "top" | "middle" | "bottom";
type TextFit = "fixed" | "growShape";
interface ListInput { kind: "bullet" | "number"; level?: number; start?: number }
interface Paragraph extends TextStyleInput { style?: TextStyleLike; parts: readonly InlinePart[]; align?: TextAlign; list?: ListInput; spaceBefore?: number; spaceAfter?: number }
type TextContent = string | Paragraph | readonly (string | Paragraph)[];
function span(text: string, props?: SpanProps): InlineSpan;
function inlineMath(latex: string): InlineMath;
function paragraph(input: Paragraph): Paragraph;
interface TextSpec extends TextStyleInput {
  id?: string; motion?: MotionSpec | readonly MotionSpec[]; opacity?: number; box?: BoxInput; text: TextContent; style?: TextStyleLike;
  align?: TextAlign; verticalAlign?: VerticalAlign; inset?: InsetsInput; fit?: TextFit;
}
function text(input: TextSpec): TextSpec;
```

Create paragraphs, spans, and inline math with their builders; they attach non-enumerable identity to the returned plain data. Strings are direct content.

### 4.1 Cascade

The neutral node baseline is MiSans, size 18, line height 1.4, color `#111827`, tracking 0, upright, no underline.

1. **Node:** neutral baseline → node `style` → explicit node typography properties. A `TextStyleRef` handle replaces the complete role. A plain `TextStyleInput` patches only written fields.
2. **Paragraph:** inherited node role → paragraph `style` → explicit paragraph typography/color properties. A handle replaces the inherited role; a plain object patches only its fields. With no paragraph `style`, inherited font/size/color/tracking/decorations persist.
3. **Inline span:** overrides only `font`, `color`, `italic`, `underline` on the paragraph role. Explicit `false` clears a decoration. Span `size` and `tracking` are rejected.

`undefined` inherits. `null` is invalid for text properties. Invalid values never reset unrelated inherited properties. Synthesized roles are interned by all effective properties.

### 4.2 Paragraphs, formulas, overflow

- Defaults: `align:"start"`, `verticalAlign:"top"`, `fit:"fixed"`. A string in `text()` splits on `\n` into ordinary paragraphs; arrays mix strings and `paragraph(...)` values. Empty content produces one empty paragraph.
- A paragraph containing only one `inlineMath(...)` exports native display OMML (`m:oMathPara`). Mixed text/formula paragraphs keep inline OMML (`m:oMath`) in the same `<a:p>`.
- `fit:"fixed"` reports `LAYOUT_OVERFLOW` when measured content exceeds the frame. `"growShape"` increases only that node's height. Text never auto-shrinks. `verticalAlign:"middle"` centers typographic line boxes.

### 4.3 Native lists

- `paragraph.list`: `kind` is `"bullet"` or `"number"`; `level` is integer `0..8` (default 0); `start` is a positive integer for numbered items only (default 1). Invalid input diagnoses `LIST_INVALID_KIND`, `LIST_INVALID_LEVEL`, or `LIST_INVALID_START`.
- `parts` hold only authored content. The engine stores no `"• "` or `"1. "` prefix. Scene keeps complete `logicalRuns`; one logical paragraph exports one `<a:p>` and PowerPoint performs wrapping. Newlines inside a paragraph emit `<a:br/>`.
- Indentation comes from the effective font size: `hanging = round(fontSize*1.5, 2)` px, `indent = hanging*(level+1)`. Bullets rotate `• ◦ ▪ –` by level with Arial `buFont`/`buChar`; numbers use Arial `buFont` and `<a:buAutoNum type="arabicPeriod">`.
- Consecutive numbered paragraphs at the same authored level continue counting. A bullet, ordinary paragraph, level change, or explicit `start` begins a new run. Explicit `start` restarts even on a continuation item, including `start:1` or reusing the previous start.
- Native output follows PowerPoint's grouping rules: every item in a run starting at `k>1` carries `startAt="k"`; default runs starting at 1 omit it. When adjacent restarted runs would otherwise share a native identity, the later run gets a distinct native `lvl` while its authored `level`, indentation, and geometry stay unchanged. Ordinary paragraphs use `<a:buNone/>` and no hanging indent.

## 5. Shapes, lines, icons

```ts
interface Identified { id?: string }; interface Animated extends Identified { motion?: MotionSpec | readonly MotionSpec[] }; interface VisualProps extends Animated { opacity?: number }
type Box = { x: number; y: number; width: number; height: number }; type BoxInput = [number, number, number, number] | Box;
type PointInput = [number, number] | { x: number; y: number };
type PageSizeInput = "16:9" | "4:3" | { width: number; height: number };
type SizeInput = number | SpacingRef;
type RadiusInput = number | RadiusRef;
type StrokeWidthInput = number | StrokeWidthRef;
interface ShapeSpec extends VisualProps {
  geometry: GeometryInput; box?: BoxInput; style?: SurfaceStyleLike; fill?: FillValue; stroke?: StrokeValue; shadow?: ShadowValue; radius?: RadiusInput;
  text?: TextContent; textStyle?: TextStyleLike; textColor?: ColorValue; textAlign?: TextAlign; verticalAlign?: VerticalAlign; inset?: InsetsInput; fit?: TextFit;
}
type ShapeProps = Omit<ShapeSpec, "geometry">;
function shape(input: ShapeSpec): ShapeSpec;
function rect(input?: ShapeProps): ShapeSpec;
function roundRect(input?: ShapeProps & { radius?: RadiusInput }): ShapeSpec;
function ellipse(input?: ShapeProps): ShapeSpec;
function path(input: ShapeProps & { viewBox:{width:number;height:number}; commands:readonly PathCommand[] }): ShapeSpec;
function presetShape<N extends PresetShapeName>(input: ShapeProps & { name: N; adjustments?: Partial<Record<PresetAdjustmentName<N>, number>> }): ShapeSpec;
```

```ts
type PathCommand =
  | { type: "M" | "L"; x: number; y: number }
  | { type: "Q"; cx: number; cy: number; x: number; y: number }
  | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  | { type: "Z" };
type GeometryInput =
  | { kind: "rect" } | { kind: "ellipse" }
  | { kind: "roundRect"; radius?: RadiusInput }
  | { kind: "preset"; name: PresetShapeName; adjustments?: Readonly<Record<string, number>> }
  | { kind: "path"; viewBox:{width:number;height:number}; commands:readonly PathCommand[] }
  | { kind: "line"; flipH?: boolean; flipV?: boolean };
```

- **Surface cascade:** unpainted → `style` → explicit `fill`, `stroke`, `shadow`, `radius`. Each field overrides only itself; `null` clears paint/stroke/shadow. Style `radius` applies to rounded-rectangle geometry. `padding` supplies embedded text's default `inset`; explicit node `inset` wins.
- `roundRect` radius defaults to 12 px. `path` uses non-zero winding; author holes with reverse-wound contours. `presetShape` accepts the 177 official non-connector `ST_ShapeType` names printed by `faslide shapes list`, throws `TypeError` for unknown names, defaults `box` to `[0,0,80,80]`, and lets the compiler assign an ID when omitted. Preset geometry is stored as `kind:"preset"` and exported directly as native `a:prstGeom`; it is not converted to a custom path. Embedded text uses the preset's official `textRect` for layout and overflow checks. Connector presets are intentionally excluded; use `line()` for straight connectors.
- `presetShape.adjustments` accepts official adjustment names such as `adj`, `adj1`, `adj2`, `hf`, or `vf`. TypeScript suggests only the keys supported by the selected shape. Values are finite numbers in OOXML adjustment units; omitted keys retain official defaults. Explicit values export as native `<a:avLst><a:gd name="..." fmla="val ..."/></a:avLst>`, and the compiler recomputes `textRect` from the effective adjustments before measuring text.
- **Embedded shape text** uses `text`, `textStyle`, `textColor`, `textAlign`, `verticalAlign`, `inset`, `fit`. Typography comes from a text-style handle or plain patch; shapes have no direct `font`/`size` props.

### 5.1 Lines and icons

```ts
interface LineInput extends VisualProps {
  from: PointInput; to: PointInput; stroke?: StrokeValue;
  startArrow?: ArrowType; endArrow?: ArrowType; shadow?: ShadowValue;
}
function line(input: LineInput): ShapeSpec;
// import { libraryIcon, type LibraryIconName, type IconOptions, type IconStroke } from "@faslide/sdk/icons";
type IconStroke = ColorValue | { color: ColorValue; width?: number };
interface IconOptions extends Animated { name: LibraryIconName; box?: BoxInput; stroke?: IconStroke; opacity?: number }
function libraryIcon(options: IconOptions): ShapeSpec;
```

- `line` is straight only. Frame comes from endpoints with minimum 1 px extent and direction flips. Fill is unset. Omitted `stroke` uses `{color:"#111827",width:1,dash:"solid"}`; `stroke:null` hides it. Arrows belong only to lines.
- `libraryIcon` builds a native editable outline path in a 24×24 viewBox, default `box:[0,0,28,28]`, no fill. Names come from `faslide icons list`; unknown names throw `TypeError`. Omitted stroke is `#111827` width 2; a color/handle uses width 2; `{color,width?}` defaults width to 2 and rejects negative/non-finite values. `stroke:null` is invalid. `id`, `motion`, `opacity` forward normally.

## 6. Images, formulas, layouts, components

```ts
interface ImageSpec extends VisualProps { src: string; box?: BoxInput; fit?: "cover" | "contain"; crop?: { left?: number; top?: number; right?: number; bottom?: number }; alt?: string; radius?: RadiusInput; stroke?: StrokeValue; shadow?: ShadowValue }
function image(input: ImageSpec): ImageSpec;
interface FormulaSpec { id?: string; opacity?: number; latex: string; box?: BoxInput; fontSize?: number; color?: ColorValue; align?: TextAlign }
function formula(input: FormulaSpec): FormulaSpec;
type StackAlign = "start" | "center" | "end" | "stretch";
interface StackSpec { readonly box: BoxInput; gap?: SizeInput; padding?: InsetsInput; align?: StackAlign; children: AuthorChildren; id?: string }
interface RowSpec { readonly box: BoxInput; gap?: SizeInput; padding?: InsetsInput; align?: StackAlign; children: AuthorChildren; id?: string }
interface GridSpec { readonly box: BoxInput; columns: number; gap?: SizeInput; columnGap?: SizeInput; rowGap?: SizeInput; padding?: InsetsInput; align?: StackAlign; children: AuthorChildren; id?: string }
interface GroupSpec extends VisualProps { box?: BoxInput; children: AuthorChildren }
function stack(input: StackSpec): StackSpec;
function row(input: RowSpec): RowSpec;
function grid(input: GridSpec): GridSpec;
function group(input: GroupSpec): GroupSpec;
```

- **Images:** project-relative PNG/JPEG/GIF. `fit` defaults `"cover"`; `contain` preserves the whole asset. `crop` clips each side by fraction; `radius` creates a rounded rectangular mask. Outline uses `stroke`, plus `shadow` and opacity. Missing/unsupported assets diagnose `ASSET_MISSING`/`ASSET_UNSUPPORTED`. Add `alt` for informative images.
- **Formulas:** `latex` compiles to native editable OMML; invalid input diagnoses `FORMULA_INVALID`. Defaults: `fontSize:32` (valid 8–200 px), color theme `text`, `align:"center"`. Formula nodes support opacity but no motion.
- **Layout:** `stack` lays out vertically, `row` horizontally, `grid` in equal columns. `box` is required. Gaps/padding accept non-negative px or spacing handles (default 0); grid axis gaps override `gap`; `columns` is a positive integer. `align` controls stack horizontal, row vertical, or grid vertical placement within a row; default stretch (containers keep explicit heights when align is omitted). Overflow diagnoses `LAYOUT_OVERFLOW`; missing frames diagnose `DOC_MISSING_FRAME`. Layouts are compile-time only: they accept `id` but no motion/opacity/paint.
- **Native groups:** `group` remains one selectable native group. Children use canvas coordinates and are converted to group-local coordinates; `box` defaults to descendants' bounds. Opacity applies only for shape/image/ordinary-group descendants; a native table, chart, or formula inside with explicit opacity diagnoses `OPACITY_UNSUPPORTED`. Group motion animates the whole group; descendants inside a group cannot receive individual motion.

```ts
type AuthorNode = TextSpec | ShapeSpec | ImageSpec | FormulaSpec | TableSpec | ChartSpec | StackSpec | RowSpec | GridSpec | GroupSpec;
type AuthorChild = AuthorNode | false | null | undefined | readonly AuthorChild[];
type AuthorChildren = AuthorChild | readonly AuthorChildren[];
type Component<Props = Record<string, never>> = (props: Props) => AuthorChildren;
```

`slide`, `group`, and layout children accept `AuthorChildren`. The compiler flattens arrays depth-first in order, drops `false`/`null`/`undefined`, and diagnoses other truthy values with `DOC_INVALID` and the path. A function returning nodes is an inline function component; only `group(...)` creates a native group. There is no runtime component registry or hidden theme context. ID-less nodes get deterministic preorder IDs `${pageId}:n0`, `n1`, … after flattening (including layout containers); explicit IDs are preserved. Duplicate explicit/generated page IDs diagnose `DOC_DUPLICATE_ID`. See [components.md](components.md).

## 7. Tables

```ts
interface TableColumnInput { width?: number; align?: TextAlign }
interface TableCellBordersInput { top?: StrokeValue; right?: StrokeValue; bottom?: StrokeValue; left?: StrokeValue }
interface CellInput { text: TextContent; style?: TextStyleLike; align?: TextAlign; verticalAlign?: VerticalAlign; fill?: FillValue; colSpan?: number; rowSpan?: number; borders?: TableCellBordersInput | null; padding?: InsetsInput }
interface TableSpec extends Animated {
  box?: BoxInput; columns: readonly (number | TableColumnInput)[]; rows: readonly (readonly CellInput[])[];
  style?: TableStyleLike; headerRows?: number; rowHeights?: readonly number[]; border?: StrokeValue;
}
function cell(input: CellInput): CellInput;
function table(input: TableSpec): TableSpec;
```

- `theme.tableStyles.default` is `{ header:{fill:"primary",text:"tableHeader"}, body:{fill:"surface",text:"tableBody",stripeFill:"background"}, border:{color:"border",width:1}, cellPadding:{horizontal:14,vertical:10} }`. `stripeRows` defaults to `false`; enable it explicitly with `true`.
- **Baseline and styles:** omitting `style` uses the neutral baseline: header fill `#2456d6` with white heading text; body fill `#ffffff` with dark `#111827` text; stripe fill `#f6f7f9`; border `#d5cdbd` width 1; padding horizontal 14 / vertical 10. A local plain `TableStyleInput` or custom theme entry starts from this baseline; unspecified fields retain it. Referenced theme handles are complete.
- In a plain local table style, `header.text`/`body.text` are TextStyleLike: a handle replaces the role; a plain object patches only its fields over the starting header/body role. Custom dark header fills need explicit light header text; contrast is not guessed.
- **Cells:** each starts from the effective complete header or body role. Cell `style` is a text style: a plain object patches only provided fields; a theme handle replaces the role completely. Cell `align`, `verticalAlign`, `fill`, `colSpan`, `rowSpan`, `borders`, and `padding` override their own presentation. Supplying direct `font/size/color/...` on a cell diagnoses `UNKNOWN_OPTION`.
- **Borders/padding/layout:** table `border` overrides the style; `null` removes all table borders. Cell `borders:null` clears all four sides, a side `null` clears only that side, omitted sides inherit the table border. Border values use `StrokeValue`, including dash/opacity. Cell `padding` is an InsetsInput override. Columns accept fixed numbers or `{width?,align?}`; unspecified widths share remaining width. `headerRows` defaults to 1; `rowHeights` are minimums and rows grow for wrapped text. Merged cells declare only the origin with positive integer `colSpan`/`rowSpan`. Invalid structure diagnoses `TABLE_INVALID_STRUCTURE`. Tables and cells export as native editable XML; whole-table opacity is unsupported.

## 8. Charts

```ts
type ValueSeries = { name: string; values: readonly number[]; color?: ColorValue };
type XYSeries = ValueSeries & { xValues: readonly number[] };
type BubbleSeries = XYSeries & { sizeValues: readonly number[] };
type OHLCSeries = ValueSeries & { openValues?: readonly number[]; highValues: readonly number[]; lowValues: readonly number[] };
type ComboSeries = ValueSeries & { type: "column" | "line" | "area" };
interface ChartYAxis { title?: string; min?: number; max?: number; numberFormat?: "number" | "percent" | "integer" }
interface ChartCommon extends Animated {
  categories: readonly string[]; box?: BoxInput; title?: string; showLegend?: boolean;
  legendPosition?: "top" | "bottom" | "right"; showDataLabels?: boolean; style?: ChartStyleLike; yAxis?: ChartYAxis;
}
type ClassicChartType = "column" | "bar" | "line" | "area" | "pie" | "doughnut" | "scatter" | "bubble" | "radar" | "candlestick" | "waterfall" | "combo";
type ChartType = ClassicChartType | "treemap" | "sunburst";
type ClassicChartSpec = ChartCommon & (
  | { type: "column" | "bar" | "line" | "area" | "waterfall"; series: readonly ValueSeries[] }
  | { type: "pie" | "doughnut"; series: readonly [ValueSeries] }
  | { type: "scatter"; series: readonly XYSeries[] }
  | { type: "bubble"; series: readonly BubbleSeries[] }
  | { type: "radar"; series: readonly ValueSeries[]; radarStyle?: "standard" | "marker" | "filled" }
  | { type: "candlestick"; series: readonly OHLCSeries[] }
  | { type: "combo"; series: readonly ComboSeries[] }
);
interface HierarchyNode { id?: string; name: string; value?: number; color?: ColorValue; children?: readonly HierarchyNode[] }
interface HierarchyChartSpec extends Animated {
  type: "treemap" | "sunburst"; nodes: readonly HierarchyNode[]; name?: string; box?: BoxInput; title?: string;
  style?: ChartStyleLike; showLegend?: boolean; legendPosition?: "top" | "bottom" | "right";
  showDataLabels?: boolean; labelContent?: "category" | "value"; levels?: number;
}
type ChartSpec = ClassicChartSpec | HierarchyChartSpec;
function chart(input: ChartSpec): ChartSpec;
```

- **Unstyled baseline:** font stack `__baseline` (MiSans), title/label/axis/legend sizes 20/13/12/13, colors `#17272b/#17272b/#52606a/#17272b`, legend color `#17272b`, grid `#d5cdbd`, and the neutral categorical palette. Referenced theme chart styles apply only by explicit `style`.
- **Referenced style:** title/label/axis/legend start from those complete neutral roles. Style `font` sets the default font for all four. Each role input then applies: a theme handle replaces it completely; a plain local `TextStyleInput` patches only provided fields; inline theme-configured roles materialize as complete theme roles. Explicit `titleSize/titleColor`, `labelSize/labelColor`, `axisSize/axisColor`, `legendSize/legendColor` override final role fields. `legendColor` controls legend text independently. Native XML emits role font family, size, color, italic, underline, and tracking for single-line text; role line height stays style metadata.
- **Palette/series:** `palette` is the categorical palette; `theme.chartPalettes.categorical` is an explicit handle array. Uncolored series/slices use the palette; explicit `series.color` overrides. Circular charts cycle palette colors across slices unless one explicit color is given. Combo series types share the primary axes.
- **Defaults:** classic charts use `showLegend:true`, `legendPosition:"bottom"`, `showDataLabels:false`, and `radarStyle:"marker"`. Hierarchy charts default to `showLegend:false`, `showDataLabels:true`, `labelContent:"category"`, and optional `name` `"Area"`/`"Hierarchy"`; `levels` limits displayed hierarchy depth.
- **Data rules:** classic and hierarchy charts export native ChartML/ChartEx with embedded workbooks. `treemap`/`sunburst` target desktop PowerPoint 2016+ and depend on it for final layout. `waterfall` is a native stacked-column approximation with derived signed labels and no native connectors/totals. Candlesticks require consistent OHLC or HLC channels. Invalid data/types diagnose `CHART_INVALID_DATA`/`CHART_UNSUPPORTED_TYPE`; unknown options including secondary-axis or opacity settings diagnose `UNKNOWN_OPTION`/`OPACITY_UNSUPPORTED`. Whole-chart opacity is unsupported.

## 9. Deck, slides, backgrounds, motion

```ts
interface BackgroundImage { image: string; fit?: "cover" | "contain"; crop?: { left?: number; top?: number; right?: number; bottom?: number }; opacity?: number }
type BackgroundInput = Exclude<FillValue, null> | BackgroundImage;
type SlideTransition = "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom";
interface DeckDefaults { background?: BackgroundInput }
interface SlideInput { id?: string; background?: BackgroundInput; notes?: string; transition?: SlideTransition; children?: AuthorChildren }
interface SectionInput { id?: string; title?: string; background?: BackgroundInput; slides: readonly SlideSpec[] }
interface DeckInput {
  title: string; theme: Theme; size?: PageSizeInput; language?: string; author?: string; subject?: string;
  fontEmbedding?: "none" | "subset" | "full"; defaults?: DeckDefaults; sections: readonly SectionSpec[];
}
interface SlideSpec extends Omit<SlideInput, "children"> { readonly children: AuthorChildren }
interface SectionSpec extends Omit<SectionInput, "slides"> { readonly slides: readonly SlideSpec[] }
interface DeckSpec extends Omit<DeckInput, "sections"> { readonly sections: readonly SectionSpec[] }
function defineDeck(input: DeckInput): DeckSpec;
function section(input: SectionInput): SectionSpec;
function slide(input: SlideInput): SlideSpec;
```

- `title` is required non-empty; `theme` is a `defineTheme` handle. `size` defaults `"16:9"` = 1280×720; `"4:3"` = 1024×768; custom `{width,height}` must be positive finite. Sections and slides evaluate in authored order. Omitted IDs auto-name deterministically; section/slide IDs are globally unique (`DOC_DUPLICATE_ID`).
- Background accepts color/handle, opacity descriptor, plain linear gradient, or `{image,...}` project-relative PNG/JPEG/GIF with fit/crop/opacity. `null` is invalid. Precedence: slide → section → deck `defaults` → theme `background`.
- `notes` is a plain string. `transition` exports native page transition; invalid values diagnose `TRANSITION_UNSUPPORTED`.
- `fontEmbedding` defaults to `"subset"`: embed used-glyph subsets of faces used by Scene. `"full"` embeds complete used faces; `"none"` disables embedding. It is authored per deck only.

**Motion.** `motion` is inline on a node: one `MotionSpec` or readonly array. Fields: `effect`, `target` omitted in authoring, `start?: "onClick"|"withPrevious"|"afterPrevious"` (default `onClick`), `duration?:1..600000` ms, `delay?:0..600000` ms, plus effect parameters. Playback order follows declaration order.

| Effects | Parameters |
|---|---|
| `appear, fadeIn, fadeOut, disappear, zoom, zoomOut` | none; appear/disappear reject `duration` |
| `flyIn`, `flyOut` | `from` / `to?: top|right|bottom|left` (default `bottom`) |
| `wipe`, `wipeOut` | `direction?: up|right|down|left` (default `down`) |
| `pulse` | `scale?: >1..4` (default `1.08`) |
| `grow` | `scale?: 0.01..10`, not 1 (default `1.5`) |
| `spin` | `degrees?:` non-zero finite, `|degrees|<=3600` (default `360`) |
| `motionPath` | `path:{origin?:{x,y},segments: readonly ({type:"L",x,y}|{type:"C",c1x,c1y,c2x,c2y,x,y})[]}`; non-empty, ≤32 segments, offsets are slide fractions |

- **Targets:** text/shape/image nodes, native tables, native charts, and native groups without formula descendants. Formula nodes, formula-bearing shapes/tables/groups, layout containers, and any node inside a native group diagnose `MOTION_TARGET_UNSUPPORTED`. Native group motion animates the whole group.
- Unknown effects/parameters diagnose `MOTION_*`; whole-table/chart opacity and ineligible group opacity diagnose `OPACITY_UNSUPPORTED`.

## 10. Build and diagnostics

`faslide build <deck.ts|dir> -o <out.pptx>` runs the compiler and writes atomically; errors or warnings block writing and leave an existing file untouched. `compileDeck(source, options?)` and `compileProject(entry, options?)` are the in-memory/tool APIs. Compilation is deterministic for identical inputs, assets, and fonts. Scene contains only resolved data (actual hex colors, font stacks/roles, numeric geometry, logical runs) and never author handles.

| Area | Stable diagnostic codes |
|---|---|
| Options, identity, layout | `UNKNOWN_OPTION`, `VALUE_INVALID`, `DOC_INVALID`, `DOC_MISSING_FRAME`, `DOC_DUPLICATE_ID`, `LAYOUT_OVERFLOW` |
| Theme | `THEME_INVALID`, `THEME_INVALID_COLOR`, `THEME_UNKNOWN_FONT`, `THEME_UNKNOWN_ROLE`, `THEME_UNKNOWN_TYPE`, `THEME_UNKNOWN_SHADOW`, `THEME_REFERENCE_FOREIGN` |
| Assets/formats | `FONT_MISSING`, `FONT_MISSING_GLYPH`, `ASSET_MISSING`, `ASSET_UNSUPPORTED`, `FORMULA_INVALID`, `CHART_INVALID_DATA`, `CHART_UNSUPPORTED_TYPE`, `TABLE_INVALID_STRUCTURE`, `CAPABILITY_UNSUPPORTED` |
| Lists/modifiers | `LIST_INVALID_KIND`, `LIST_INVALID_LEVEL`, `LIST_INVALID_START`, `OPACITY_UNSUPPORTED`, `MOTION_TARGET_UNSUPPORTED`, `MOTION_INVALID`, `MOTION_EFFECT_UNSUPPORTED`, `MOTION_PARAM_INVALID`, `MOTION_TARGET_MISSING`, `TRANSITION_UNSUPPORTED` |

Diagnostics carry code, severity, an English message, and page/node context when available. Fix the authored value; options are never silently ignored or clamped.
