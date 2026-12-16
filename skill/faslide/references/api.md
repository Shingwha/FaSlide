# FaSlide SDK API Reference

Author-facing API of `@faslide/sdk`; signatures, fields, defaults, and limits follow the current SDK and compiler. Visual guidance: [design.md](design.md). Setup and CLI: [SKILL.md](../SKILL.md).

## 1. Entry points, units, canvas, nodes

- **Entries**: `@faslide/sdk` root exports all helpers, constants, types, and re-exports `defineTheme`, `pt`, icons. `@faslide/sdk/icons` is an on-demand subpath exporting only `libraryIcon`, `LIBRARY_ICON_NAMES`, `type LibraryIconName` (`IconOptions` is root-only); both expose the same 394 Lucide icons. `@faslide/core` holds all types and materialized theme definitions; fonts/PPTX/preview/Studio packages are internal, not author API. Types not re-exported by the SDK root are available from `@faslide/core`.
- **Units**: logical px at 96 DPI; `1px = 0.75pt = 9525 EMU`; `pt(x) = x * 96 / 72`; PPTX font size is `round(px * 75)` hundredths of a point. Motion uses ms, angles degrees, `position`/`crop` 0-1, motion paths slide fractions.
- **Canvas**: `PageSizeInput = "16:9" | "4:3" | { width:number; height:number }`; omitted or `16:9` = 1280x720, `4:3` = 1024x768, custom kept as given. Origin top-left, x right, y down; no auto scaling or reflow.
- **Box**: `BoxInput = [x,y,width,height] | Rect` (`{ x,y,width,height }`). x/y may be negative; a frame is valid only if all four values are finite and width/height `> 0`, else top-level `DOC_MISSING_FRAME`. No rotation, zIndex, or transform; stacking follows node order and layer.
- **Common node fields**: `id?, name?, tags?, layer?:"chrome"|"content", locked?, opacity?, frame?`. `layer` defaults to `content`; Scene orders all `chrome` before non-chrome (stable within each layer). `opacity` is intended 0-1 (native tables/charts/formulas have extra limits). `normalizeNodes` gives id-less nodes `${prefix}:n${index}` recursively through children; a duplicate id on one page throws immediately. Prefer explicit stable unique ids.

## 2. Theme `defineTheme`

Every deck defines and owns its theme. Declare it once at module top level and pass it to `defineDeck`. The SDK ships no built-in theme presets and has no per-section or per-slide theme switching: palette and typography are deliberate authoring decisions for the brief.

```ts
import { defineDeck, defineTheme } from "@faslide/sdk";

const theme = defineTheme({
  name: "Harbor Review", // optional label used in error messages
  colors: {
    background: "#F4F0E7", surface: "#FFFCF5", text: "#17272B", muted: "#52656A",
    primary: "#0D5C63", onPrimary: "#FFFFFF", accent: "#B54A2A", onAccent: "#FFFFFF",
    border: "#D5CDBD", positive: "#1F6B4F", warning: "#8A5A00", danger: "#A33228", info: "#1C5A8A",
    chart: ["#0D5C63", "#B54A2A", "#5B6D9E", "#5B7F3B", "#8A5D8C", "#3F7E8C"],
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans", emphasis: "MiSans", mono: "MiSans" },
});

export default defineDeck({ title: "2026 Kickoff", theme }, sections);
```

The palette is chosen for a warm editorial strategy review: sand ground, harbor teal, rust accent, serif headings over MiSans. A smaller theme may omit every optional color; only the required keys are mandatory.

```ts
type HexColor = string; // strict "#RRGGBB"
type ThemeColorToken =
  | "background" | "surface" | "text" | "muted" | "primary" | "onPrimary"
  | "accent" | "onAccent" | "border" | "positive" | "warning" | "danger" | "info";
type ColorValue = ThemeColorToken | HexColor; // accepted by every color-bearing node option

interface ThemeColorsInput {
  background: HexColor; surface: HexColor; text: HexColor; muted: HexColor;
  primary: HexColor; onPrimary: HexColor; border: HexColor;
  accent?: HexColor; onAccent?: HexColor;
  positive?: HexColor; warning?: HexColor; danger?: HexColor; info?: HexColor;
  chart?: HexColor[];
}
interface ThemeFontsInput { heading?: string; body?: string; emphasis?: string; mono?: string }
interface DefineThemeOptions { name?: string; colors: ThemeColorsInput; fonts?: ThemeFontsInput }
function defineTheme(options: DefineThemeOptions): Theme; // Theme is opaque; author it only through defineTheme
```

- **Required colors**: `background` is the page ground; `surface` is the raised panel/card tone; `text` is primary copy; `muted` is secondary copy, captions, and sources; `primary` is the main brand/emphasis color; `onPrimary` is text placed on solid `primary`; `border` is for hairlines, rules, grid lines, and dividers. All seven are mandatory. Every theme value is a strict six-digit sRGB `#RRGGBB` string: no alpha channel, no `#RGB` shorthand, no named colors, and no `null` for optional entries (omit them instead).
- **`accent` and `onAccent`**: `accent` defaults to `primary` when omitted. `onAccent` defaults to whichever of black or white has better contrast against the effective accent; set it explicitly when you want a tinted text color on accent fills.
- **Optional status colors**: `positive`, `warning`, `danger`, and `info` default to colors tuned to the lightness of `background` (light palettes get dark-on-light values, dark palettes get light-on-dark values). Override them when the brief or brand calls for specific semantics. Status color is never the only carrier of meaning: pair it with a label, icon, or shape.
- **Optional chart palette**: `chart` is a non-empty ordered array of `#RRGGBB` colors. If omitted, the SDK deterministically derives up to six distinct categorical colors: `primary`, then `accent` when different from `primary`, then `info`, `warning`, `positive`, `danger`, followed by blended tints of those colors with `background` or `surface` as needed. A supplied array replaces that derived order (it is not appended to), so list colors in the order series, slices, or schematic nodes should receive them.
- **Construction is validated immediately**: `defineTheme` throws an `Error` naming the offending field path when colors are missing or malformed, `chart` is not a non-empty array of strict hex colors, `fonts` is not an object, or a font reference is unknown. Unknown keys/roles are rejected as well. Omitted optional colors are filled automatically. `validateTheme` exported by `@faslide/core` is a structural validator for the materialized theme, not something deck authors call.
- **One palette per deck**: no named color variants or automatic dark-mode inversion exist. For a dark deck choose dark `background`/`surface`, light `text`/`muted`, and accents that meet contrast on those surfaces. For a dark panel inside a light deck, paint it with direct hex or `primary` and set light `color` explicitly on any text over it.
- **`Theme`** remains an exported opaque type; pass the value returned by `defineTheme` to `defineDeck({ title, theme }, sections)`. The SDK also exports `DefineThemeOptions`, `ThemeColorsInput`, `ThemeFontsInput`, `ThemeFontRole`, `ThemeColorToken`, `ThemePalette`, and `HexColor` for typing. `tone` is a convenience object of readable token aliases: `text, muted, accent, primary, onPrimary, onAccent, canvas` (equals `"background"`), `raised` (equals `"surface"`), `surface, border, positive, warning, danger, info`. Each value is the public token string, so `fill: tone.primary` equals `fill: "primary"`.

### 2.1 Fonts: default MiSans, four explicit roles

`defineTheme` accepts four font roles (`ThemeFontRole`): `heading`, `body`, `emphasis`, and `mono`. Any role you omit, including every role when `fonts` itself is omitted, defaults to **MiSans**; an optional `name` must be a non-empty string when supplied. Unknown option keys, unknown color keys, and unknown font roles also throw with a field path. In practice specify every role for the content rather than relying on defaults:

```ts
fonts: { heading: "Source Han Serif CN", body: "MiSans", emphasis: "MiSans", mono: "MiSans" }
```

| `fonts` role | Default | Drives built-in text roles and marks |
|---|---|---|
| `heading` | MiSans | `display`, `h1`, `h2`, `h3` |
| `body` | MiSans | `lead`, `body`, `small`, `caption`, `tableBody` |
| `emphasis` | MiSans | `eyebrow`, `metric`, `tableHeader`, and the `strong` mark (`strong()`) |
| `mono` | MiSans | the `code` mark (`code()`) and code-like runs |

- **Selecting fonts**: a value may be any registered library font's registry key, family name, file name (basename, or a path ending in it), registered alias, or explicit `builtin:<file>` reference. Lookup trims whitespace, prefers an exact match and then a case-insensitive match. Unknown names and the 12 OS-only system reference fonts are rejected by `defineTheme`. Run `faslide fonts` to inspect cache state and see each entry's key, family, and file; prewarm with `faslide fonts <name...>`.
- **Alimama ShuHeiTi is opt-in only**: it is an optional display or emphasis face. It is never a default for any role and is never applied implicitly to `strong()`, metrics, or headings. Name it explicitly in the role you want, for example `emphasis: "Alimama ShuHeiTi"` or `heading: "Alimama ShuHeiTi"`; otherwise those roles use MiSans or the font you chose. With the common setting `emphasis: "MiSans"`, `strong()` renders in MiSans, not Alimama.
- **`strong()` uses `emphasis`**: the `strong` mark takes its family from `fonts.emphasis` (MiSans by default) and its color from `text` unless overridden. `code()` uses `fonts.mono` (MiSans by default) and is not implicitly monospaced or Alimama. `eyebrow`, `metric`, and `tableHeader` also draw from `emphasis`.
- **Role sizes stay built in**: `defineTheme` customizes color and font families only. Built-in text roles keep their SDK-defined sizes, line heights, and colors derived from the palette. There is no `title` role; use `display`, `h1`, `h2`, `h3`, or `metric`.
- **Glyph coverage**: fonts are not distributed inside packages; they live in the on-demand cache (`$FASLIDE_HOME/assets/fonts`, default `~/.faslide/assets/fonts`). Export embeds subsets, but PowerPoint may not adopt them and some display faces cover limited scripts. Verify glyphs and wrapping on the target machine.

**Registered library fonts (27; selectable in `defineTheme`):**

| Family (use this value) | File | Character |
|---|---|---|
| MiSans | MiSans-Regular.ttf | Default for all roles; neutral modern sans for headings, body, captions, and UI. |
| Source Han Serif CN | SourceHanSerifCN.ttf | Serif with stroke contrast; editorial headings and considered body copy. |
| LXGW Neo XiHei | LXGWXinXiHei.ttf | Clear humanist sans for general body and headings. |
| LXGW WenKai (key `LXGW Bright`) | LXGWWenKai-Regular.ttf | WenKai / Kai-flavored serif for literary and educational decks. |
| LXGW ZhiSong MN | LXGWZhiSongMN.ttf | Modern Song-style serif for headings and culture topics. |
| LXGW Heart Serif MN | LXGWMingXinSong.ttf | Delicate serif for literary or classical display. |
| LXGW ZhenKai | LXGWZhenKai.ttf | Kai calligraphic flavor for display and interpretation. |
| Smiley Sans | SmileySans-Oblique.ttf | Condensed oblique sans for energetic titles and brand display. |
| Alimama ShuHeiTi | AlimamaShuHeiTi-Bold.ttf | Geometric bold sans; optional display/emphasis only when explicitly chosen. |
| Alimama DaoLiTi | AlimamaDaoLiTi.ttf | Clerical-script flavor for cultural display. |
| Alimama DongFangDaKai | AlimamaDongFangDaKai.ttf | Bold calligraphic display for cultural or brand moments. |
| Feibo Zheng Dots | FeiboZhengDots.ttf | Brush display with dotted texture for posters or covers. |
| zcoolwenyiti | zcoolwenyiti.ttf | Artistic, literary display sans. |
| HappyZcool-2016 (key `ZCOOL KuaiLe`) | HappyZcool2016.ttf | Rounded playful display for light, friendly topics. |
| xiaowei | zcoolxiaoweiLOGO.otf | Logo-style artistic display; sparing use. |
| ZCOOL QingKe HuangYou | zcoolqingkehuangyou.ttf | Rounded butter-style display (alias `zcoolqingkehuangyouti`). |
| BoutiqueBitmap9x9 1.9 | BoutiqueBitmap9x9.ttf | Pixel display for retro digital motifs. |
| Hanchan Dianzhen 16 (localized registry family and key; select by file) | HanchanDianzhen16.ttf | 16px bitmap-style display for retro or game motifs. |
| Liter | Liter-Regular.ttf | Modern sans with literary neutrality (Latin). |
| Hedvig Letters Sans | HedvigLettersSans-Regular.ttf | Distinctive high-legibility sans (Latin). |
| Oranienbaum | Oranienbaum-Regular.ttf | High-contrast didone-style serif (Latin). |
| Quattrocento Sans | QuattrocentoSans-Regular.ttf | Classic, elegant humanist sans (Latin). |
| Sorts Mill Goudy | SortsMillGoudy-Regular.ttf | Old-style book serif (Latin). |
| Unna | Unna-Regular.ttf | Neoclassical serif with vertical rhythm (Latin). |
| Coda | Coda-Regular.ttf | Rounded, friendly sans (Latin). |
| Jersey 15 | Jersey15-Regular.ttf | Pixel sport-jersey display for numerals and short English labels. |
| Jersey 20 Charted | Jersey20Charted-Regular.ttf | Grid-shaded sport numerals for display only. |

Notes: some registry keys are localized (non-ASCII); select those entries by family or file name, or read the printed key from `faslide fonts`. Fonts marked Latin target Latin scripts; check glyph coverage for your content before committing a pairing. Display and pixel faces are intended for headings, numerals, or cover treatment, not running body copy.

## 3. Colors: tokens, hex, paints, strokes, shadows, backgrounds

