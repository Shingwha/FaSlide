---
name: faslide
description: Author presentations as code with the FaSlide TypeScript SDK. Write deck.ts or a multi-file project, validate and export native editable PPTX with the faslide CLI, and preview read-only in Studio. Use for creating or revising slides, decks, charts, diagrams, data-driven presentations.
---

# FaSlide Authoring Guide

FaSlide compiles TypeScript authoring declarations into one native editable `.pptx`. `deck.ts` (plus optional page modules) is the only source of truth; the browser preview and PPTX writer consume the same compiled Scene.

See [api.md](references/api.md) for exact public signatures and [design.md](references/design.md) for visual judgment.

## 1. Setup check

1. Run `faslide --help`. If usage prints, the CLI is installed; skip installation.
2. Otherwise install the CLI:
   - Windows: `irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex`
   - Linux/macOS: `curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh`
3. Open a new terminal and verify `faslide --help`.
4. Optional: install this bundled guide with `faslide skill install` (default `~/.agents/skills/faslide`; `--dir` names the parent skills directory). The CLI installer does not install skills or fonts.

## 2. Deliverables and truth

- Deliver code source: one `deck.ts`, or a main module plus pages/components/theme, project-local `assets/` (PNG/JPEG/GIF images, optional TTF/OTF fonts), and the generated `.pptx`. Preview is not the deliverable.
- Authoring lives in TypeScript modules. Studio previews and exports code projects read-only.
- Use `@faslide/sdk` for authoring. `@faslide/components` is an optional higher-level helper package; it never implicitly reads the deck theme.
- Run `faslide build` for the final artifact. Then verify layout/fonts/formulas/motion in actual PowerPoint; state what was or was not verified.

## 3. Workflow

1. Decide audience, purpose, and a one-line page map.
2. Define a theme from the content: palette, fonts, typography/surface/chart styles. Use semantic design choices, not stock templates.
3. Write one file or split naturally:
   ```text
   deck.ts        title, theme, imports pages, section order
   theme.ts       optional shared theme
   pages/*.ts     default export slide({...})
   components/    reusable page fragments
   assets/        project-root relative files
   ```
   Main files use ordinary TypeScript imports. Do not create a JSON manifest. All local asset/font paths are relative to the entry directory (project root), regardless of which page file uses them.
4. Every constructor takes one options object. Import the authoring API from `@faslide/sdk` (see [api.md](references/api.md)).
5. Warm fonts online if needed: `faslide fonts <name...>`. Cold builds may fetch fonts; cached fonts work offline.
6. Build: `faslide build deck.ts -o deck.pptx` (or `faslide build project-dir -o deck.pptx`). Errors block writing and preserve any existing output. Optional `scene`/`check` are internal Node APIs, not public CLI commands.
7. Preview read-only: `faslide studio project-dir`; `--port`, `--no-open`. Code edits hot-recompile imported pages via SSE. Preview does not write source.
8. Export from Studio is PPTX only (`out/`). In target PowerPoint inspect typography, images, tables, native charts, formulas and animation playback.

## 4. Minimal runnable example

```ts
import { defineDeck, defineTheme, rect, section, slide, text } from "@faslide/sdk";

const theme = defineTheme({
  colors: {
    background: "#F7F3EA", surface: "#FFFFFF", text: "#1B2726", muted: "#5C6A65",
    primary: "#1D5C63", onPrimary: "#FFFFFF", accent: "#B4532A", onAccent: "#FFFFFF",
    border: "#D9D3C5", positive: "#176149", warning: "#8A5A00", danger: "#A12832",
    info: "#1D587A",
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans", emphasis: "Source Han Serif CN", mono: "MiSans" },
  textStyles: {
    title: { font: "heading", size: 64, lineHeight: 1.12, color: "text" },
    lead: { font: "body", size: 24, lineHeight: 1.5, color: "muted" },
  },
  surfaceStyles: { rule: { fill: "accent", radius: "sm" } },
});

export default defineDeck({
  title: "Launch Review",
  theme,
  sections: [section({
    id: "opening",
    slides: [slide({
      id: "cover",
      children: [
        text({ id: "title", box: [88, 176, 900, 180], text: "Launch Review", style: theme.textStyles.title }),
        text({ id: "lead", box: [88, 360, 900, 80], text: "What we learned, and what comes next.", style: theme.textStyles.lead }),
        rect({ id: "rule", box: [88, 470, 120, 12], appearance: theme.surfaceStyles.rule }),
      ],
    })],
  })],
});
```

## 5. Capability map

