---
name: faslide
description: Author presentations as code with the FaSlide TypeScript SDK: write deck.ts, validate and export native editable PPTX with the faslide CLI, and preview and edit locally in Studio. Use for creating or revising slides, decks, charts, diagrams, and data-driven presentations.
---

# FaSlide Authoring Guide

FaSlide compiles a `@faslide/sdk` deck into native editable `.pptx` via the `faslide` CLI: setup, workflow, CLI, boundaries, hard rules. [api.md](references/api.md): signatures, defaults, theme/font catalogs, charts, 81 preset shapes, 394 icons, diagnostics. [design.md](references/design.md): palette, typography, layout, data visualization, visual QA.

## 1. Setup and installation check

1. **Check first**: run `faslide --help`. If it prints usage, the CLI is already installed; skip installation.
2. **Install the CLI only if the command is unavailable or not found**:
   - Windows PowerShell:
     ```powershell
     irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
     ```
   - Linux/macOS:
     ```sh
     curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
     ```
3. **Reload and verify**: open a new terminal (or reload `PATH` in the current one), then run `faslide --help` again and confirm it prints usage.
4. **Install this skill if it is not yet installed (optional)**: run `faslide skill install`. It copies the skill bundled with the current CLI to `~/.agents/skills/faslide` by default; pass `--dir <skills-parent>` for another parent directory. Re-running upgrades that copy. The CLI installer installs only the CLI; it does not install the skill, fonts, or projects.

## 2. Deliverables

- Deliver **`deck.ts` + project-local `assets/` + generated `.pptx`**. Decks import `@faslide/sdk`, define `theme` via `defineTheme(...)` at the top of `deck.ts`, and pass it to `defineDeck({ title, theme }, [...])`.
- Use only the bundled `faslide` CLI for production builds; `scene` is non-deliverable debug data.
- Studio preview or autosave is not acceptance: open the actual `.pptx` in target PowerPoint to check layout, fonts, images, formulas, and motion; state what was verified.

## 3. Workflow

1. **Audience and purpose**: who watches, for how long, what they should remember or decide.
2. **Page map**: one line per page: assertion title, main evidence, source or measurement basis. Drop pages that do not serve the argument.
3. **Theme from content**: choose palette and per-role fonts fitting the brief, audience, and brand; declare once at the top with `defineTheme({ colors, fonts })`. No built-in presets exist ([design.md](references/design.md)).
4. **Write `deck.ts`**: `export default defineDeck({ title, theme }, [...])`; skeleton and unique ids first. Canvas: 1280x720 px.
5. **Assets and fonts**: project-local PNG/JPEG/GIF images relative to the entry. Warm every selected font with `faslide fonts <name>` before offline builds (Section 6).
6. **Build**: `faslide build deck.ts -o deck.pptx`; errors block writing, so fix and rerun (diagnostics: [api.md](references/api.md)).
7. **Preview and accept**: `faslide studio <dir>` previews real fonts, layout, basic motion; visual editing is only for Studio-managed decks. Accept in target PowerPoint.

## 4. Minimal runnable example

Save as `deck.ts` (e.g. `decks/kickoff/deck.ts`) and run `build`. An editorial kickoff palette: warm ground, deep harbor teal, rust accent; Source Han Serif CN headings over MiSans. Fonts cache on demand at first build.

```ts
import { defineDeck, defineTheme, rect, section, slide, text } from "@faslide/sdk";

const theme = defineTheme({
  colors: {
    background: "#F4F0E7", surface: "#FFFCF5", text: "#17272B", muted: "#52656A",
    primary: "#0D5C63", onPrimary: "#FFFFFF", accent: "#B54A2A", onAccent: "#FFFFFF",
    border: "#D5CDBD", positive: "#1F6B4F", warning: "#8A5A00", danger: "#A33228", info: "#1C5A8A",
    chart: ["#0D5C63", "#B54A2A", "#5B6D9E", "#5B7F3B", "#8A5D8C", "#3F7E8C"],
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans", emphasis: "MiSans", mono: "MiSans" },
});

export default defineDeck(
  { title: "2026 Kickoff", theme, language: "en-US" },
  [section("opening", {}, [slide({ id: "cover" }, [
    text("KICKOFF / 2026", { id: "cover-eyebrow", box: [88, 112, 720, 32], role: "eyebrow", color: "accent" }),
    text("Make the complex\nfeel clear.", { id: "cover-title", box: [88, 176, 900, 200], role: "display" }),
    text("One judgment per page. Evidence serves the judgment.", { id: "cover-lead", box: [88, 408, 900, 56], role: "lead" }),
    rect({ id: "cover-rule", box: [88, 520, 120, 6], fill: "#B54A2A" }),
  ])])],
);
```