**One value model everywhere.** Color-bearing author APIs accept either a theme token (`ThemeColorToken` above) or a direct six-digit `#RRGGBB` hex value. There is no alpha hex; use the separate `opacity` option where a paint supports it. Use tokens for semantic or repeated colors so the whole deck follows `defineTheme`; use direct hex only for one-off exceptions that should not become palette entries.

- **Theme tokens**: `background`, `surface`, `text`, `muted`, `primary`, `onPrimary`, `accent`, `onAccent`, `border`, `positive`, `warning`, `danger`, `info`. `accent` resolves to `primary` when the theme omitted it; `onAccent` resolves to the derived contrasting text color. A token is a bare name such as `"primary"`, never a dotted path and never prefixed with `theme.`.
- **Tokens or hex are accepted by**: Shape `fill`; `solid()`; every gradient stop; `stroke()`; `shadow()`; `background()` and background layers; table `headerFill`/`bodyFill`/`stripeFill`, `cell.fill`, `TableBorderDef.color`, `tableBorder()`, and cell border colors; `formula()` block `color`; chart `series[].color` and `flows[].color`; `libraryIcon` `color`; and optional text `color` on text options, paragraphs, and runs.
- **Rejection**: unknown token strings report `THEME_UNKNOWN_ROLE` at compile time; malformed direct colors (wrong length, alpha, non-hex characters) are rejected as invalid colors. TypeScript's `string` type cannot catch these at authoring time. Inside `defineTheme`, invalid values throw immediately instead.

```ts
type FillInput = ColorValue | PaintDef | null;
type PaintDef =
  | { kind:"solid"; color:ColorValue; opacity?:number }
  | { kind:"linearGradient"; angle:number; stops:GradientStopDef[] };
interface GradientStopDef { position:number; color:ColorValue; opacity?:number }
function solid(color:ColorValue, opacity?:number): PaintDef;
function gradient(angle:number, stops:GradientStopDef[]): PaintDef;
```

- `solid(color, opacity?)` returns `{ kind:"solid", color, ...(opacity !== undefined ? { opacity } : {}) }`. `gradient(angle, stops)` checks that `angle` is finite, there are at least two stops, every stop `position` is finite in `[0,1]`, and returns copied stops; violations throw immediately. Angles run clockwise from +x (`0` left-to-right, `90` top-to-bottom). A hand-written `PaintDef` with fewer than two stops throws `PptxUnsupportedError` at PPTX write.
- `fill`: `undefined` omits paint, `null` is explicit no fill, a token or hex string normalizes to `{ kind:"solid", color }`, and a `PaintDef` is kept. Gradients work on Shape `fill`, table `headerFill`/`bodyFill`/`stripeFill`, `cell.fill`, and gradient backgrounds. `line()` forces `fill:null`.

```ts
type ArrowType = "none" | "triangle" | "stealth" | "diamond" | "oval";
interface StrokeDef { color:ColorValue; width:number; dash?:"solid"|"dash"|"dot"; opacity?:number; startArrow?:ArrowType; endArrow?:ArrowType }
function stroke(color:ColorValue, width = 1, options: { dash?:"solid"|"dash"|"dot"; opacity?:number; startArrow?:ArrowType; endArrow?:ArrowType } = {}): StrokeDef;
interface ShadowDef { color:ColorValue; blur:number; offsetX:number; offsetY:number; opacity?:number }
function shadow(color:ColorValue, options: { blur:number; offsetX?:number; offsetY?:number; opacity?:number }): ShadowDef;
type StrokeInput = StrokeDef | null;
```

- `stroke`: `dash` defaults to `solid`; opacity and arrows are written only when given; width is px; there is no string-only color shorthand beyond token/hex strings. `startArrow`/`endArrow` apply **only when `geometry.kind === "line"`**; arrows on other Shapes or Image `border` are dropped; `"none"` draws nothing. PPTX arrow sizes are fixed. `stroke("border", 1)` uses the theme token; `stroke("#B54A2A", 2, { dash:"dash" })` is a valid one-off hex stroke.
- `shadow`: `blur` required; `offsetX`/`offsetY` default 0, negative offsets valid. Shape/Image `shadow` accepts `ShadowDef | string | null`; a string is a shadow token (not a color): the built-in tokens are `"soft"` (`blur:24, offsetY:8`) and `"lifted"` (`blur:36, offsetY:14`), both neutral black shadows with opacity `0.08` and `0.12`; `"soft"`/`"lifted"` are applied directly, never as `shadow()` color arguments. Unknown string tokens report `THEME_UNKNOWN_SHADOW`. `LineOptions.shadow` accepts only `ShadowDef | null`; `null`/omitted means none. For a colored shadow write `shadow({ color:"text", blur:24, offsetY:8, opacity:0.1 })` or use a token/hex `color`.

```ts
type BackgroundInput = ColorValue | BackgroundLayerDef | BackgroundDef;
type BackgroundLayerDef =
  | { kind:"solid"; color:ColorValue; opacity?:number }
  | { kind:"linearGradient"; angle:number; stops:GradientStopDef[] }
  | { kind:"image"; asset:string; fit:"cover"|"contain"; crop?:Crop; opacity?:number };
interface BackgroundDef { layers: BackgroundLayerDef[] }
function background(input: BackgroundInput): BackgroundDef;
```

`background("background")` (or `background("#F4F0E7")`) wraps one solid layer; one layer option returns `{ layers:[layer] }`; `{ layers }` returns a shallow copy of each layer. `defineDeck(options)`, `section`, and `slide` normalize `background`, accepting a token/hex string, layer, `gradient(...)`, or `background({ layers })`. Priority is `slide.background ?? section.background ?? deck.defaults.background`; if all are absent the deck background token applies. `layers[0]` is the bottom layer. Image backgrounds allow only `asset/fit/crop?/opacity?` (no alt/mask/border/shadow) and follow the same asset rules as `image()`. Backgrounds have no node id and cannot be animated. Changing only a background or fill does not recolor text; set light/dark text `color` explicitly on inverse surfaces.

```ts
// tokens for repeated colors
circle({ id:"dot", box:[88,548,12,12], fill:"accent" });
// the same APIs accept a one-off direct hex
circle({ id:"dot-alt", box:[112,548,12,12], fill:"#B54A2A" });
rect({ id:"wash", box:[530,112,600,72], fill:solid("#0D5C63", 0.10) });
rect({ id:"rule", box:[88,520,120,6], fill:gradient(90, [{ position:0, color:"primary" }, { position:1, color:"#1C5A8A" }]) });
```

## 4. Typography and text: runs, marks, paragraphs, TextBody, `text()`

```ts
interface TextRunDef { kind?:"text"; text:string; marks?:string[]; color?:ColorValue }
interface FormulaRunDef { kind:"formula"; latex:string; text:""; marks?:string[] }
type RunDef = TextRunDef | FormulaRunDef;
function run(text:string, marks?:string[], color?:ColorValue): RunDef;
function formulaRun(latex:string, marks?:string[]): FormulaRunDef; const inlineFormula: typeof formulaRun; // same function
function strong(text:string): RunDef; function em(text:string): RunDef; function accent(text:string): RunDef;
function muted(text:string): RunDef; function code(text:string): RunDef; // marks strong/em/accent/muted/code
interface ParagraphDef { runs:RunDef[]; role?:string; align?:"start"|"center"|"end"; list?:{ kind:"bullet"|"number"; level?:number }; spaceBefore?:number; spaceAfter?:number; color?:ColorValue }
type InlinePart = string | RunDef | RunDef[] | false | null | undefined;
type ParagraphOptions = Omit<ParagraphDef, "runs">;
function p(...parts:Array<InlinePart|ParagraphOptions>): ParagraphDef; const paragraph: typeof p;
interface TextBodyOptions { role?:string; align?:"start"|"center"|"end"; verticalAlign?:"top"|"middle"|"bottom"; inset?:number|Partial<Insets>; fit?:"fixed"|"growShape"; color?:ColorValue }
interface TextBodyDef { paragraphs:ParagraphDef[]; role?:string; align?:"start"|"center"|"end"; verticalAlign?:"top"|"middle"|"bottom"; inset?:Partial<Insets>; fit?:"fixed"|"growShape"; color?:ColorValue }
function textBody(content:string|ParagraphDef|Array<string|ParagraphDef>, options?:TextBodyOptions): TextBodyDef;
interface TextOptions extends TextBodyOptions { id?:string; box?:BoxInput; marks?:string[]; opacity?:number; name?:string; tags?:string[]; layer?:"chrome"|"content"; locked?:boolean }
function text(content:string|ParagraphDef|Array<string|ParagraphDef>, options?:TextOptions): ShapeNodeDef;
```

- **Color on text**: `text(content, { color })` sets the body color; `p(..., { color })` sets a paragraph color; `run(text, marks?, color?)` sets a run color; hand-written `TextRunDef`/`ParagraphDef`/`TextBodyDef` objects also accept `color`. Every `color` takes a theme token or `#RRGGBB`. Precedence is explicit run `color` > paragraph `color` > body `color` > the role/mark color from the theme. `text(..., { marks: [...] })` merges marks into every run. Hex is for one-off exceptions; tokens follow `defineTheme`.
- **Runs and marks**: marks are theme mark keys. Built-ins are `strong`, `em`, `accent`, `muted`, `code`, and `underline`: `strong`/`code` apply the `emphasis`/`mono` font roles respectively (`text` color), `em` italicizes, `accent` recolors with the `accent` token, `muted` recolors with `muted`, and `underline` has no helper (use `run("x", ["underline"])` or `marks:["underline"]`). Multiple marks apply in order across font/color/italic/underline. Size comes only from the role; runs have no fontSize/family fields. An unknown mark reports `THEME_UNKNOWN_MARK`.
- **Font choice is typographic, not per-node**: `TextOptions` has no fontSize or fontFamily. The family comes from the role (`heading`/`body`/`emphasis` roles mapped in Section 2.1) and marks (`strong` -> `emphasis`, `code` -> `mono`). Set `fonts` in `defineTheme`; choose different built-in roles for hierarchy. Use `h1`/`display`/`metric`, not a nonexistent `title` role; an unknown role reports `THEME_UNKNOWN_TYPE`. Built-in roles: `display, h1, h2, h3, eyebrow, lead, body, small, caption, metric, tableHeader, tableBody`.
- **`p`/`paragraph`**: concatenates strings, `RunDef`s, and `RunDef[]`; skips `null/undefined/false`. A trailing non-array object that is not a run (no `text`, not `kind:"formula"`) is popped as `ParagraphOptions`, so put `{ color, role, align, ... }` last. Empty content becomes `{ text:"" }`. Strings inside `p` are NOT split on `\n`; use multiple `p` calls or pass strings/arrays to `text`/`textBody` (those split on newlines).
- **Paragraphs and lists**: paragraph `role`/`align` override body role/align; `spaceBefore/spaceAfter` are px and negative values clamp to 0. `list.kind:"bullet"` inserts `"• "`; `"number"` always inserts `"1. "` and never auto-increments; `level` changes neither numbering nor indentation (write `2.`, `3.`, or indentation in text).
- **`textBody`**: strings split on `\n`; `ParagraphDef`s collected as-is; empty input gives one empty paragraph. `inset` number = all sides; partial object allowed (missing sides fall back in layout; number or all four sides is safest). `fit` defaults to `"fixed"`: required height exceeding frame by `> 0.5px` reports `LAYOUT_OVERFLOW`; `"growShape"` grows Shape height (not width) automatically. Line height is derived from the role; wraps automatically and never shrinks font size.
- **`text`**: returns `{ kind:"shape", id?, frame?, name?, tags?, layer?, locked?, opacity?, geometry:{ kind:"rect" }, text:TextBodyDef }` with no fill/stroke. Omitting `box` reports `DOC_MISSING_FRAME` at top level; layout may estimate height or allocate width, but an explicit box is recommended. Formatting is role + marks + optional `color`; for a card, embed `text`/`textBody` in the carrying `roundRect`/`shape` instead of stacking separate text boxes.

```ts
text(
  [
    p("Margin ", strong("rose 240 bps"), " to 38.2% in Q3.", { color: "text" }),
    p("Audited consolidated accounts; prior-year figures restated.", { role: "caption", color: "muted" }),
    p("Flagged line item: ", run("goodwill impairment", ["em"], "#B54A2A"), { color: "text" }),
  ],
  { id: "margin-note", box: [88, 300, 720, 150], role: "body", color: "#17272B", fit: "growShape" },
);
```

## 5. Shapes, paths, lines, preset shapes

```ts
interface ShapeOptions { id?:string; box?:BoxInput; geometry:GeometryDef; fill?:FillInput; stroke?:StrokeInput; shadow?:ShadowDef|string|null; text?:TextBodyDef|string; textOptions?:TextBodyOptions; opacity?:number; name?:string; tags?:string[]; layer?:"chrome"|"content"; locked?:boolean }
function shape(options:ShapeOptions): ShapeNodeDef;
function rect(options:Omit<ShapeOptions,"geometry">): ShapeNodeDef;
function roundRect(options:Omit<ShapeOptions,"geometry">&{ radius:number }): ShapeNodeDef;
function ellipse(options:Omit<ShapeOptions,"geometry">): ShapeNodeDef;
function path(viewBox:{ width:number; height:number }, commands:PathCommand[], options?:Omit<ShapeOptions,"geometry">&{ fillRule?:"nonzero"|"evenodd" }): ShapeNodeDef;
type PointInput = [number,number] | { x:number; y:number };
type PathCommand = { type:"M"|"L"; x:number; y:number } | { type:"Q"; cx:number; cy:number; x:number; y:number } | { type:"C"; c1x:number; c1y:number; c2x:number; c2y:number; x:number; y:number } | { type:"Z" };
type GeometryDef = { kind:"rect" } | { kind:"roundRect"; radius:number } | { kind:"ellipse" } | { kind:"path"; viewBox:{ width:number; height:number }; commands:PathCommand[]; fillRule?:"nonzero"|"evenodd" } | { kind:"line"; flipH?:boolean; flipV?:boolean };
```