| Area | API and facts |
|---|---|
| Theme | `defineTheme({ colors, fonts?, spacing?, radii?, strokeWidths?, shadows?, chartPalettes?, textStyles?, surfaceStyles?, tableStyles?, chartStyles? })`. Required core colors: `background, surface, text, muted, primary, onPrimary, border`; optional semantic colors and custom color names are allowed as strict `#RRGGBB`. Theme returns reference handles: `theme.colors.primary`, `theme.fonts.heading`, `theme.textStyles.title`, `theme.surfaceStyles.card`, `theme.spacing.md`, `theme.radii.card`, `theme.shadows.soft`, `theme.chartStyles.editorial`. |
| Explicit theming | **Defining a theme value does not apply it.** Pass a handle where needed. Unstyled text/tables/charts use a neutral baseline, not the author theme. |
| Fonts | 27 registered on-demand fonts may be referenced by family/key/file/alias. Theme `fonts` names are arbitrary; values may be registered references or project-local `{ file: "assets/fonts/X.ttf" }` (TTF/OTF). No font binaries ship. Defaults: `heading/body/emphasis/mono` → MiSans. `defineDeck({ fontEmbedding: "none" | "subset" | "full" })` controls PPTX font payloads: default `"subset"` embeds MTX-compressed used-glyph subsets (TTF `Flags=0x5`) of only the faces actually used by the Scene; `"none"` must be explicit to disable embedding, and `"full"` embeds complete used faces. Controlled from deck.ts rather than CLI flags. |
| Local styles | `defineTextStyle`, `defineSurfaceStyle`, `defineTableStyle`, `defineChartStyle` create reusable local values usable directly or inside theme definitions. Direct `#RRGGBB`, numbers and `null` are explicit local exceptions. |
| Text | `text({ text, box, style?, ...overrides })`; content can be string, `paragraph({ parts: [...], style?, color?, align?, list?, spaceBefore?, spaceAfter? })`, or arrays. Inline parts: string, `span(text,{font?,color?,italic?,underline?})`, `inlineMath(latex)`. Structured formulas only; no `\(...\)`/`$...$` parsing in strings. |
| Shapes & icons | `shape`, `rect`, `roundRect`, `ellipse`, `path`, `presetShape({name,...})`, `line({from,to,...})`. Shared `fill/stroke/shadow/opacity/appearance/text`. `appearance` accepts a surface style. Use `roundRect` for radius. Icons: `import { libraryIcon, LIBRARY_ICON_NAMES } from "@faslide/sdk/icons"`; call `libraryIcon({ name, color?, box?, strokeWidth? })`. |
| Media/table | `image({src, box,...})`; `table({columns, rows, style?, ...})`, `cell({text,...})`. Only PNG/JPEG/GIF images relative to project root. Tables are native; cells support paragraphs and `inlineMath`. Table styles (theme or local) apply fills, borders, padding, stripes and header/body text roles; cell overrides win. Unstyled headers use light neutral text. Surface style `stroke:{color,width,dash}` and `fill:{color,opacity}` descriptors are accepted. |
| Formulas | Block `formula({latex, box, color?, fontSize?, align?})`; inline `inlineMath(latex)`. Invalid LaTeX is a content error and blocks export. |
| Data charts | `chart()` supports all data charts; `diagram()` and schematic shape fallback are removed. Classic ChartML + workbook: `column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, waterfall, combo` (waterfall remains a stacked-bar approximation). Native Microsoft ChartEx (Office 2016+ PowerPoint, editable data, `chartExN.xml` + style/colors + workbook): `treemap, sunburst` with hierarchical `nodes`, optional `levels`, `name`, `labelContent: "category"|"value"`, title/legend/labels/style. Uncolored pie/doughnut slices cycle the style palette; explicit `series[0].color` makes them monochrome. `yAxis.numberFormat` formats decimal values (0.38 with `percent` → 38%); on pie/doughnut it controls data labels. `combo` secondary-axis requests fall back to primary. |
| Layout/groups | `stack/row/grid({box, gap?, padding?, children, ...})` layout at compile time and flatten from Scene. `group({children, box?, opacity?, motion?})`: native editable group; children use canvas coordinates; nested layouts are allowed; bounds derive automatically when `box` omitted. |
| Motion | Inline on nodes: `motion: { effect, start?, duration?, delay?, ...effectFields }` or array. 14 effects: `appear, fadeIn, flyIn, wipe, zoom, pulse, grow, spin, fadeOut, disappear, flyOut, wipeOut, zoomOut, motionPath`. Slide transition accepts `fade/push/wipe/cover/dissolve/zoom`. Playback order follows node traversal. No target ids or `slide.animations` argument. |
| Optional components | From `@faslide/components`: `metricCard({label, value, detail?, appearance?, labelStyle?, valueStyle?, detailStyle?, fill?, ...})` and `footer({text,page?,total?,style?,color?,ruleColor?,box?})` (returns node array). They use neutral baseline unless styles/handles are passed explicitly. |

## 6. CLI

```text
faslide --help
faslide build <entry-or-dir> [-o <out.pptx>]
faslide studio [dir] [--port n] [--no-open]
faslide fonts [name...]
faslide skill install [--dir <skills-parent>]
```