`color: "accent"` is a token; the one-off rule uses direct `#RRGGBB`. Tokens for repeated colors, hex only for exceptions.

## 5. Capability map

| Area | Entry points and key limits |
|---|---|
| Theme | `defineTheme({ name?, colors, fonts? })`: strict `#RRGGBB` colors. Required `background, surface, text, muted, primary, onPrimary, border`; optional `accent` (default `primary`), `onAccent` (derived), `positive, warning, danger, info, chart`. Fonts `heading, body, emphasis, mono` default to MiSans. |
| Document | `defineDeck`, `section`, `slide`/`defineSlide`; `title` and `theme` required; default 1280x720 (`"4:3"` or custom); unique ids. |
| Text | `text`, `p`, `textBody`, `run`, `strong`/`em`/`accent`/`muted`/`code`, `formulaRun`; optional `color` token/hex on text, paragraphs, runs. `LAYOUT_OVERFLOW` on fixed overflow; `fit:"growShape"` grows height only. |
| Shapes | `rect`, `roundRect`, `ellipse`, `shape`, `path`, `line`, `connector`: native geometry, straight lines only. `presetShape`, `PRESET_SHAPE_NAMES`, `PRESET_SHAPE_GROUPS`: 81 paths, six groups. |
| Icons | `libraryIcon`, `LIBRARY_ICON_NAMES` (root or `@faslide/sdk/icons`): 394 Lucide stroke icons; token/hex; same-name repeats on a page need unique ids. |
| Layout | `stack`/`row`/`grid`: transparent containers expanded to independent objects. `group(id, box, children)`: native group, local coordinates, freely positioned visual children only. |
| Images, tables | `image`, `background`, `gradient`: project-local PNG/JPEG/GIF; `fit` defaults `cover`; add `alt`. `table`, `cell`, `tableBorder`: native editable grids; tokens/hex for fills, borders, text; `rowHeights` minimum. |
| Formulas | `formula(latex, opts)`; inline `formulaRun`/`inlineFormula`/`\(latex\)`; native OMML; token/hex color; invalid input reports `FORMULA_INVALID`. |
| Charts | `chart(spec, opts)`: 16 types: 11 native incl. `combo` (editable data); `waterfall` approximation; 4 schematic (`heatmap`, `treemap`, `sunburst`, `sankey`) native-shape diagrams, not data charts. Series/flow colors: token, hex, or theme `chart` palette. |
| Motion | `motion(target, effect, opts?)`/`animate`; slide `animations`/`transition`; 14 effects, 6 transitions. |
| Helpers | `metricCard`, `footer` (returns node array), `tone` (readable token aliases for public tokens), `pt()`, `createStarterDeck(title?)` neutral starter. |

## 6. CLI

```text
faslide --help                               show the command summary
faslide build <deck.ts> [-o <out.pptx>]      validate and generate a PPTX (defaults to the entry directory)
faslide studio [dir] [--port <n>] [--no-open] local preview and editing studio
faslide fonts [name...]                      inspect font cache status, or prewarm fonts by key / family / file
faslide skill install [--dir <skills-dir>]   install the bundled SKILL into an agent directory (default ~/.agents/skills)
```