- `ShapeNodeDef` = `kind:"shape"` + `id?, frame?, geometry, fill?:PaintDef|null, stroke?:StrokeDef|null, shadow?:ShadowDef|string|null, text?, name?, tags?, locked?, layer?, opacity?`. `shape()` writes only explicit fields; string `fill` -> solid; string `text` -> `textBody(text,textOptions)`, a `TextBodyDef` is used as-is (`textOptions` ignored); text lives only inside that Shape. `fill:null`/`stroke:null` = explicit no paint. `rect`/`ellipse`/`roundRect`/`path` have no default paint.
- `roundRect.radius` is px; renderer/writer clamp to `[0, min(w,h)/2]`. `path` maps viewBox into frame; width/height positive, coordinates finite; commands `M/L/Q/C/Z`; default no fill/stroke, `fillRule:"nonzero"`. Scene/SVG honor `evenodd`, but **PPTX `a:custGeom` does not yet encode evenodd**: verify holes/masks in real PowerPoint or reverse-wind the inner contour.
- Compiler reports correctness errors only; overlap, contrast, density, etc. are judged in preview and real PowerPoint.

### 5.1 `presetShape` (81 built-in native vectors, no adjustments)

```ts
function presetShape(name:PresetShapeName, options?:Omit<ShapeOptions,"geometry">): ShapeNodeDef;
const PRESET_SHAPE_NAMES: PresetShapeName[]; // 81 runtime items
const PRESET_SHAPE_GROUPS: Array<{ id:"basic"|"flow"|"arrows"|"callouts"|"stars"|"decorative"; names:PresetShapeName[] }>; // 6 disjoint groups covering 81 names
```

- Same as `path({ width:100, height:100 }, builtinPath, { ...options })`: native custom geometry, not an image or Office `prstGeom`; only the 81 names below (unknown = TS error or runtime `TypeError`); no `adjustments` or rotation parameters; not an arbitrary DrawingML preset library.
- Defaults only for `undefined`: `id:"shape-"+name`, `name:"preset:"+name`, `box:[0,0,80,80]`, plus the SDK's theme-derived default fill and stroke. Explicit `fill:null`/`stroke:null` stay unpainted. Other `ShapeOptions` (`shadow/text/textOptions/opacity/tags/layer/locked/...`) may be overridden. Repeated copies without ids collide on `shape-<name>`; give each a unique id. `arrowRight` is a solid block shape; line-end arrows use `line({ endArrow })`. Check multi-subpath presets like `sun` on the target renderer.

**Catalog (81 names by `PRESET_SHAPE_GROUPS`; case-sensitive; cues are usage hints):**

- **basic (17)**: `triangle` upward triangle, pyramid/layers/top; `diamond` rhombus, core concept/focus, no long labels; `pentagon` five-element badge; `hexagon` left/right-pointed six-element unit; `octagon` cut-corner boundary/constraint; `plus` thick solid add/cross, not a thin-line icon; `trapezoid` funnel layer/base, not a conversion chart; `parallelogram` skewed input/output/transform (data flow uses `flowData`); `rightTriangle` right angle bottom-left, ramp/increment accent, not area; `teardrop` upward-pointed droplet; `donut` fixed-width ring for closed loops (shares use `doughnut` chart); `foldedCorner` note/file with top-right fold; `plaque` cut-corner nameplate for badges/eyebrows/callout conclusions; `homePlate` right-pointing five-sided tag/flow exit, not a house; `cube` isometric wireframe cube for 3D/module/storage; `moon` crescent for night/sleep/low activity, pair with text; `sun` disc + 12 rays for sunlight or energy, blurs small.
- **flow (20)**: `flowProcess` rectangle process step; `flowAlternateProcess` rounded alternate/automated step (distinguish by label); `flowDecision` decision diamond for yes/no branches (place labels/connectors separately); `flowTerminator` capsule start/end/trigger, short words; `flowData` parallelogram data input/output; `flowDocument` wavy-bottom document/report output; `document` same outline, generic report/file card (pick one); `flowPredefinedProcess` side-bar box for subroutine/encapsulated module; `flowManualOperation` inverted trapezoid manual operation/review; `flowPreparation` pointed hexagon preparation/init/calibration; `flowConnector` small circular on-page connector/number/junction, not a line; `flowOffpageConnector` downward pointed off-page/appendix jump (state destination); `flowMagneticDisk` stacked cylinder persisted storage/database; `flowMerge` downward triangle merge/converge (label destination); `flowExtract` upward triangle extract/upward output; `flowDisplay` curved-side display/presentation, not a monitor icon; `flowDelay` D-shape wait/queue/buffer; `flowCollate` narrow-middle collate/merge/check, blurs small; `flowManualInput` sloped-top manual input/questionnaire; `flowPunchedCard` notched archive card/historical record, rarely modern.
- **arrows (19)**: `arrowRight` right block arrow, forward/left-to-right stages; `arrowLeft` back/return/backflow; `arrowUp` rise/increase (quantities use charts); `arrowDown` decrease/cost cut, pair with the `danger` token or hex color and text; `doubleArrow` horizontal two-way relation/trade-off/range; `chevronRight` right chevron band, equal-size/spaced stage navigation, not an icon; `chevronLeft` previous/back; `chevronUp` collapse/return to top, not growth; `chevronDown` expand/drop to next level, no rotated substitutes; `notchedRightArrow` notched-tail right arrow for acceleration/leap/breakthrough, one per page; `upDownArrow` vertical two-way for fluctuation/scaling/adjustment/trade-off; `quadArrow` four-way for omnichannel/central radiation, suits cover/section; `bentArrow` down-then-right L detour then arrival, fixed direction; `bentUpArrow` right-then-up advance then rise; `curvedRightArrow` up from lower-left to right, accelerating growth/breakthrough; `curvedLeftArrow` reverse momentum/return, cautious on data pages; `curvedUpArrow` up from lower-right, upward breakthrough/rising momentum; `curvedDownArrow` down from upper-left, downward pressure/decline (pair with fact label); `uturnArrow` up on left, down on right U-turn for retry/rework/iteration.
- **callouts (6)**: `speechBubble` square bubble with lower-left tail for quotes/verbatim (long text uses cards); `rectCallout` rectangular callout for chart annotations/emphasis; `roundRectCallout` rounded callout for product notes/friendly tips/training hints; `ellipseCallout` oval speech bubble for spoken quotes/interviews/audio, one sentence; `cloudCallout` cloud body + small tail for brainstorming/ideas/informal reminders; `thoughtBubble` same cloud for inner thoughts/unverified hypotheses. Tails are part of the fixed path pointing **lower-left** and cannot be moved or aimed: for an upper-right target place the bubble upper-left of it or draw a `line()` leader; keep text clear of the tail.
- **stars (11)**: `star` classic five-point for ratings/recommendations/honors/favorites; `burst` 8-point/16-vertex burst for promotions/release surprises, not formal/academic pages; `star4` four-point sparkle for highlights/premium accents (choose one of `star4`/`sparkle`); `star6` six-point for quality badges/promises/commemorative marks (mind religious sensitivity); `star7` seven-point for rare/lucky/distinctive badges, rare on body pages; `star8` eight-point for compass/honors/preferred marks (can sit on a circle as a medal); `star10` ten-point radial badge/milestone rays, medium-large focal only; `star12` twelve-point festive texture/packaging, strongly decorative, never a data point; `star16` sixteen-point lace medal/annual highlight, blurs small; `star24` dense ornament/watermark only, large; `star32` densest 32-point large festive ornament only, no detail small. Fixed straight-edge rays, fixed sharpness, no adjustments, no body copy; high-point stars blur small.
- **decorative (8)**: `cloud` plain cloud without tail for weather/cloud service/metaphor; `wave` single closed wave band for flow/fluctuation/section momentum, not a line chart; `doubleWave` two-peak wave band for rhythm/flow/cover texture, rarely body; `ribbon` concave-ended banner for section labels/short slogans; `heart` care/charity/health emotion, rarely serious reports; `shield` shield outline for security/protection/compliance, no check mark inside, pair with conclusion text; `lightning` energy/quick response/inspiration, not decline/failure/danger; `sparkle` curved four-point sparkle for new highlights/creativity, use sparingly.

**Preset limits and selection:**

- Cards/modules use `rect`/`roundRect`; steps `flowProcess`/`flowAlternateProcess`; decisions `flowDecision` (`diamond` for non-flow focus); start/end `flowTerminator`; I/O `flowData`; manual `flowManualInput`/`flowManualOperation`; preparation `flowPreparation`. Put branch labels and arrows in separate `line()` nodes; never stuff long conditions into a diamond or fake a topology.
- `flowDocument`/`document` share one outline (pick one); `foldedCorner` for a light note. Stages: equally spaced `chevronRight` or an `arrowRight`/`notchedRightArrow` spine; turns `bentArrow`/`bentUpArrow`/`uturnArrow`; four-way `quadArrow`. Don't mix file shapes, fake direction by rotation, or use arrows for precise trends; direction must match text.
- Annotations/quotes use callouts; exact pointing uses a separate straight leader. Honors `star`/`star6`/`star8`; `star4` or `sparkle`, one per page, sparingly. Editorial motifs `plaque`/`ribbon`/`wave`; numeric motifs `chevronRight`/`quadArrow`/`curvedUpArrow`. Avoid `cloudCallout`/`thoughtBubble` for formal conclusions; never use `burst`/stars to impersonate significance, ratings, or certification; no decoration in data areas; no ungrounded `heart`/`lightning`/`sparkle`; no small high-point stars. Original outlines use `path(viewBox, commands, opts)` or `shape({ geometry })`; never invent preset names, pass `adjustments`, or use bitmaps as paths. Don't mix thin-line Lucide icons with blocky presets at the same level (a preset may be a badge behind a mark).
- **Capacity**: text inside a preset is laid out in rectangular line boxes within `box` and `inset`, never following diagonals, tails, folds, side bars, or rays. Safe area is far smaller than the bounding box for triangles, diamonds, stars, arrows, bubbles: use one short label/number with ample padding (default inset 0); put explanations outside or use `rect`/`roundRect`.
- **Defaults/behavior**: only omitted/`undefined` applies defaults; explicit `null` clears paint; repeated presets need distinct ids. Colors accept theme tokens or direct hex; pair status color with text. Text Shapes default `fit:"fixed"` -> `LAYOUT_OVERFLOW` when height is short; `fit:"growShape"` only raises that Shape (preset outline deforms with it), never shrinks font or moves neighbors; `stack`/`row`/`grid` overflow reports `LAYOUT_OVERFLOW`. Compiler does not check overlap, contrast, or single-line horizontal overflow. Use native charts for data, never presets for fake trends/shares; `shield` is not a certification badge; stars are not significance marks. Arrowheads on non-line strokes do nothing.

### 5.2 `line` / `connector`: native straight lines

```ts
interface LineOptions extends Omit<ShapeOptions,"geometry"|"box"|"fill"|"text"|"textOptions"|"stroke"|"shadow"> { from:PointInput; to:PointInput; stroke?:StrokeInput; startArrow?:ArrowType; endArrow?:ArrowType; shadow?:ShadowDef|null }
function line(options:LineOptions): ShapeNodeDef; const connector: typeof line; // same function
```

- Straight only (no polyline, curve, elbow, binding). Returns `kind:"shape"`, `geometry:{ kind:"line", flipH?:dx<0, flipV?:dy<0 }`, `fill:null`, and passes `id/name/tags/layer/locked/opacity`; does not accept `box/fill/text`. Non-finite `from`/`to` throw immediately. Frame is the two-point bounding box with width/height at least 1px.
- Default stroke `{ color:"text", width:1, dash:"solid" }`; top-level `startArrow`/`endArrow` override the stroke values (`"none"` clears); `shadow` only `ShadowDef|null`. Top-level/layout coordinates are absolute px; as a group child, `from`/`to` use group-local px.

## 6. Images `image()`

```ts
type ImageShapeInput = "rect"|"roundRect"|"ellipse"|"circle"|PresetShapeName|ImageMaskDef;
type ImageMaskDef = { kind:"rect" } | { kind:"roundRect"; radius:number } | { kind:"ellipse" } | { kind:"path"; viewBox:{ width:number; height:number }; commands:PathCommand[]; fillRule?:"nonzero"|"evenodd" };
interface ImageOptions { id?:string; box?:BoxInput; fit?:"cover"|"contain"; crop?:{ left?:number; top?:number; right?:number; bottom?:number }; alt?:string; radius?:number; shape?:ImageShapeInput; mask?:ImageMaskDef; border?:StrokeInput; shadow?:ShadowDef|string|null; opacity?:number; name?:string; tags?:string[]; layer?:"chrome"|"content"; locked?:boolean }
function image(asset:string, options?:ImageOptions): ImageNodeDef;
```

- `asset` is a project-relative asset id; only already-loaded PNG/JPEG/GIF with dimensions; SVG/WebP/AVIF not read (missing -> `ASSET_MISSING`, unsupported -> `ASSET_UNSUPPORTED`). Returns `{ kind:"image", asset, fit, crop?, alt?, mask?, border?, shadow?, opacity?, ... }`.
- `fit` defaults to `"cover"`: with no explicit `crop` and known asset size, a centered cover crop is computed; `crop` is the fraction clipped per source edge (default 0). `"contain"` rewrites the actual frame at compile time to the largest aspect-preserving rectangle centered in the box; when no crop is given it writes zeros; explicit crop applies to that centered frame. `alt` is written only when non-empty.
- Mask priority `mask` (copied) > `shape` object (copied) > `shape` string > `radius`. `"rect"` -> rect; `"ellipse"`/`"circle"` -> ellipse (non-square stays ellipse, never locks aspect ratio, ignores radius); `"roundRect"` -> `{ kind:"roundRect", radius:max(0, radius ?? 24) }`; preset name `shape` -> 100x100 path mask (unknown throws immediately); only `radius` -> `{ kind:"roundRect", radius:max(0,radius) }`. Masking clips the outer silhouette only, never insets the image. `mask.path.fillRule` has the PPTX evenodd limitation.
- `border` applies only to the outer contour (`StrokeDef|null`, arrows ignored); `shadow` is `ShadowDef`/token/`null`; `opacity` node-level; `alt/mask/border/shadow` exist only on images. Example: `image("assets/fig-2.png", { id:"fig-2", box:[760,160,420,360], fit:"contain", alt:"Revenue mix by region, 2026" })`.