- `build` accepts a code entry or directory containing `deck.ts`. Output defaults to `deck.pptx` in the entry directory. Diagnostics are English; errors block atomic writes.
- `studio` provides read-only preview: it watches and recompiles imported page modules over SSE and exports PPTX into `out/`. Without a directory it opens cwd if it contains a code entry, otherwise an empty project list. CLI output and errors are English.
- `fonts` with no names is read-only cache status; with names it prewarms the local cache (`$FASLIDE_HOME/assets/fonts`, default `~/.faslide/assets/fonts`). Unknown/system-only/missing download names exit 1.

## 7. Hard rules and common mistakes

- **Theme is opt-in:** passing `theme` to `defineDeck` makes its handles resolvable but does not automatically restyle unstyled nodes. Reference `theme.textStyles.x`, `appearance: theme.surfaceStyles.x`, `style: theme.chartStyles.x`, `radius: theme.radii.x`, etc. Do not pass a bare `"primary"` string where a color is expected; use `theme.colors.primary` or a strict six-digit `#RRGGBB`.
- **One precedence chain:** inline span > paragraph explicit > node/component explicit > referenced style > neutral baseline. `undefined` inherits; `null` clears paint/stroke/shadow where allowed. Do not rely on background color to invert text; set light text explicitly on dark panels.
- **Text fit:** dimensions are px (default canvas 1280×720). Fixed text height reports `LAYOUT_OVERFLOW`; shorten copy, enlarge/reflow box, or local style/paragraph sizing. Floating layout containers can overflow with diagnostics. Keep readable type; do not shrink below practical projection sizes.
- **Group/layout:** groups resolve with canvas coordinates and auto bounds; layout containers produce visual children in the same page. No manual local-coordinate offsets are required. Ordinary group motion animates the whole group.
- **Content errors vs ignored modifiers:** missing/unsupported assets, malformed colors/numbers/refs, invalid LaTeX, malformed chart data, bad merges, missing frames and overflow are errors. Optional refinements that cannot be represented natively are ignored silently before Scene: native chart/table whole opacity, group opacity containing native table/chart/formula, motion targeting formulas or inner group children, path `evenodd`, span size/tracking, combo secondary axis. Never expect these to render faithfully or fail the build.
- **Charts:** use `chart()` for every data chart. Classic types export classic ChartML + workbook; treemap/sunburst export native ChartEx (`cx:` namespace, Office 2016+ PowerPoint) with a hierarchy model and editable workbook. Studio SVG is read-only preview, not the export format. Do not fake charts with screenshots or invent data/sources. `waterfall` remains a stacked-bar approximation with no connectors or true total/subtotal semantics; signed values are deltas from zero. Read actual values/units/labels from the user; mark estimates/forecasts as such.
- **Design:** use tokens/theme for repeated semantics and local exceptions intentionally. One judgment per page; evidence carries it. Avoid decorative gradients, glow, wall-to-wall cards, icon noise, tiny footnotes or gratuitous animation. Preserve real contrast and readability.
- **Verification honesty:** PowerPoint rendering, embedded-font adoption, native ChartEx layout/data-sheet editing, formulas and animation playback should be verified on the target desktop PowerPoint. Prefer real glyph shapes/visual inspection over ZIP presence, `Font.Embedded`, or PNG hashes alone. Do not claim desktop PowerPoint verification unless performed.

## 8. Troubleshooting

- `DOC_INVALID` / `DOC_DUPLICATE_ID`: malformed declaration, missing title, duplicate explicit section/slide or per-page node id.
- `DOC_MISSING_FRAME` / `LAYOUT_OVERFLOW`: missing/invalid box or content exceeding a fixed container/text box. Add explicit boxes and room; `fit:"growShape"` grows the shape height but does not reflow siblings.
- `THEME_UNKNOWN_ROLE` / `THEME_REFERENCE_FOREIGN` / `THEME_INVALID_COLOR` / `THEME_UNKNOWN_FONT` / `THEME_UNKNOWN_SHADOW`: wrong token/style/font handle, foreign theme, malformed color or missing font.
- `ASSET_MISSING` / `ASSET_UNSUPPORTED`: missing/invalid project-local image or font; paths must stay inside project root and formats restricted to PNG/JPEG/GIF (images) or TTF/OTF (fonts).
- `TABLE_INVALID_STRUCTURE`: empty rows/columns, merge bounds overlap, or auto width too small. Only merged-origin cells count.
- `FORMULA_INVALID`: empty/invalid/unsupported LaTeX or failed conversion; fix content.
- `CHART_INVALID_DATA` / `CHART_UNSUPPORTED_TYPE`: wrong data shape/length/values for chosen chart type; use a supported type or valid data.
- `MOTION_*` (when content invalid): invalid effect parameters; unsupported targets are ignored rather than reported. Check playback in PowerPoint.

## 9. Reference map

- [api.md](references/api.md): exact public signatures, option fields and semantics.
- [design.md](references/design.md): visual design principles for FaSlide decks.