- **`build`**: production. Entry resolves relative to cwd and must default-export `defineDeck(...)`. `-o/--output/--output=` set output; omitted writes sibling `.pptx` (`deck.ts` -> `deck.pptx`); parents are created. Validation first: errors block writing; failure writes nothing and keeps old output. Success is atomic, exits `0`, prints e.g. `✓ Generated /path/to/deck.pptx · 2 pages · 48.2 KB`. Failure exits `1` with diagnostics (code, severity, message, page/node id) or a readable error. Fix all problems and rerun; do not ignore warnings.
- **`studio`**: `127.0.0.1` only. No args: managed/blank workspace; `studio <dir>`: read-only code preview. `--port <0-65535>` (`0` = OS choice), `--no-open`. Runs until `Ctrl+C`; startup failure exits `1`.
- **`fonts`**: no names only lists only cache state: 27 on-demand (`cached`/`downloadable`/`missing`) plus 12 non-embedded system references. With names (key, family, or file) it caches them in `$FASLIDE_HOME/assets/fonts` (default `~/.faslide/assets/fonts`). Unknown, system-only, or failed downloads exit `1`. Warm all theme fonts online, then reuse `FASLIDE_HOME` offline:
  ```sh
  faslide fonts "Source Han Serif CN" MiSans   # or SourceHanSerifCN.ttf MiSans-Regular.ttf
  ```
  Hits stay offline; missing fonts or failed downloads block the build.
- **`skill install`**: one-time setup. `--dir`/`--dir=<path>` is the skills parent; installs to `<dir>/faslide`. Copies the bundled, version-matched skill offline; replaces atomically, restores the prior copy on failure; exits `0` printing the path; bad arguments or missing files exit `1`.

## 7. Project, assets, fonts, and managed documents

- **Entry**: `deck.ts` default-exports `defineDeck(...)` and imports `@faslide/sdk`. Resolve images relative to the entry directory, not cwd; keep them beside `assets/` and move both together.
- **Images**: only PNG, JPEG, GIF by bytes and dimensions, not extension; SVG, WebP, EMF, and others are rejected (draw vectors with native `path`, presets, or icons). Assets must stay inside the project (no `../`, outside absolute paths, or escaping symlinks); missing/unsupported report `ASSET_MISSING`/`ASSET_UNSUPPORTED`. GIFs are static.
- **Fonts**: not distributed in packages. The 27 registered library fonts are selectable by key, family, file name or path, registered alias, or explicit `builtin:<file>` reference; system references are rejected and not embedded. Omitted roles default to MiSans, yet set each deliberately. Alimama ShuHeiTi is optional display/emphasis only when explicitly named; `strong()` uses `emphasis` (MiSans unless changed). Cache: `$FASLIDE_HOME/assets/fonts` (non-empty wins) or `~/.faslide/assets/fonts`. Cold cache downloads on demand at compile or Studio font selection; hits stay offline. Export embeds subsets, but PowerPoint may not adopt them: leave 10-15% width slack; missing fonts or failed downloads block the build.
- **Managed documents**: `projects/<name>/deck.doc.json` belongs to Studio's New Deck action (`schema=1`, materialized theme). Never hand-write it; it neither replaces nor syncs with `deck.ts`. Keep fonts, caches, `projects/` out of delivered projects.

## 8. Studio boundaries

- **Code projects are read-only**: `faslide studio <dir>` previews and recompiles live; failure keeps the last good frame and shows diagnostics. Studio never writes source or assets; edit `deck.ts`. `READ_ONLY_PROJECT` HTTP responses are intentional.
- **Managed documents are editable**: Home > New Deck creates `deck.doc.json`. Its design panel shows the deck-owned palette and per-typography font controls under the label "Deck theme". Saves validate first and write atomically; conflicts keep the local draft and undo history. Chart dialogs edit 10 native types only (`column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick`); other charts come from SDK source or the managed `spec`. Complex formulas and animations stay in code; no timeline editor.
- **Local tool**: `127.0.0.1` only, no authentication; never expose publicly. Export writes PPTX only into the project's `out/`; no PNG, ZIP, PDF, HTML, or full-slide image export. Studio export blocks errors only; `faslide build` is the stricter final gate. Uploads are managed-only, max 10 MB.

## 9. Hard rules and common mistakes