## 7. Tables `table()` / `cell()` / `tableBorder()`

```ts
type TableLineDash = "solid"|"dash"|"dot";
interface TableBorderDef { color?:ColorValue; width?:number; dash?:TableLineDash }
interface TableCellBordersDef { top?:TableBorderDef|null; right?:TableBorderDef|null; bottom?:TableBorderDef|null; left?:TableBorderDef|null }
interface TableColumnDef { width?:number; align?:"start"|"center"|"end" }
interface TableCellDef { text?:TextBodyDef; colSpan?:number; rowSpan?:number; fill?:PaintDef|null; align:"start"|"center"|"end"; borders?:TableCellBordersDef|null; padding?:number|Partial<Insets> }
interface TableOptions { id?:string; box?:BoxInput; columns?:Array<TableColumnDef|number>; headerRows?:number; rowHeights?:number[]; border?:TableBorderDef|null; padding?:number|Partial<Insets>; headerFill?:FillInput; bodyFill?:FillInput; stripeFill?:FillInput; stripeRows?:boolean; opacity?:number; name?:string; tags?:string[]; layer?:"chrome"|"content"; locked?:boolean }
function table(columns:Array<TableColumnDef|number>, rows:TableCellDef[][], options?:Omit<TableOptions,"columns">): TableNodeDef;
function tableBorder(color:ColorValue, width = 1, dash:TableLineDash = "solid"): TableBorderDef;
function cell(content:string|ParagraphDef|Array<string|ParagraphDef>, options?:{ role?:string; align?:"start"|"center"|"end"; colSpan?:number; rowSpan?:number; fill?:FillInput; borders?:TableCellBordersDef|null; padding?:number|Partial<Insets>; verticalAlign?:"top"|"middle"|"bottom" }): TableCellDef;
```

- **Columns/structure**: `columns` is only the first parameter (omitted from the third). A number is `{ width:n }`; an object is `{ width?, align? }`; omitted width = auto. `columns`/`rows` non-empty else `TABLE_INVALID_STRUCTURE`. Explicit widths sum `E`; with auto count `A > 0`, each auto column gets `(frame.width - E) / A`; if that is `< 1` -> same error. **All-explicit widths summing above `frame.width` do NOT error**; keep `sum(width) <= frame.width` yourself. `frame.height` input is ignored; final `frame.height` = total content height.
- **Header/row heights**: `headerRows` default 1, clamped to `[0,rowCount]` (0 = no header). `rowHeights` are **minimum row heights**: initial 8; entries positive finite only, capped 2000; missing entries auto. Each row at least `max(8, padding.top + padding.bottom + 8)`; a single-row cell grows its row for content; a spanning cell's shortfall is added to the last row it spans. `cell()` always emits `text:TextBodyDef` (empty content still one empty paragraph); `role/align/verticalAlign` go into text, `align` also onto the cell. Cell text is always `fit:"fixed"` while rows can grow; horizontal overflow is checked in preview. Tables hold only TextBody/inline formulas; no images, nested tables, charts, or block formulas.
- **Merging**: `colSpan/rowSpan = max(1, trunc(value ?? 1))`. Scan each row left-to-right, auto-skipping positions occupied by `rowSpan` from above; each authored cell occupies `colSpan` columns; out-of-bounds or overlapping an existing merge -> `TABLE_INVALID_STRUCTURE`; uncovered positions are auto-filled with empty placements. **Never write placeholder cells for covered positions**; only the origin cell carries `colSpan/rowSpan/fill/borders/padding`. Spanning size = sum of spanned column widths/row heights.
- **Alignment/roles**: priority `cell.align` (incl. `text.align`) -> column `align` -> header default `start`; body `looksNumeric` auto-`end` (numbers/currency/percent/numbers with units) else `start`. Default role from theme `headerRole/bodyRole` (`tableHeader/tableBody`); cell/paragraph role overrides; vertical default `middle`.
- **Padding**: merge order theme table defaults (paddingY 14 / paddingX 10) -> `table.padding` -> `cell.text.inset` (only hand-built/modified returned objects) -> `cell.padding`; number = all sides, partial keys override then `normalizeInsets`, values are **not added**. `cell()` exposes no `text.inset/marks/fit`.
- **Borders**: table default `table.border`; omitted -> theme table defaults (`border` color, 1px solid); `tableBorder(color,width,dash)` returns full `{ color,width,dash }`; `table.border:null` disables the table default. `borders:null` removes all sides; omitted sides in a borders object inherit the table default; `side:null` removes that side; partial side fields fall back (`color/width` to table default, `dash` to solid); resolved width `<= 0`/non-finite -> `null`. **After `border:null`, explicit `cell.borders` still draw** (color/width fall back to theme/table default). Adjacent cells write shared edges independently; set both sides equal to match.
- **Fills/zebra** priority: (1) `cell.fill` if defined (`null` transparent); (2) header rows (`row < headerRows`): `headerFill` if defined (`null` transparent) else the theme table header fill; (3) body `bodyIndex = row - headerRows` odd and `stripeRows ?? true`: `stripeFill` first (`null` transparent) else the theme table stripe fill; if matched use it; (4) else `bodyFill` (`null` transparent) or the theme table body fill. Setting only `bodyFill` **cannot** remove default stripes: set `stripeRows:false` or `stripeFill` for a uniform body. Merges use the origin row. Header/body/stripe accept a token, hex string, `PaintDef`, or `null`; `table()` normalizes color strings to solid.
- **Opacity/formulas**: `TableOptions.opacity` exists, but PPTX writing throws `PptxUnsupportedError` for table opacity `< 0.9995` (compiler does not block); omit or set 1 and layer with fill opacity or token colors. Cells support `formulaRun`/`inlineFormula`/`\(...\)` with native output; **a table containing any formula cannot animate** (`MOTION_TARGET_UNSUPPORTED`); ordinary tables can. `TableNodeDef` = `{ kind:"table", columns, rows, headerRows?, rowHeights?, border?, padding?, headerFill?, bodyFill?, stripeFill?, stripeRows?, opacity?, frame?, ... }`.

## 8. Layout containers and native groups

```ts
interface StackOptions { id?:string; box:BoxInput; gap?:number; padding?:number|Partial<Insets>; align?:"start"|"center"|"end"|"stretch"; name?:string; tags?:string[] }
interface RowOptions extends StackOptions {}
interface GridOptions extends StackOptions { columns:number; columnGap?:number; rowGap?:number }
function stack(options:StackOptions, children:DocNode[]): StackNodeDef;
function row(options:RowOptions, children:DocNode[]): RowNodeDef;
function grid(options:GridOptions, children:DocNode[]): GridNodeDef;
interface GroupOptions { name?:string; tags?:string[]; layer?:"chrome"|"content"; locked?:boolean; opacity?:number }
type GroupChildNode = ShapeNodeDef | ImageNodeDef | TableNodeDef | ChartNodeDef | FormulaNodeDef | GroupNodeDef;
function group(id:string, boxInput:BoxInput, children:GroupChildNode[], options?:GroupOptions): GroupNodeDef;
```

### 8.1 `stack`/`row`/`grid`: transparent flexible layout

- `box` required. **`StackOptions` has no `opacity`** and does not accept/propagate `opacity/name/tags/locked`; `padding` uses `normalizeInsets`; negative `gap/columnGap/rowGap` clamp to 0. Layout is compile-time only: no Scene nodes or PPTX objects; visual children (including nested-container descendants) flatten recursively to top-level absolute coordinates. **Container ids are not Scene nodes and cannot be motion targets**; expanded visual nodes can use their ids.
- A child container needs explicit size: Stack child positive width+height; Row child positive height (width may be omitted to get a share); Grid child positive height (width always overridden by column width); else `DOC_MISSING_FRAME`. `intrinsicHeight` exists for Shape text, Image (asset ratio), estimated Table; Chart/Formula/Group and child containers without height error. Final content overrunning the container frame by `> 0.5px` -> `LAYOUT_OVERFLOW`. Default `align:"stretch"` **does not stretch a child with explicit width/height**.
- **Stack (vertical)**: visual child width = `frame.width ?? inner.width`, height = `frame.height ?? intrinsicHeight(child,width)` (`growShape` may increase); `y = cursor`, then `cursor += height + gap`. `align` is horizontal: center/end only if child width `< inner.width`; start/stretch begin at `inner.x` without widening. Nested containers take their own width/height and are placed on x by `align`.
- **Row (horizontal)**: `E = sum of explicit widths`, `A = children without explicit width`, `share = (inner.width - gap*(n-1) - E)/A`; `A > 0 && share < 1` -> `LAYOUT_OVERFLOW` (continues with at least 1px). Visual child width = `frame.width ?? share`; explicit widths don't flex; x accumulates width+gap. `align` is vertical: with `stretch`, visual children without explicit height get `inner.height` (`growShape` may increase), explicit heights are used, nested containers get `max(explicit height, inner.height)`; with center/end/start, nested containers keep their explicit height, visual children use explicit height if any (`growShape` may increase), otherwise `intrinsicHeight`.
- **Grid (equal columns)**: `cols = max(1, trunc(columns))`; `colW = (inner.width - columnGap*(cols-1))/cols`; `colW <= 0` -> `LAYOUT_OVERFLOW`. Every `cols` children form one row. **Child width is always overridden to `colW`** (explicit `frame.width` ignored). First measure child heights: nested containers use explicit height; visual nodes with explicit height use it (`growShape` may increase); otherwise `intrinsicHeight(child,colW)`. `rowH = max(1, ...)`; **all visual nodes in the row get `rowH`** (equal height, top-aligned); `rowTop += rowH + rowGap`. Short last row uses actual count; empty children create no rows.

### 8.2 `group(id, box, children, options?)`: native selectable group

- Returns `{ kind:"group", id, frame, children, name?, tags?, layer?, locked?, opacity? }`: an independent Scene group node and a native PPTX group. `id` required. Children only `GroupChildNode` (Shape/Image/Table/Chart/Formula/nested Group); **`stack`/`row`/`grid` are forbidden inside** (excluded by TS; bypassing gives compile diagnostic `GROUP_UNSUPPORTED_CHILD` and the child is skipped). Reverse is allowed: a group can be a layout child; layout gives it an absolute frame while its internals stay local.
- **Local coordinates**: child `frame.x/y` are relative to `group.frame` top-left; width/height are own px; no layout, no auto-scaling with the group; nested groups relative to direct parent. Child needs finite x/y and width/height `> 0`, else `DOC_MISSING_FRAME`. `line()` inside a group uses local px for `from`/`to`. `normalizeNodes` recursively gives id-less children `${groupId}:n${index}` and checks duplicates page-wide.
- **Animation**: an ordinary group animates only as a whole (including ordinary nesting); **inner children are not final top-level nodes and cannot animate alone** (`MOTION_TARGET_MISSING`); animate the whole group or move the child out. Recursively, any descendant formula node, inline-formula Shape/Table -> whole group `MOTION_TARGET_UNSUPPORTED`.
- **Opacity**: `Group`/ancestor opacity multiplies and inherits. Shape/Image/Group/schematic charts may be transparent. A group containing a **native Table, native Chart, or Formula** with inherited opacity `< 0.9995` passes the compiler but PPTX writer throws `PptxUnsupportedError`; keep such groups and ancestors omitted or `opacity:1`.

## 9. Formulas: block, inline, metrics, limits

```ts
interface FormulaOptions { id?:string; box?:BoxInput; fontSize?:number; color?:ColorValue; align?:"start"|"center"|"end"; name?:string; tags?:string[] }
function formula(latex:string, options?:FormulaOptions): FormulaNodeDef;
// Inline: formulaRun(latex, marks?), inlineFormula (same), or \(...\) inside ordinary text; see Section 4.
```

- **Block**: `formula(latex, options)` returns `kind:"formula"` (`latex, frame?, fontSize?, color?, align?, name?, tags?, id?`; NodeBase `locked/layer/opacity` are not in `FormulaOptions`). `latex` is plain LaTeX without `\(` `\)` or `$`. Defaults `color:"text"`, `align:"center"`, `fontSize:32` px. Finite `fontSize` clamps to **8-200**; non-finite falls back to 32. Always give a positive width/height box at top level or in layout; no auto-measure. PPTX font size `round(fontSize*75)` hundredths of a point (**not x100**); font fixed to Cambria Math. Compile uses built-in KaTeX -> MathML; PPTX converts to native OMML (`mc:AlternateContent`, fallback LaTeX text). Empty/invalid/unsupported LaTeX -> error `FORMULA_INVALID`, block node excluded from Scene.
- **Inline**: `formulaRun(latex, marks?)` returns `{ kind:"formula", latex, text:"", marks? }`; `inlineFormula` is identical. Ordinary run strings containing `\(...\)` (use `String.raw` or escape backslashes in TS source) are converted by the layout regex to the same inline formula. Works in any TextBody: `text/textBody`, `Shape.text`, table `cell()`/merged cells. `text` is fixed empty string; `latex` excludes delimiters; marks inherit role/mark color etc.; font size is always the paragraph role `size`, no separate parameter. A formula is always its own span (never merged with text) and an unbreakable wrap token.
- **Metrics**: inline MathML -> structured em estimate scaled by role px size, margins kept 4 decimals: `ascent = est.ascent*size*1.3`; `descent = est.descent*size*1.4`; `width = est.width*size*1.28 + size*0.06`; `height = ascent + descent`. Lines with tall formulas expand symmetrically by max ascent/descent and shift the baseline down. This is not a font-metrics engine: browser MathML and PowerPoint OMML may differ in width/spacing/height; long formulas, matrices, large operators, narrow containers need extra width/height and real-machine validation. No formula wrapping, numbering, or display environments.
- **Errors/animation**: invalid inline formula keeps `\(original latex\)` as plain-text fallback and also pushes error `FORMULA_INVALID` (`details.latex`), still blocking export. **Formula nodes, Shapes/Tables containing formula spans, and Groups recursively containing formulas cannot be animation targets** (`MOTION_TARGET_UNSUPPORTED`); SDK `motion()` does not precheck; compile time reports it.

## 10. Charts `chart()`

### 10.1 API and representation

```ts
interface ChartYAxisDef { title?:string; min?:number; max?:number; numberFormat?:"number"|"percent"|"integer" }
interface ChartFlowDef { from:string; to:string; value:number; color?:ColorValue }
interface ChartSeriesDef { name:string; values:number[]; color?:ColorValue; type?:"column"|"line"|"area"; chartType?:"column"|"line"|"area"; axis?:"primary"|"secondary"; xValues?:number[]; sizeValues?:number[]; openValues?:number[]; highValues?:number[]; lowValues?:number[] }
interface ChartSpecDef { type:"column"|"bar"|"line"|"area"|"pie"|"doughnut"|"scatter"|"bubble"|"radar"|"candlestick"|"waterfall"|"combo"|"heatmap"|"treemap"|"sunburst"|"sankey"; categories:string[]; series:ChartSeriesDef[]; title?:string; showLegend?:boolean; legendPosition?:"top"|"bottom"|"right"; showDataLabels?:boolean; yAxis?:ChartYAxisDef; radarStyle?:"standard"|"marker"|"filled"; flows?:ChartFlowDef[] }
interface ChartOptions { id?:string; box?:BoxInput; title?:string; showLegend?:boolean; legendPosition?:"top"|"bottom"|"right"; showDataLabels?:boolean; yAxis?:ChartYAxisDef; opacity?:number; name?:string; tags?:string[] }
function chart(spec:ChartSpecDef, options?:ChartOptions): ChartNodeDef;
```

- Returns `{ kind:"chart", spec:{ ...spec, ...overrides }, id?, frame?, opacity?, name?, tags? }`. Same-name options (`title/showLegend/legendPosition/showDataLabels/yAxis`) shallow-merge over spec; never pass explicit `title:undefined` etc. or it erases the spec field. Options reject `layer/locked`.
- **Classes** (documentation terms, not API fields):
  - `native` (11): `column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, combo`. Scene `kind:"chart"`; PPTX native ChartML + chart rels + embedded xlsx with editable data.
  - `native-approx` (1): `waterfall`. Scene `kind:"chart"` with native chart parts, but PPTX renders a stacked `column`/bar approximation using a transparent Base series and visible Height series. No native waterfall connectors; dashed preview connectors are absent in PPTX; no total semantics.
  - `schematic` (4): `heatmap, treemap, sunburst, sankey`. Compiled to Scene/PPTX `kind:"group"` of native shapes (`representation:"schematic"`, tags `chart:schematic`, `chart:<type>`), **not** an editable-data chart: no ChartML, embedded workbook, or chart part. Direct chart rendering calls throw for schematics.
- `yAxis` controls only the value axis; ignored and not validated for `pie`/`doughnut`/schematics. `radarStyle` validated only for `radar`. `flows` required only for `sankey`; on any other type its presence (even `[]`) -> `CHART_INVALID_DATA`. Native chart `opacity` omitted or 1 only; anything else -> compile error `CAPABILITY_UNSUPPORTED` and the node is dropped. Schematic `opacity` is applied to the outer group. Charts contain no formulas. Ordinary native charts, schematic charts (by chart id), and ordinary groups animate as a whole.

### 10.2 Common spec fields and validation

All numbers must be true finite `number`s: no `NaN`, `Infinity`, numeric strings, or `null` placeholders (except explicitly allowed negative ranges). `categories` is required, non-empty, each item non-empty after trim. Channel lengths default to the category count.

| Field | Type / default | Rules |
|---|---|---|
| `type` | required, 16 literals | Any other value (typos, `line3D`, `funnel`, `map`, `stock3D`) -> `CHART_UNSUPPORTED_TYPE`; never approximated. |
| `categories` | `string[]`, required | Non-empty array; each item non-empty after trim; count = number of slots. |
| `series` | `ChartSeriesDef[]`, required | Normally >= 1; only `sankey` may use `[]` (needs non-empty `flows`); empty/non-array -> `CHART_INVALID_DATA`. |
| `title` | `string?` | In-chart title (shape-drawn for schematics); empty = none; must be string. |
| `showLegend` | `boolean?`, default `true` | Effective on native charts; ignored by schematics; non-boolean errors. |
| `legendPosition` | `"top"\|"bottom"\|"right"`, default `"bottom"` | No `left`. Invalid still reports `CHART_INVALID_DATA` even with `showLegend:false` or schematics. |
| `showDataLabels` | `boolean?`, default `false` | Native charts show each value (waterfall: signed delta); schematics ignore and label automatically; non-boolean errors. |
| `yAxis` | `ChartYAxisDef?` | Value axis only (`bar`: horizontal numeric axis; `scatter`/`bubble`: Y only; `radar`: value axis). See below. |
| `radarStyle` | `"standard"\|"marker"\|"filled"`, default `"marker"` | Validated only for `radar`; ignored by other types. |
| `flows` | `ChartFlowDef[]?` | Only `sankey`, required non-empty; any value on another type -> `CHART_INVALID_DATA`. |

- **`yAxis`** `{ title?:string; min?:number; max?:number; numberFormat?:"number"|"percent"|"integer" }`: `title` string; `min/max` finite numbers (**`min < max` not validated**); `numberFormat` default `number` (General), `percent` displays `0%` (0.25 -> 25%, never auto x100), `integer` displays `0`. `pie`/`doughnut` and the four schematics ignore it completely without validation (invalid values raise nothing). No `xAxis`, secondary axis, stacking, or 3D config.
- **Series fields**: `name` (`string`, required, type-checked only, not forced non-empty): series/legend/row/parent-ring name; `sankey.series` not drawn. `values` (`number[]`, required, length = category count, each finite): Y for ordinary charts; pie/doughnut slices; heatmap cells; treemap/sunburst areas; candlestick Close; waterfall signed delta; scatter/bubble Y. `color` (theme token or `#RRGGBB` hex): ordinary charts default to the theme `chart` palette at `i % len`, and an explicit override does not shift later unspecified series; pie/doughnut explicit color makes the entire chart monochrome, omitted cycles the palette per slice by category index; schematics ignore it visually (an invalid color may still error). Unknown token -> `THEME_UNKNOWN_ROLE`; malformed hex is rejected as an invalid color. `type/chartType` (`"column"|"line"|"area"`): combo only, `type` wins if both; ignored by other types. `axis` (`"primary"|"secondary"`): combo only, default primary; `"secondary"` explicitly -> `CHART_INVALID_DATA` (unimplemented). `xValues` (`number[]`): required for scatter/bubble, equal length, finite, may be negative/repeated/unsorted; ignored by others. `sizeValues` (`number[]`): bubble required, equal length, finite, **>= 0**; ignored by others. `openValues` (`number[]`): candlestick optional; omitted = HLC, present = OHLC; all series must share one mode. `highValues`/`lowValues` (`number[]`): candlestick required, equal length, finite.
- **`ChartFlowDef`** (`sankey.flows` only): `{ from, to: string; value: number; color?: ColorValue }`; `from`/`to` must exactly match a `categories` label; `value` finite `> 0`; `color` optional token or hex string; invalid type -> `CHART_INVALID_DATA`, an invalid color string silently falls back. Prefer valid tokens or hex. Resolution does not validate conservation, loss, cycles, or self-loops (self-loops do not error); ensure a DAG and sound totals yourself. `sankey.series` is not drawn; `series: []` recommended.

### 10.3 Chart colors, theme, fonts, opacity

- **Tokens or hex everywhere**. Each ordinary series uses explicit `series[i].color` (a theme token or `#RRGGBB`) when given, otherwise the theme `chart` palette at `i % palette.length`. An explicit override does not shift later unspecified series. Unknown tokens report `THEME_UNKNOWN_ROLE`; malformed hex is rejected as an invalid color. Pie/doughnut: an explicit `series[0].color` colors every slice the same (monochrome); omit it to cycle the `chart` palette per slice by category index. Waterfall: negative deltas are forced to the theme `danger` color; non-negative deltas use the series color. Candlestick up/down colors are fixed by the SDK and ignore `series.color`.
- **Schematic colors**: `heatmap` linearly maps the global matrix minimum to maximum onto the theme's sequential color ramp (derived by the SDK from the palette, low to high); `treemap` and `sunburst` take colors from the theme `chart` palette by category/node index; `sankey` colors nodes from the palette by index and flows from a valid `flow.color` (token or hex) or the palette by flow index at about 0.42 opacity. Because the normalized theme always provides every palette and semantic color, valid themes do not raise missing-color errors for schematics. For schematics `showLegend/legendPosition/showDataLabels/yAxis/series[].color` have no visual effect (`title` is drawn, `flows[].color` works); the first three still get generic type/value validation, and `yAxis` is not validated at all.
- **Chart typography and chrome**: chart title, label, axis, grid, and legend colors are derived from the deck theme, and chart text uses the theme's fonts and fixed SDK sizes (title 20, label 13, axis 12, legend 13 px). `defineTheme` has no chart-specific font or size fields, and charts have no per-chart font/size options.
- **Opacity**: native charts (including waterfall/combo) accept omitted or 1 only; any other value -> compile `CAPABILITY_UNSUPPORTED` and node dropped. Schematic opacity lives on the generated group and makes the whole diagram transparent. Opacity is on the node/`ChartOptions`, not `spec`.
### 10.4 All 16 types: data constraints, limits, and minimal examples

Each example line is a valid `ChartSpecDef`; call `chart(spec, { id:"demo", box:[72,110,1136,520] })`. Only required data plus color examples shown; optional fields above. Colors use theme tokens or direct hex. Pie and doughnut omit `series.color` because an explicit series color makes the whole chart monochrome. Classes: `native` = native ChartML + workbook; `native-approx` = native stacked-bar approximation; `schematic` = native-shape diagram, not a data chart.