- **Theme**: one `defineTheme({ name?, colors, fonts? })` at module top, passed as `theme` to `defineDeck`. No built-in presets or section/slide theme switching. Theme colors are strict `#RRGGBB`. Nodes, props, and chart specs accept theme tokens (`background, surface, text, muted, primary, onPrimary, accent, onAccent, border, positive, warning, danger, info`) or direct `#RRGGBB`: tokens for repeated use, hex for one-off exceptions. `fill`, `solid`, gradient stops, `stroke`, `shadow`, `background`, table/cell paints, chart series/flows, formula colors, text `color`, icons accept both. `defineTheme` throws with a field path on bad/missing colors or unknown fonts; unknown tokens report `THEME_UNKNOWN_ROLE`.
- **Fonts**: set `heading`, `body`, `emphasis`, `mono` from the 27 registered fonts; omitted roles default to MiSans. `heading`: display/h1/h2/h3; `body`: lead/body/small/caption/tableBody; `emphasis`: eyebrow/metric/tableHeader and `strong()`; `mono`: `code()`. Alimama ShuHeiTi is explicit display/emphasis only ([api.md](references/api.md)).
- **Text color**: `color` on text options, `p(...,{color})`, `run(text, marks?, color?)`, or run definitions takes token/hex; precedence run > paragraph > body > role/mark. Otherwise role/marks decide. Changing only `background`/`fill` never inverts text: set light `color` on dark surfaces. No `title` role; use `h1`/`display`/`metric`.
- **`null`**: `null` removes paint explicitly; `presetShape` defaults apply only when omitted. `metricCard` with `fill:null` is transparent, omitted uses `surface`; no text-color option, so compose `roundRect` for custom colors.
- **Groups**: `stack`/`row`/`grid` inside a group -> `GROUP_UNSUPPORTED_CHILD`. A group with `opacity < 1` holding a native table, chart, or formula is rejected at PPTX write (CLI error; Studio `ERR_EXPORT_UNSUPPORTED`): keep them and ancestors at opacity 1. Native charts/tables allow only 1; schematics, shapes, images, ordinary groups may be transparent.
- **Animation**: target must be a non-empty `id` of a visual node on the same slide; layout containers are not targets, their expanded children with ids are. Groups animate only as a whole. Formula restriction: any `formula` node, Shape with inline formulas, Table with a formula cell, or group containing one fails compile with `MOTION_TARGET_UNSUPPORTED`; animate an ordinary object. Static formulas are unaffected.
- **Charts**: native charts for quantitative data; never fake charts with shapes or screenshots. Native charts and `combo` write ChartML plus an editable workbook. `waterfall` approximates signed deltas from zero as a single stacked bar (no `total`). `heatmap`, `treemap`, `sunburst`, `sankey` are native-shape schematics, not data charts: no data sheet, legend, color bar, or exact value labels. `combo` supports only the primary axis; unsupported types report `CHART_UNSUPPORTED_TYPE`; colors default to the theme `chart` palette.
- **Fidelity**: embedded fonts may not be adopted by PowerPoint; without real PowerPoint report only CLI/Studio results. No PNG/PDF/HTML/ZIP or full-slide image export: screenshots cannot replace native objects, and `scene.json` or `deck.doc.json` is not a `.pptx`.
- **Truthful, restrained design**: never invent data, sources, cases, testimonials, logos, or ratings; mark missing material TBD and label forecasts/estimates. Let palette and type serve the content, not a stock look; avoid decoration walls, rainbow gradients, glow orbs, emoji, and animation on everything ([design.md](references/design.md)).

## 10. Pre-delivery checklist

- [ ] `faslide build deck.ts -o deck.pptx` exits `0`, prints output path, page count, size; no errors.
- [ ] One judgment per page; no overflow, overlap, truncation; numbers carry units, period, source; forecasts/estimates labeled.
- [ ] `defineTheme({ colors, fonts })` at top, passed to `defineDeck`; palette and per-role fonts fit content; contrast checked on real pages.
- [ ] Images project-local and valid; informative images have `alt`; selected fonts cached; fallback risk known.
- [ ] Native objects, not screenshots; charts fit data; colors from theme tokens/palette or deliberate overrides; schematics never pose as data charts; formulas verified in PowerPoint or marked unverified.
- [ ] Motion verified in target slideshow; no formula targets; no `MOTION_*` diagnostics.
- [ ] Managed edits reproduce without conflicts; `deck.ts` is single source of truth; no drafts; delivery states what was and was not verified.

## 11. Reference map

- [api.md](references/api.md): SDK signatures, defaults, limits, `defineTheme` and the 27-font catalog, colors and hex overrides, text, 81 preset shapes, 394 icons, images, tables, layout, groups, formulas, 16 chart types, motion, helpers, diagnostics, fixes.
- [design.md](references/design.md): choosing palette and type pairing, color and typography principles, layout, page archetypes, data visualization, restraint with media and motion, visual QA.