| `type` | Class | Per-series data requirements and exact limits / semantics |
|---|---|---|
| `column` | native | `values` = Y; >= 1 series; length = category count; finite, may be negative/0, no null gaps. Clustered columns, not stacked/100%, no secondary axis; category axis equidistant; `yAxis` effective. |
| `bar` | native | Same data rules as `column`. Horizontal clustered bars; `yAxis` controls the numeric axis; no stacking. |
| `line` | native | `values`; >= 1 series; finite. Equidistant category axis; fixed 2pt solid line + dots, no smoothing, no gap semantics. |
| `area` | native | `values`; >= 1 series; finite. Standard overlapping areas (~22% fill + 2pt outline), not stacked; multiple series overlap and can obscure each other. |
| `pie` | native | Exactly 1 series. Resolver does not reject 0/negative but preview splits sectors only for `> 0` (others skipped); use all positive with meaningful total. Default categorical per slice; explicit `series[0].color` makes whole pie monochrome. `yAxis` ignored. Prefer <= 5 slices. |
| `doughnut` | native | Exactly 1 series; same data/color rules as pie. Fixed `holeSize=50`, `firstSliceAng=0`, not adjustable; no center-text API (an external `text` Shape may overlay without covering); PPTX writes no `dLblPos`. Prefer 2-4 slices. |
| `scatter` | native | `values` = Y and `xValues` required, equal length, finite; `xValues` may be negative/repeated/unsorted; >= 1 series. Two numeric axes, dots only, no lines/trendline; `categories` are point slot names only; no x-axis config; `showDataLabels` shows Y only, not `(x,y)`. |
| `bubble` | native | `values` = Y, `xValues`, `sizeValues` required, equal length, finite; `sizeValues >= 0`; >= 1 series. Two numeric axes; `size` is raw **area** value, globally normalized so max = 100 (tiny positive floored at 2; 0 stays 0; same value in ChartML cache and workbook), not radius/diameter; all series share one max. No connecting lines, per-point colors, negative sizes, or trendlines; `yAxis` controls Y only; labels show Y. |
| `radar` | native | `values`; >= 1 series; equal length, finite. `radarStyle`: `standard` lines only; `marker` (default) lines + dots; `filled` ~22% fill + dots + lines. No `spider` alias; < 3 categories degenerates without resolver error; labels overlap easily. Prefer 4-7 same-unit dimensions with explicit `yAxis.min/max`. |
| `candlestick` | native | `values` = Close; `highValues`/`lowValues` required; `openValues` optional; all equal length, finite; >= 1 series (single recommended). All chart series must be all OHLC (open present) or all HLC (open omitted); mixing -> `CHART_INVALID_DATA`. OHLC: every point `high >= max(open,close)` and `low <= min(open,close)`; HLC uses `open = close`, so `high >= close >= low`; always `high >= low`. Fixed up/down colors (series.color ignored); labels show Close; no volume/moving averages. |
| `waterfall` | native-approx | Exactly 1 series; `values` = signed deltas (positive/negative/0). Running total starts 0; each step `start=running`, `end=start+delta`, `base=min(start,end)`, `height=abs(delta)`. Negative delta -> theme `danger` color, non-negative -> series color. PPTX approximates with stacked bar (transparent Base + visible Height; `gapWidth=55`, `overlap=100`); `showDataLabels` shows custom signed delta (`+` on positives, minus on negatives; label color chosen by backdrop for contrast). No `total/isTotal/subtotal` handling: add an explicit delta back to zero for a total (colored as a normal delta). Preview dashed connectors absent in PPTX; no native connectors/multi-series/stacked-total semantics. |
| `combo` | native | >= 1 series, `values` finite equal length. Mark = `type ?? chartType ?? (first ? "column" : "line")`; `type` wins over `chartType`; `type:"bar"` or both invalid -> `CHART_INVALID_DATA`. `axis` default primary; any `secondary` -> `CHART_INVALID_DATA` (unimplemented). Same marks group into one native chart but all share the primary axes; never stacked. Line labels above points; column/area use native default positions. Don't mix different units: split or normalize. |
| `heatmap` | schematic | Each series is one row, `values` are columns; >= 1 row; length = category count; finite, may be negative/0/positive. Global min->max linearly interpolated across the theme's sequential ramp, which the SDK derives from the palette (`min=max` avoids zero division and uses the low end). No color bar/legend/axis titles. Cell number drawn only if `value >= 0` and (`cellW >= 34px` or `cellH >= 24px`), rounded to <= 2 decimals, white/theme label color by luminance; negatives get colored cells without numbers. Row/col labels always attempted (theme axis size); no `showDataLabels` control. Prefer <= 8x8 or enlarge box. |
| `treemap` | schematic | Exactly 1 series; `values` finite, non-negative, at least one `> 0` (all non-positive -> `CHART_INVALID_DATA`). Single-level alternating horizontal/vertical slice-and-dice in input order: first item gets band `max(0.02, value/total)`, rest recurse; not squarified/optimal, so put large/important items first. Rectangles use the theme `chart` palette by category index. Category name drawn only if inner width `>= 42px` and height `>= 24px`; value additionally only if height `>= 40px` (<= 2 decimals, white/theme color by luminance). No hierarchy/nesting/drill-down/legend/label toggle. |
| `sunburst` | schematic | >= 1 parent series; every `values` length = category count, non-negative finite; at least one `> 0` overall (all zero -> `CHART_INVALID_DATA`). Fixed two levels: parent sector angle = that series sum / grand total; children split by values within that parent; same `categories[j]` repeats under each parent. Parent color is the theme `chart` palette at `(parentIndex*2) % len`; child at `childIndex % len`. No third level/drill-down/legend/interaction. Parent label only if angle `> 0.3rad` (font <= 12); child only `> 0.28rad` (font <= 11); zeros/near-zeros skipped. Center always shows all parent series names joined by `" · "`; no separate center-text API; title drawn. |
| `sankey` | schematic | Non-empty `categories` = all nodes; non-empty `flows` of objects with `from`/`to` exactly in `categories` and `value` finite `> 0`; usually `series: []` (not drawn). Nodes are 16px-wide rects colored from the theme `chart` palette by node index. A valid `flow.color` (token or hex) overrides the flow color; otherwise flows cycle the palette by flow index at ~0.42 opacity; **an invalid flow color falls back silently without a diagnostic**. Resolver does not check inflow=outflow, losses, cycles, or self-loops; supply a DAG and conservation. Layout uses topological longest-path layers with fallbacks; avoid relying on cyclic layout. Only node names are drawn beside nodes (left for last layer, else right); **no flow value labels, legend, or interaction**. Prefer 6-12 nodes, <= 4 layers, ample box size. |

```ts
// native (11)
{ type:"column", categories:["Q1","Q2","Q3"], series:[{ name:"Revenue", values:[12,18,22], color:"primary" }, { name:"Cost", values:[8,12,13], color:"#8A5D8C" }] }
{ type:"bar", categories:["Organic search","Partners","Social"], series:[{ name:"Conversion rate", values:[0.18,0.26,0.11], color:"#0D5C63" }] }
{ type:"line", categories:["Jan","Feb","Mar"], series:[{ name:"Mobile", values:[32,36,41], color:"primary" }, { name:"Desktop", values:[28,27,29], color:"#B54A2A" }] }
{ type:"area", categories:["Q1","Q2","Q3"], series:[{ name:"Hours saved", values:[120,280,460], color:"accent" }] }
{ type:"pie", categories:["Direct","Online","Retail"], series:[{ name:"Revenue", values:[50,30,20] }] }
{ type:"doughnut", categories:["R&D","Marketing","Operations"], series:[{ name:"Budget", values:[55,28,17] }] }
{ type:"scatter", categories:["Sample A","Sample B","Sample C"], series:[{ name:"Samples", values:[4.6,3.9,4.8], xValues:[29,49,79], color:"#5B6D9E" }] }
{ type:"bubble", categories:["Product A","Product B","Product C"], series:[{ name:"Product line", values:[18,32,12], xValues:[0.22,0.48,0.35], sizeValues:[10,25,40], color:"info" }] }
{ type:"radar", categories:["Strategy","Design","Engineering","Delivery"], series:[{ name:"Team A", values:[4,3.5,4.5,3], color:"primary" }, { name:"Team B", values:[2.5,4.5,3,4], color:"#8A5D8C" }], radarStyle:"filled" }
{ type:"candlestick", categories:["D1","D2","D3"], series:[{ name:"ACME", values:[104,106,103], openValues:[100,104,107], highValues:[108,109,108], lowValues:[98,101,101] }] } // fixed up/down colors; series.color ignored
{ type:"combo", categories:["Q1","Q2","Q3"], series:[{ name:"Revenue", values:[12,18,22], type:"column", color:"primary" }, { name:"Margin", values:[4,6,8], type:"line", color:"#B54A2A" }, { name:"Range", values:[10,14,12], chartType:"area", color:"#5B6D9E" }] }
// native-approx (1)
{ type:"waterfall", categories:["Opening","Growth","Cost"], series:[{ name:"Change", values:[120,35,-40], color:"primary" }] } // negative deltas use theme danger
// schematic (4); series.color is ignored, palette/index rules apply
{ type:"heatmap", categories:["Mon","Tue","Wed"], series:[{ name:"AM", values:[18,32,28] }, { name:"PM", values:[45,52,39] }] }
{ type:"treemap", categories:["Direct","Partners","Online"], series:[{ name:"Revenue", values:[50,30,20] }] }
{ type:"sunburst", categories:["Enterprise","Pro"], series:[{ name:"East", values:[60,40] }, { name:"South", values:[45,55] }] }
{ type:"sankey", categories:["Collect","Clean","Publish"], series:[], flows:[{ from:"Collect", to:"Clean", value:70, color:"primary" }, { from:"Clean", to:"Publish", value:55, color:"#1C5A8A" }] }
```

Studio's chart dialog edits only 10 native types (`column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick`); all others are authored in SDK code or the managed document's `spec`. Keep schematic specs as `kind:"chart"` plus full `spec`, never hand-edit the resolved Scene.

## 11. Icons `libraryIcon`

```ts
const LIBRARY_ICON_NAMES: string[]; // 394 items
type LibraryIconName = string;
interface IconOptions { box?:BoxInput; color?:ColorValue; strokeWidth?:number; opacity?:number; id?:string; name?:string }
function libraryIcon(name:LibraryIconName, options?:IconOptions): ShapeNodeDef;
```

- Root and `@faslide/sdk/icons` export the same `libraryIcon`, `LIBRARY_ICON_NAMES`, `LibraryIconName`. Only Lucide icons exist: the 394 exact kebab-case names below, each an editable native stroke path, not an image, icon font, external SVG, or runtime dependency. `LibraryIconName` is just `string`, so typos pass type checking; unknown names throw an `Error` immediately in the SDK. Check `LIBRARY_ICON_NAMES.includes(name)` or this index first.
- Returns an ordinary native `ShapeNodeDef` (`kind:"shape"`, custom path, 24x24 viewBox, **`fill:null` fixed stroke-only**); works in nodes, layouts, or group children (local coordinates) and is animatable by `id`. `color` defaults to `"text"` (a theme token or direct `#RRGGBB` hex); `strokeWidth` defaults to 2px solid; `box` defaults to `[0,0,28,28]` (square recommended); `id` defaults to `icon-<name>` (same-name repeats on one page need unique ids); `name` defaults to `lucide:<name>`; `opacity` is node-level. `IconOptions` has only `id/name/box/color/strokeWidth/opacity`: no `fill`, `dash`, gradient, `tags`, `layer`, or `locked`. Filled/gradient shapes use `path()`, `shape()`, or `presetShape()`. Example: `libraryIcon("lightbulb", { id:"icon-insight", box:[108,112,36,36], color:"accent", strokeWidth:1.75 })`; a direct hex such as `color:"#B54A2A"` works equally. Color/size/restraint guidance is in [design.md](design.md).

**Full index (394 names, alphabetical; exact match):**

```text
accessibility, activity, alarm-clock, align-center, align-end-horizontal, align-end-vertical, align-left,
align-right, align-start-horizontal, align-start-vertical, angry, apple, archive, arrow-down,
arrow-down-left, arrow-down-right, arrow-left, arrow-right, arrow-up, arrow-up-left, arrow-up-right, at-sign,
award, baby, badge-alert, badge-check, badge-dollar-sign, badge-help, badge-info, badge-plus, banknote,
baseline, battery, beer, bell, bell-off, bell-ring, bike, binary, blocks, bluetooth, bold, book, book-marked,
book-open, bookmark, bot, box, boxes, braces, brain, briefcase, bug, building, building-2, bus, cake,
calculator, calendar, calendar-check, calendar-clock, calendar-days, calendar-plus, calendar-x, camera, car,
chart-area, chart-bar, chart-column, chart-line, chart-pie, chart-scatter, check, check-check, chevron-down,
chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle,
circle-alert, circle-check, circle-check-big, circle-dollar-sign, circle-help, circle-play,
circle-user-round, circle-x, circuit-board, clipboard, clipboard-check, clipboard-list, clock, clock-3,
clock-4, cloud, cloud-rain, cloud-upload, code, code-xml, coffee, coins, columns-3, combine, compass,
component, contact, copy, copyright, cpu, credit-card, crosshair, cup-soda, database, diamond, divide,
dollar-sign, droplet, equal, eraser, euro, expand, eye, eye-off, facebook, factory, fast-forward, figma,
file, file-check, file-plus, file-spreadsheet, file-text, filter, fingerprint, flame, flower-2, focus,
folder, folder-closed, folder-git-2, folder-open, folder-sync, frown, fullscreen, gamepad-2, gauge, gift,
git-branch, git-commit-horizontal, git-merge, git-pull-request, github, glasses, globe, graduation-cap,
grid-2x2, grip, grip-horizontal, grip-vertical, group, hand, hard-drive, hash, heading-1, heading-2,
heading-3, headphones, heart, hexagon, highlighter, history, hourglass, house, id-card, image, image-plus,
images, inbox, info, instagram, italic, kanban, key, keyboard, lamp, landmark, laptop, laugh, layers,
layers-2, layout-dashboard, layout-grid, layout-list, layout-template, leaf, library, library-big, lightbulb,
link, link-2, linkedin, list, list-checks, list-ordered, loader, loader-circle, lock, lock-open, log-in,
log-out, mail, map, map-pin, maximize, medal, meh, memory-stick, menu, message-circle, message-square,
message-square-warning, mic, mic-off, milestone, minimize, minus, monitor, moon, mountain, mouse,
mouse-pointer, mouse-pointer-2, mouse-pointer-click, move-down, move-horizontal, move-left, move-right,
move-up, move-vertical, music, navigation, network, newspaper, notebook, notebook-pen, octagon,
octagon-alert, package, paint-bucket, paintbrush, palette, party-popper, pause, pen-tool, pencil, percent,
phone, pipette, pizza, plane, play, plug, plus, podcast, pound-sterling, power, printer, puzzle, quote,
radio, receipt, rectangle-horizontal, redo, redo-2, refresh-ccw, refresh-cw, repeat, rewind, rocket,
rotate-ccw, rotate-cw, rows-3, rss, save, save-all, scan-face, scan-line, scissors, scroll-text, search,
send, send-horizontal, server, settings, settings-2, shapes, share, share-2, sheet, shield, shield-alert,
shield-check, shield-x, ship, shopping-bag, shopping-cart, shrink, shuffle, siren, skip-back, skip-forward,
slack, sliders-horizontal, sliders-vertical, smartphone, smile, snowflake, sparkles, speaker, sprout, square,
square-kanban, stamp, star, sticker, store, strikethrough, sun, table, tablet, tag, tags, target, tent,
terminal, text, thermometer, thumbs-down, thumbs-up, ticket, timer, timer-reset, touchpad, train-front,
trash, trash-2, tree-pine, trending-down, trending-up, triangle, triangle-alert, trophy, truck, tv, twitter,
type, umbrella, underline, undo, undo-2, ungroup, unlink, user, user-check, user-cog, user-minus, user-plus,
user-round, user-x, users, utensils, video, volume-2, volume-x, wallet, wallet-cards, wand-sparkles,
warehouse, watch, waypoints, webhook, wifi, wind, wine, workflow, x, youtube, zap, zoom-in, zoom-out
```

## 12. Motion and slide transitions

### 12.1 API and the 14 effects

```ts
type MotionTarget = string | { id?:string };
type MotionStart = "onClick"|"withPrevious"|"afterPrevious";
type MotionEdge = "top"|"right"|"bottom"|"left";
type MotionDirection = "up"|"right"|"down"|"left";
interface MotionOptions { start?:MotionStart; duration?:number; delay?:number; from?:MotionEdge; to?:MotionEdge; direction?:MotionDirection; scale?:number; degrees?:number; path?:MotionPathDef }
function motion(target:MotionTarget, effect:MotionEffectName, options?:MotionOptions): MotionSpec;
const animate: typeof motion; // same function
```

`motion`/`animate` only builds a serializable spec: target string or its `.id`, non-empty effect, and copies defined options `start/duration/delay/from/to/direction/scale/degrees/path` as-is. SDK prechecks only non-empty target id and non-empty effect string; it does **not** validate effect vocabulary, parameter applicability, ranges, target existence, or formulas. Compiler `resolveSlideMotion` reports diagnostics and skips invalid entries. Specs live in slide `animations`, never section/deck.

| `effect` | Category | Default ms | Specific parameter: default / valid range |
|---|---|---|---|
| `appear` | entrance | 1 (instant) | None; toggles visibility only; **no `duration`**. |
| `fadeIn` | entrance | 500 | None. |
| `flyIn` | entrance | 500 | `from: MotionEdge`, default `"bottom"` (enters from that edge). |
| `wipe` | entrance | 500 | `direction: MotionDirection`, default `"down"` (wipe boundary travel direction). |
| `zoom` | entrance | 500 | None; scales in from 0. |
| `pulse` | emphasis | 500 | `scale` default 1.08; peak multiplier finite, rounded to 1e-5 must be `> 1` and `<= 4`; returns to original size; span = 2 x duration. |
| `grow` | emphasis | 2000 | `scale` default 1.5; target multiplier rounded to 1e-5 in `[0.01,10]` and `!= 1`; 0.5 shrinks to 50% and stays. |
| `spin` | emphasis | 2000 | `degrees` default 360; finite non-zero, `abs(degrees) <= 3600`, representable in 1/60000 deg; positive clockwise. |
| `fadeOut` | exit | 500 | None. |
| `disappear` | exit | 1 (instant) | None; toggles hidden only; **no `duration`**. |
| `flyOut` | exit | 500 | `to: MotionEdge`, default `"bottom"` (flies out to that edge and hides). |
| `wipeOut` | exit | 500 | `direction: MotionDirection`, default `"down"`. |
| `zoomOut` | exit | 500 | None; enlarges and hides. |
| `motionPath` | path | 2000 | `path: MotionPathDef` **required** (relative to node layout position). |

- **General**: `start` default `"onClick"`; `withPrevious`/`afterPrevious` auto-chain per PowerPoint Start semantics; first automatic items on a page start on their own. `delay` default 0, finite `0-600000` ms, rounded to integer. Non-instant `duration` finite `[1,600000]` ms, rounded. `appear`/`disappear` fixed 1ms; passing `duration` -> `MOTION_PARAM_INVALID` (`delay` still allowed); `span = duration` (2x for `pulse`). No easing, repeat, autoReverse, triggers, sounds, or Morph.
- **Strict whitelist**: only `target, effect, start, duration, delay` plus effect-specific parameters (`from` only flyIn; `to` only flyOut; `direction` only wipe/wipeOut; `scale` only pulse/grow; `degrees` only spin; `path` only motionPath). Unknown/inapplicable fields -> `MOTION_PARAM_INVALID`. Invalid entries are skipped, valid entries keep authored order, but any error blocks export.

### 12.2 `motionPath` and valid targets

```ts
interface MotionPoint { x:number; y:number }
type MotionPathSegment = { type:"L"; x:number; y:number } | { type:"C"; c1x:number; c1y:number; c2x:number; c2y:number; x:number; y:number };
interface MotionPathDef { origin?:MotionPoint; segments:MotionPathSegment[] }
```

- Coordinates are **slide-fraction offsets relative to the node's layout position**: x / slide width, y / slide height, y positive downward; not px/absolute and not multiplied by node size. `origin` default `{ x:0, y:0 }`; `segments` non-empty, at most **32**; only `L` lines and `C` cubic Beziers (no Q/Z/arc). `path` allows only `origin/segments`; `origin` and `L` allow only `x,y` (`L` adds `type`); `C` allows only `type,c1x,c1y,c2x,c2y,x,y`. All coordinates including control points finite with absolute value `<= 4`. Missing/empty/over-limit/unknown keys -> `MOTION_PARAM_INVALID`. Normalized motion includes `path` and `pathData` (e.g. `"M 0 0 L 0.25 0 E"`, at most 5 decimals).
- **Animatable** (must be a final top-level Scene node of this page, exact `id`, not name/tags, not cross-page): ordinary Shapes (`rect/roundRect/ellipse/path/text/presetShape` etc. with **no formula**), `line()`/`connector()`, `image()`, ordinary **table without formulas**, native `chart()`, schematic `chart()` (use chart id to animate the whole group), ordinary **group without formulas** (whole group). Visual children expanded from layouts keep ids and can animate.
- **Rejected**: layout container ids `stack/row/grid` -> `MOTION_TARGET_UNSUPPORTED` (animate expanded visual nodes instead). `formula()` nodes, Shapes/Tables containing `formulaRun`/`inlineFormula`/`\(...\)`, and any Group with such a descendant as a whole -> `MOTION_TARGET_UNSUPPORTED`. Group inner children and schematic automatic child shapes cannot be targets. Unknown ids, ids from another page, or dropped ids -> `MOTION_TARGET_MISSING`. Non-array `slide.animations` or non-plain-object entries -> `MOTION_INVALID`; missing/unknown effect -> `MOTION_EFFECT_UNSUPPORTED`. Formula targets are rejected because those nodes are wrapped in `mc:AlternateContent` and PowerPoint cannot safely bind `p:timing`; do not bypass this.

### 12.3 Slide transitions and animation forms

```ts
type SlideTransitionType = "fade"|"push"|"wipe"|"cover"|"dissolve"|"zoom";
slide({ id:"cover", transition:"fade", animations:[ motion("title","fadeIn",{ duration:600 }) ] }, nodes);
slide({ id:"cover", transition:"fade" }, nodes, [ motion("title","fadeIn",{ duration:600 }) ]); // third argument wins
```

- `transition` accepts only those six native full-slide transitions; no direction/speed options. Other values -> `TRANSITION_UNSUPPORTED` and the page writes no transition; omitted = none. Not allowed on section/deck.
- `animations` lives only on `slide`: `options.animations` or third argument. Effective value `animations ?? options.animations`: **a present third argument (even `[]`) completely overrides `options.animations`, no merge**; specs are shallow-copied. Non-array `options.animations` (e.g. one object) -> `MOTION_INVALID`; `[]` -> empty motion data, no effects; both omitted -> static page. `notes` is speaker notes; `name` is slide display name.

## 13. Documents, starters, helpers

```ts
type PageSizeInput = "16:9" | "4:3" | { width:number; height:number };
interface DeckOptions { title:string; theme:Theme; size?:PageSizeInput; language?:string; author?:string; subject?:string; defaults?:{ background?:BackgroundInput } }
interface SectionOptions { title?:string; background?:BackgroundInput }
interface SlideOptions { id:string; name?:string; background?:BackgroundInput; notes?:string; transition?:SlideTransitionType; animations?:MotionSpec[] }
function defineDeck(options:DeckOptions, sections:SectionDoc[]): DeckDoc;
function section(id:string, options:SectionOptions, slides:SlideDoc[]): SectionDoc;
function slide(options:SlideOptions, nodes:DocNode[], animations?:MotionSpec[]): SlideDoc;
const defineSlide: typeof slide;
function normalizeNodes(nodes:DocNode[], prefix:string): DocNode[];
```

- `defineDeck` returns `{ schema:1, meta:{ title, language?, author?, subject? }, size, theme, defaults?, sections }`. `title` and `theme` are required; build `theme` with `defineTheme` at module top and pass it here. Empty title -> compile `DOC_INVALID`. Missing section/slide ids backfill `section-1...`/`s1-p1...`; each page runs `normalizeNodes(nodes, "slide:" + slideId)`. Duplicate section/slide ids or collisions with node ids -> compiler `DOC_DUPLICATE_ID`. `defaults` accepts only `background` (normalized). `section` normalizes background; empty title is omitted. `slide(options, nodes, animations?)` shallow-copies specified options/specs and normalizes nodes. `normalizeNodes` does not mutate originals, shallow-copies each level, fills missing ids recursively through `stack`/`row`/`grid`/`group.children`, and throws immediately on a same-page duplicate. There is no theme or color-variant option on `defaults`, `section`, or `slide`.
- **`metricCard(props: MetricCardProps): ShapeNodeDef`**: `props = { id?, box?, label:string, value:string, detail?:string, fill?:FillInput }`. Returns a **single native `roundRect`**: `radius:18`, fill defaults to the `"surface"` token (explicit `fill:null` stays unpainted), `stroke:stroke("border", 1)`, `shadow:"soft"`; embedded paragraphs `eyebrow` (label), `metric` (value), optional `small` (detail); `verticalAlign:"middle"`, `inset:{ top:20, right:20, bottom:18, left:20 }`. Text colors come from the theme roles. **No `accentEdge` or `textColor` option**; for an accent edge or custom text colors compose a `roundRect` with tokens or direct hex.
- **`footer(props: FooterProps): DocNode[]`**: `props = { box?, text:string, page?:number, total?:number }`. **Returns an array; spread as `...footer(...)`**. Default frame `{ x:72, y:648, width:1136, height:32 }` (custom canvas needs `box`). Always returns a 1px rule `rect` (`fill:"border"`, `opacity:0.35`, `layer:"chrome"`, `locked:true`, tags `["chrome","footer-rule"]`) plus text (`role:"caption"`, chrome, locked, tags `["chrome","footer-text"]`, box `[x,y+12,width-100,24]`). When `page !== undefined`, appends a page-number text (align `end`, box `[x+width-96,y+12,96,24]`, tags `["chrome","page-number"]`): `page` uses `padStart(2,"0")`; truthy `total` shows `"07 / 12"` (`total=0` shows page only, `page=0` shows `"00"`). Returned nodes have no explicit ids. **No `inverse` option**: colors follow the deck theme (`border`, `muted` caption), so a dark deck palette gives a dark footer; on an isolated dark panel compose nodes manually with explicit light `color`.
- **`tone`**: a convenience object of readable aliases for public tokens. Its keys and values are `text:"text"`, `muted:"muted"`, `accent:"accent"`, `primary:"primary"`, `onPrimary:"onPrimary"`, `onAccent:"onAccent"`, `canvas:"background"`, `raised:"surface"`, `surface:"surface"`, `border:"border"`, `positive:"positive"`, `warning:"warning"`, `danger:"danger"`, `info:"info"`. Thus `fill: tone.canvas` equals `fill: "background"` and `fill: tone.raised` equals `fill: "surface"`. It is optional readability sugar, not a separate palette or a way to name a second theme; there are no legacy role aliases.
- **`createStarterDeck(title?: string): DeckDoc`**: returns a directly compilable small starter deck (an opening cover and a content page with neutral sample copy and its own neutral palette built via `defineTheme`). It takes no theme key or palette argument and is not a built-in theme preset. `title` defaults to the built-in untitled label; pass an explicit title. Replace sample copy with your own content; for authored decks prefer defining your own `theme` from the brief.
## 14. Public exports

- **Runtime from `@faslide/sdk`**: `defineTheme, tone, pt`; `solid, gradient, stroke, shadow, background`; `run, formulaRun, inlineFormula, strong, em, accent, muted, code, p, paragraph, textBody, text`; `shape, rect, roundRect, ellipse, path, line, connector, presetShape, PRESET_SHAPE_NAMES, PRESET_SHAPE_GROUPS`; `image, table, cell, tableBorder`; `chart, formula`; `stack, row, grid, group`; `motion, animate, defineDeck, section, slide, defineSlide, normalizeNodes`; `metricCard, footer, createStarterDeck, libraryIcon, LIBRARY_ICON_NAMES`. `@faslide/sdk/icons` exports `libraryIcon`, `LIBRARY_ICON_NAMES`, and type `LibraryIconName`. Internal tables (preset paths, icon paths) and the bundled font registry metadata are not author API. No theme preset objects are exported.
- **Types from SDK root**: `BoxInput, BackgroundInput, FillInput, StrokeInput, InlinePart, ParagraphOptions, TextBodyOptions, TextOptions, ShapeOptions, IconOptions, PointInput, LineOptions, ImageOptions, ImageShapeInput, TableOptions, ChartOptions, FormulaOptions, StackOptions, RowOptions, GridOptions, GroupOptions, MotionTarget, MotionOptions, PageSizeInput, DeckOptions, SectionOptions, SlideOptions, DefineThemeOptions, Theme, ThemeColorsInput, ThemeFontsInput, ThemeFontRole, ThemeColorToken, ThemePalette, HexColor, MetricCardProps, FooterProps, PresetShapeName, PresetShapeGroupId, DocNode, FormulaRunDef, ParagraphDef, RunDef, TextBodyDef, MotionDirection, MotionEdge, MotionEffectName, MotionPathDef, MotionSpec, MotionStart, SlideTransitionType, LibraryIconName`. In this reference `ColorValue` is a documentation shorthand for a theme color token or `#RRGGBB`; in TypeScript the color parameters are typed with the string aliases `ColorRole`/`HexColor` from core. `@faslide/sdk/icons` exports only type `LibraryIconName` (`IconOptions` from root). `Theme` is opaque: obtain it from `defineTheme`.
- **Other public types from `@faslide/core`** (not re-exported by SDK root): `Theme, DeckDoc, SectionDoc, SlideDoc, Diagnostic, ChartSpecDef, ChartSeriesDef, ChartYAxisDef, ChartFlowDef, ShapeNodeDef, ImageNodeDef, ImageMaskDef, TableNodeDef, TableColumnDef, TableCellDef, TableBorderDef, TableCellBordersDef, ChartNodeDef, FormulaNodeDef, GeometryDef, PathCommand, PaintDef, StrokeDef, ShadowDef, GradientStopDef, BackgroundLayerDef, ColorRole, HexColor, Rect, Size, Insets, Crop`, and other core types. `validateTheme` and the materialized theme structure live here for internal/structural use; deck authors use `defineTheme`.
## 15. Diagnostics and troubleshooting

`Diagnostic` = `{ code, severity:"error"|"warning"|"info", message, pageId?, nodeId?, elementId?, details? }`. The author compiler currently emits only `error`; `faslide build deck.ts -o deck.pptx` lists errors, blocks writing, and exits 1. SDK `throw Error` calls are not diagnostics.

| Code | Trigger -> fix |
|---|---|
| `DOC_INVALID` / `DOC_DUPLICATE_ID` | Bad schema/title/canvas/slide id; duplicate section, slide, or same-page node id -> fix fields, keep ids unique. |
| `DOC_MISSING_FRAME` | Top-level/group/group-child node lacks a valid frame; layout child container lacks required size; Chart/Formula/Group lacks height -> add `box` or local width/height. |
| `LAYOUT_OVERFLOW` | Stack/Row/Grid content exceeds its container, Row share or Grid column width `< 1`, or fixed text exceeds its Shape height -> add space, shorten content, or `growShape` (height only). Horizontal text/table overflow is not caught here; inspect preview. |
| `TABLE_INVALID_STRUCTURE` | Empty rows/columns, auto column width `< 1`, merge out of bounds/overlap, extra cells in covered positions -> fix widths (`sum <= frame.width`), write only origin cells. |
| `THEME_INVALID` / `THEME_MISSING_ROLE` / `THEME_INVALID_COLOR` | Malformed materialized theme or color data, such as an invalid direct hex color -> fix the palette passed to `defineTheme` or the offending `color`/paint. Valid `defineTheme` input throws immediately with a field path; these codes cover structural validation and invalid colors reaching the compiler. |
| `THEME_UNKNOWN_SHADOW` | Undefined shadow token string -> use `"soft"`, `"lifted"`, or a `ShadowDef`. |
| `THEME_UNKNOWN_TYPE` / `THEME_UNKNOWN_MARK` | `role` is not a built-in text role (e.g. `title`) or mark is undefined -> use one of the built-in roles/marks listed in Section 4. |
| `THEME_UNKNOWN_ROLE` | Unknown color token arriving from node options, helpers, or deferred paint resolution -> use one of the 13 public tokens or a direct `#RRGGBB` hex value. |
| `THEME_UNKNOWN_FONT` / `FONT_MISSING` / `FONT_MISSING_GLYPH` | Invalid font reference, face not loaded, or missing glyph -> use one of the 27 registered library fonts in `defineTheme`, warm the cache, or fix text/glyphs. |
| `ASSET_MISSING` / `ASSET_UNSUPPORTED` | Image/background missing, outside project, invalid bytes, or not a dimensioned PNG/JPEG/GIF -> fix relative project path or convert asset. |
| `FORMULA_INVALID` | Empty/invalid/unsupported LaTeX (block dropped; inline keeps raw fallback but still errors) -> use valid pure LaTeX, check escaping. |
| `GROUP_UNSUPPORTED_CHILD` | `group` contains a layout container -> put only visual nodes in a group. |
| `CAPABILITY_UNSUPPORTED` | Native chart `opacity != 1` -> omit or set 1; only schematics may be group-transparent. |
| `CHART_UNSUPPORTED_TYPE` / `CHART_INVALID_DATA` | `type` not one of 16 (e.g. `line3D/funnel/map/stock3D`) or invalid data/field -> follow Section 10. |
| `MOTION_INVALID` / `MOTION_EFFECT_UNSUPPORTED` | `animations` not an array/entry not object/invalid target; effect missing or not one of 14 -> follow Section 12. |
| `MOTION_TARGET_MISSING` / `MOTION_TARGET_UNSUPPORTED` | Target not a final top-level node of this page (typo, group inner child, automatic child shape, dropped id), or target is a layout container/formula/contains formulas -> use a valid ordinary target. |
| `MOTION_PARAM_INVALID` | Unknown/inapplicable field, out-of-range parameter, invalid path -> follow Sections 11.1-11.2. |
| `TRANSITION_UNSUPPORTED` | `transition` not one of six -> use a supported value or omit. |
| `INVALID_DOCUMENT` | Managed/project document normalization failed (not a `compileDeck` diagnostic) -> keep a valid document structure. |

**Immediate throws at construction (not compile diagnostics)**: `defineTheme` (missing or malformed colors, invalid or empty `chart` palette, invalid `fonts` object, unknown font name, invalid input; the `Error` names the field path); `solid`/`gradient` (invalid color type, non-finite angle, `< 2` stops, position outside `[0,1]`); `line` (non-finite `from`/`to`); `image` (unknown mask preset); `motion`/`animate` (missing valid id or blank effect); `libraryIcon` (unknown name); `normalizeNodes` (duplicate id on a page). Fix the input.

**Writer and environment failures**:

- **`PptxUnsupportedError`** is not a compile diagnostic: CLI prints a readable error and exits 1; Studio reports `ERR_EXPORT_UNSUPPORTED` (422). Causes: table `opacity < 1`, or a group with inherited `opacity < 1` containing a native table/chart/formula. Keep those at 1; use fill opacity or token colors on shapes, images, ordinary groups, and schematics only.
- **Fonts**: for cold-cache missing fonts or download failure run `faslide fonts <name>` online or reuse a warmed `FASLIDE_HOME` offline; `faslide fonts` shows `cached/downloadable/missing`. Missing glyphs (rare characters, emoji, symbols): use registered fonts with suitable coverage or `libraryIcon` for icons. A deck that opens with changed glyphs/wrapping has font fallback, not corruption; embedded fonts may not be adopted by PowerPoint. Leave 10-15% width slack, test on the target machine, disclose the risk.
- **Assets**: asset root is the entry file's directory (or managed document directory), not cwd. `../`, outside absolute paths, and symlinks escaping the project are rejected; missing/out-of-project/invalid bytes -> `ASSET_MISSING`. Renaming extensions never makes SVG/WebP/EMF/BMP/TIFF/HEIC/PDF valid; only PNG/JPEG/GIF by bytes and dimensions, GIFs static. Vectors use native `path`, presets, or icons. Custom fonts accept only project-local static TTF/OTF under the same path rules. Studio uploads apply to managed projects only, max 10 MB: bad format `UNSUPPORTED_IMAGE` (415), oversize `PAYLOAD_TOO_LARGE` (413), code-project writes `READ_ONLY_PROJECT` (403).
- **Studio HTTP errors**: `DOCUMENT_CONFLICT` (409) = stale `baseHash` (multi-tab/external edit); local draft and undo stack are kept. Download `deck.local-draft.json`, merge or discard and reload the latest; avoid editing one document across windows. `DOCUMENT_INVALID` (422) = validation/preflight errors, nothing written; fix draft per `diagnostics`. `DOCUMENT_NOT_FOUND` = file moved/deleted. `ERR_EXPORT_BLOCKED` (409) = recompile still has errors. `CROSS_ORIGIN_FORBIDDEN` (403) = cross-origin write rejected; use the same-origin Studio UI. `STUDIO_START_FAILED` = startup failure; other `BAD_REQUEST/BAD_JSON/NOT_FOUND/INTERNAL_ERROR` are request/internal errors. Font API errors include `ERR_FONT_NOT_FOUND`, `ERR_FONT_SYSTEM_ONLY`, `ERR_FONT_DOWNLOAD_DISABLED`, `ERR_FONT_DOWNLOAD_FAILED`; the `fonts` command prints readable font errors.
- **CLI/shell errors**: wrong entry path, TS syntax/runtime error, unknown icon, duplicate id, empty `motion()` target, font failure, unsupported writer combination, unwritable output, or output locked by PowerPoint all print a readable error and exit 1. Omitting `-o` writes beside the entry; `-o` is relative to cwd. Failure never deletes old output: check the path printed for this run and close programs holding the file before retrying.

**Common wrong -> right**:

| Wrong approach | Correct approach / reason |
|---|---|
| Old dotted role strings, invented token names, `#RGB` shorthand, or eight-digit RGBA hex | Unknown tokens report `THEME_UNKNOWN_ROLE`; malformed hex is rejected as an invalid color. Use a public token (`"primary"`, `"accent"`, `"border"`, ...) or strict six-digit `#RRGGBB`; use separate `opacity` options. |
| Arrow options on `rect`; `presetShape("arrowRight")` as line-end arrow; `adjustments` | Arrows work only on line geometry; use `line({ endArrow })`. `presetShape` is a fixed native path with no adjustments. |
| `image("foo.svg")`; `shape:"circle", radius:50` for rounded corners | Only project-local PNG/JPEG/GIF. `circle` is an ellipse clip ignoring radius; rounded corners use `radius:50` or `shape:"roundRect", radius:50`. |
| `p("a\nb")` expecting paragraphs; multiple `p` numbers expecting auto-numbering; expecting `code()` to be monospaced by default | `p` does not split `\n`; use `text(["a","b"])` or multiple `p`. `number` always inserts `"1. "`; write numbers manually. `code()` uses `fonts.mono`, which defaults to MiSans; choose a `mono` font explicitly if you need a code face. |
| `text("x",{ fontSize, fontFamily })`, `role:"title"`, `roundRect({ text:"x", role:"h3" })` | `TextOptions` has no fontSize/fontFamily (optional `color` token/hex is valid); no `title` role. Use `role:"h1"|"metric"|"display"` with theme fonts and optional `color`/marks. Shape text uses `textOptions:{ role:"h3", inset:24 }` or `text:{...}`. |
| Multiple `presetShape("star")` without ids; `presetShape("roundedRectangle")` | Default ids collide on `shape-star`; give unique ids. Only the 81 names exist; use `roundRect` for rounded rectangles. |
| Treating table `box` height as fixed, `rowHeights` as clipping, `borderWidth` as an option, or `bodyFill` alone as stripe removal | Table height grows with content; `rowHeights` are minimums. Use `border:null`/`border:{...}`. The theme default stripe wins; set `stripeRows:false` or `stripeFill`. |
| Writing placeholder cells in rows covered by a merge | Only write uncovered positions, mark origin with `colSpan/rowSpan`; otherwise `TABLE_INVALID_STRUCTURE`. |
| `table({ opacity:0.8 })`; opacity on native chart or a group containing native table/chart/formula | Table/group writing throws `PptxUnsupportedError`; native chart -> `CAPABILITY_UNSUPPORTED`. Omit or set 1; only schematics and shapes/images/ordinary groups may be transparent. Layer with fill opacity or lighter token surfaces. |
| `stack({ opacity },...)`; animating a container id or group inner child; animating a formula node/formula-bearing Shape/Table/Group | `StackOptions` has no opacity: give children opacity. Containers and group inner children are not animatable nodes: animate expanded visual nodes or the whole group. Formula targets -> compile `MOTION_TARGET_UNSUPPORTED` (`motion` does not precheck); animate ordinary elements. |
| `fadeIn` with `duration:0`; `flyIn` with `direction`; `grow` with `scale:1`; `appear` with `duration`; easing/repeat; path in px/Q/Z/4.5 | `MOTION_PARAM_INVALID`. Follow Section 12 whitelist/ranges; paths use relative fractions `origin + segments`, only L/C, <= 32 segments, coordinate abs <= 4. |
| `footer({...})` used as one node or given `inverse`; `metricCard({ accentEdge })`; `icon("home")` | Spread `...footer(...)`; no inverse option. `metricCard` has no accentEdge/textColor; compose `roundRect`. Use `libraryIcon` with a name from `LIBRARY_ICON_NAMES`, stroke-only with a token or hex `color` and `strokeWidth`. |
| Expecting series `color` to customize schematics; data labels or custom series shapes on a schematic; `transition:"spin"`; animations on section/deck; expecting options and third argument to merge | Ordinary chart series/flows accept tokens or hex; pie/doughnut explicit series color is monochrome. Schematics ignore legend/labels/axes/series colors and are shape groups, not data charts. `transition` is one of six; invalid -> `TRANSITION_UNSUPPORTED`. Animations exist only on slides; third argument fully overrides `options.animations`. |

**PowerPoint will not open or asks to repair: isolation**

1. **Fresh artifact**: rebuild current source with `faslide build deck.ts -o <new-path>.pptx`; confirm exit 0 and printed page count/size (rules out old/half-written file). Open in target desktop PowerPoint (online previewers are not equivalent).
2. **Minimize and isolate**: temporary project with only the theme and one purely static text/shape slide. If it opens, add pages one at a time, then bisect objects. Focus on Shapes/tables with inline formulas, their animations, transparent groups containing native objects, complex/schematic charts, embedded-font dependence, grouped `p:timing`. Keep the smallest reproduction.
3. **Do not bypass protection**: `MOTION_TARGET_UNSUPPORTED` means container/formula protection was hit. Retarget or remove the animation per Section 12; never hand-edit PPTX XML or delete timing. A formula table that must display belongs on a static slide. If corruption persists after removing the protected animation, keep isolating and preserve evidence.
4. **Corruption vs display difference**: "will not open / repair required" is a package/part problem; "opens but glyphs/wrapping changed" is font fallback. If it persists, retain minimal `deck.ts`, terminal diagnostics, CLI/PowerPoint versions, screenshots, and the `.pptx`; report it as an unresolved blocker. Never claim it passed or deliver a broken file.

After fixes, rebuild with `faslide build deck.ts -o <new-path>.pptx`, confirm exit 0, then open in target PowerPoint and recheck affected pages, fonts, formulas, and slideshow animation. Studio preview cannot replace this acceptance.
