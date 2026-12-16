---
name: faslide
description: Author presentations as code with the FaSlide TypeScript SDK: write deck.ts, validate and export native editable PPTX with the faslide CLI, and preview and edit locally in Studio. Use for creating or revising slides, decks, charts, diagrams, and data-driven presentations.
---

# FaSlide Authoring Guide

FaSlide turns a TypeScript deck that uses `@faslide/sdk` into a native, editable `.pptx` through the `faslide` CLI. This page is the entry point: setup, workflow, CLI, asset/font/Studio boundaries, and hard rules. Read the references as needed: [api.md](references/api.md) for signatures, fields, defaults, limits, chart types, preset shapes, icons, and diagnostics; [design.md](references/design.md) for visual design, page archetypes, data visualization, and the visual QA checklist.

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

- Deliver the source project **`deck.ts` + project-local `assets/` + generated `.pptx`**. Use `@faslide/sdk` and the built-in `atelierTheme` or `signalTheme`.
- Use only the bundled `faslide` CLI for production builds. Treat `scene` output as non-deliverable debugging data.
- Studio preview or a saved autosave is not acceptance. Open the actual `.pptx` in the target PowerPoint to verify layout, fonts, images, formulas, and motion; state clearly what was and was not verified.

## 3. Workflow

1. **Audience and purpose**: identify who watches, for how long, and what they should remember or decide.
2. **Page map**: one line per page: assertion title, main evidence, source/measurement basis. Delete pages that do not serve the argument.
3. **Theme**: use `atelierTheme` (`paper`/`midnight`) or `signalTheme` (`daylight`/`navy`); one theme per deck. See [design.md](references/design.md).
4. **Write `deck.ts`**: `export default defineDeck(...)`; establish the skeleton and unique ids first, then implement pages. Coordinates use the 1280x720 canvas in px ([api.md](references/api.md)).
5. **Assets and fonts**: keep images as project-local PNG/JPEG/GIF referenced relative to the entry file. Warm the font cache with `faslide fonts <name>` before offline or cross-machine builds (Section 6).
6. **Build**: run `faslide build deck.ts -o deck.pptx`. Errors are listed and block writing; fix and rerun the same command. See diagnostics in [api.md](references/api.md).
7. **Preview and accept**: `faslide studio <dir>` shows real fonts, layout, and basic motion. Visual editing applies only to a Studio-managed deck created in Studio. Final acceptance is in the target PowerPoint.

## 4. Minimal runnable example

Save as `deck.ts` in the project (for example `decks/kickoff/deck.ts`) and run `build` from Section 6. Theme fonts are cached on demand at first build.

```ts
import { atelierTheme, defineDeck, rect, section, slide, text } from "@faslide/sdk";

export default defineDeck(
  { title: "2026 Kickoff", theme: atelierTheme, language: "en-US" },
  [
    section("opening", {}, [
      slide({ id: "cover" }, [
        text("KICKOFF / 2026", { id: "cover-eyebrow", box: [88, 112, 720, 32], role: "eyebrow" }),
        text("Make the complex\nfeel clear.", { id: "cover-title", box: [88, 176, 900, 200], role: "display" }),
        text("One judgment per page. Evidence serves the judgment.", { id: "cover-lead", box: [88, 408, 900, 56], role: "lead" }),
        rect({ id: "cover-rule", box: [88, 520, 120, 6], fill: "accent.base" }),
      ]),
    ]),
  ],
);
```

## 5. Capability map

| Area | Entry points (all from `@faslide/sdk`) and key limits |
|---|---|
| Document, sections, slides | `defineDeck`, `section`, `slide`/`defineSlide`; `title` and `theme` required; default 1280x720 (`"4:3"` or custom); every id unique; `notes` only when wanted. |
| Text and marks | `text`, `p`, `textBody`, `run`, `strong`/`em`/`accent`/`muted`/`code`, `formulaRun`; color only from `role`/marks (there is no `text.color`); fixed height that cannot fit reports `LAYOUT_OVERFLOW`; `fit:"growShape"` grows only its own height; prefer text embedded in its carrying Shape. |
| Shapes, paths, lines | `rect`, `roundRect`, `ellipse`, `shape`, `path`, `line`, `connector`; native geometry; `line` is straight only and arrows apply to lines only. |
| Preset shapes | `presetShape`, `PRESET_SHAPE_NAMES`, `PRESET_SHAPE_GROUPS`; 81 native paths in six groups; `null` semantics in Section 9. |
| Icons | `libraryIcon`, `LIBRARY_ICON_NAMES` (root or `@faslide/sdk/icons`); only 394 Lucide kebab-case native stroke paths; repeated same-name icons on one page need unique ids. |
| Layout and groups | `stack`/`row`/`grid` are transparent containers that expand to independent objects; `group(id, box, children)` is a native group whose children use local coordinates relative to the group's top-left; groups accept only freely positioned visual nodes. |
| Images and backgrounds | `image(asset, opts)`, `background`, `gradient`; project-local PNG/JPEG/GIF only (Section 7); `fit` defaults to `cover`, `contain` optional; write `alt` for informative images. |
| Tables | `table`, `cell`, `tableBorder`; native and editable; `rowHeights` are minimum heights and content grows rows taller. |
| Formulas | Block `formula(latex, opts)`; inline `formulaRun`/`inlineFormula` or `\(latex\)` inside text; LaTeX to native OMML; `color` uses role names; invalid input reports `FORMULA_INVALID`. |
| Charts | `chart(spec, opts)`; 16 types: 11 `native` charts (incl. `combo`) with editable data, `waterfall` as a `native-approx` stacked-bar approximation, and 4 `schematic` types (`heatmap`, `treemap`, `sunburst`, `sankey`) that are native-shape diagrams, not data charts (Section 9). |
| Motion and transitions | `motion(target, effect, opts?)`/`animate`; `slide({ animations, transition })`; 14 object effects and 6 transitions with strict parameter validation; targets in Section 9. |
| Helpers | `metricCard` single-Shape metric card; `footer` returns a node array; `pt()` converts points to px; `tone` holds role aliases. |

## 6. CLI

```text
faslide build <deck.ts> [-o <out.pptx>]      validate and generate native PPTX
faslide studio [dir] [--port <n>] [--no-open] local preview and editing studio
faslide fonts [name...]                      show font cache; warm fonts when names are given
faslide skill install [--dir <skills-dir>]   install bundled skill into an agent directory (default ~/.agents/skills)
faslide --help                               show the command summary
```

- **`build`** is the production command. The entry is resolved relative to cwd and must default-export `defineDeck(...)`. `-o <path>`, `--output <path>`, and `--output=<path>` choose the output; if omitted, write a sibling `.pptx` with the entry's name (`deck.ts` -> `deck.pptx`). Parent directories are created. Validation runs first: any error blocks writing; on failure no new file is written and an existing output is not deleted. A successful build writes atomically (same-directory temp file, then rename), exits `0`, and prints the generated path, page count, and file size. Validation or runtime failure exits `1` and prints diagnostics or a readable error to the terminal. Diagnostics include code, severity, message, page/node id where applicable; there is no extra flag needed to see them. Fix all reported problems and rerun the same command. Errors block; do not ignore warnings.
- **`studio`** launches a local workbench on `127.0.0.1` only: no args opens the managed/blank workspace; `studio <dir>` previews an external code project read-only. Options: `--port <0-65535>` (`0` lets the OS choose) and `--no-open` (do not launch a browser). It is long-running until `Ctrl+C`; startup failure exits `1`. See Section 8.
- **`fonts`** with no arguments only reads and lists cache state: 27 bundled downloadable fonts (`cached`/`downloadable`/`missing`) and 12 system reference fonts that are not embedded; it does not use the network or write files. With names (key, family, or file; several allowed), it downloads, verifies, and caches them on demand into `$FASLIDE_HOME/assets/fonts`, defaulting to `~/.faslide/assets/fonts` when `FASLIDE_HOME` is unset or empty. Unknown names, system-reference-only names, or download failure exit `1`. For offline builds, warm the three theme fonts on a networked machine:
  ```sh
  faslide fonts SourceHanSerifCN.ttf LXGWXinXiHei.ttf AlimamaShuHeiTi-Bold.ttf
  ```
  Then reuse the same `FASLIDE_HOME` on the offline machine. Cache hits need no network; missing fonts or failed downloads block the build.
- **`skill install`** is one-time environment setup, not part of deck production. `--dir` or `--dir=<path>` names the parent directory of skills and installs to `<dir>/faslide`. It copies the skill bundled in the installed CLI, so it needs no network and matches the CLI version. Re-running replaces the target atomically and restores the previous copy on failure. Success exits `0` and prints the install path; bad arguments or missing bundled files exit `1`.

## 7. Project, assets, fonts, and managed documents

- **Entry and paths**: `deck.ts` must default-export `defineDeck(...)` and import `@faslide/sdk`. Resolve images relative to the entry file's directory, not cwd; keep them in the project beside `assets/` and move both together.
- **Images**: only PNG, JPEG, and GIF, identified by bytes and dimensions rather than extension. SVG, WebP, EMF, and other formats are rejected; draw vectors with native `path`, preset shapes, or icons. The asset must lie inside the project directory; `../`, absolute paths outside, and escaping symlinks are rejected. Missing/unsupported assets report `ASSET_MISSING`/`ASSET_UNSUPPORTED`. GIFs are handled as static images.
- **Fonts**: fonts are not distributed inside packages. Both built-in themes share `SourceHanSerifCN.ttf`, `LXGWXinXiHei.ttf`, and `AlimamaShuHeiTi-Bold.ttf`; there are 27 cacheable fonts and 12 system-only reference fonts. Cache location is `$FASLIDE_HOME/assets/fonts` (non-empty value wins) or `~/.faslide/assets/fonts`. A cold cache downloads on demand during compile or Studio font selection; cache hits stay offline. Missing or failed downloads block the build. Export embeds font subsets, but PowerPoint does not always adopt embedded outlines: leave 10-15% width slack for fallback and verify on the target machine. Custom fonts must be static TTF/OTF files inside the project.
- **Managed documents**: `projects/<name>/deck.doc.json` is created and maintained by Studio's New Deck action (`schema=1`, contains the full Theme). Do not hand-write it. It is not a replacement for `deck.ts` and the two never sync. Keep fonts, caches, and `projects/` out of the delivered deck project.

## 8. Studio boundaries

- **Code projects are read-only**: `faslide studio <dir>` previews and recompiles live; on failure it keeps the last successful frame and shows diagnostics. Studio never writes source or assets; edit `deck.ts` directly. Read-only HTTP responses (`READ_ONLY_PROJECT`) are intentional.
- **Managed documents are editable**: Home > New Deck creates `deck.doc.json` for basic visual editing. Saves run validation first and write atomically; version conflicts keep the local draft and undo history so nothing is lost. Chart dialogs edit only 10 native types (`column`, `bar`, `line`, `area`, `pie`, `doughnut`, `scatter`, `bubble`, `radar`, `candlestick`); `waterfall`, `combo`, `heatmap`, `treemap`, `sunburst`, and `sankey` are authored through the SDK source or the managed document's `spec`. Complex formulas and animations stay in SDK code. There is no timeline editor.
- **Local tool**: listens only on `127.0.0.1` with no authentication; never expose it publicly. Export writes PPTX only, into the project's `out/`. There is no PNG, ZIP, PDF, HTML, or full-slide image export. Studio export blocks errors only; use `faslide build` as the stricter final gate. Studio uploads apply to managed projects only (max 10 MB).

## 9. Hard rules and common mistakes

- **Color roles only, never hex in author code**: `fill:"accent.base"`, `solid("accent.base", 0.12)`, `stroke("border.subtle", 1)`. Passing `#...` reports `THEME_UNKNOWN_ROLE`; `solid`/`gradient` throw at construction. Hex values are legal only inside a Theme definition. Roles are listed in [design.md](references/design.md).
- **Helper shapes**: `stroke()` takes an options object as its third argument (`{ dash:"dash", endArrow:"triangle" }`); `shadow()` takes an object as its second argument, or pass `shadow:"soft"`/`"lifted"` directly; `tableBorder()` takes dash as its third argument string.
- **Text has no color parameter**: color comes from `role` or marks such as `accent("keyword")`. Setting only `background:"surface.inverse"` does not invert text; switch `colorScheme` for the page or section. Use `h1`/`display`/`metric`, not a nonexistent `title` role.
- **`null` semantics**: omitted `fill`/`stroke` on `presetShape` uses defaults (`accent.soft` / thin border); explicit `null` means no fill/stroke. `metricCard` with explicit `fill:null` is transparent; omitted uses `surface.raised`.
- **Groups**: putting `stack`/`row`/`grid` in a group reports `GROUP_UNSUPPORTED_CHILD`. A group with `opacity < 1` that contains a native table, native chart, or formula is rejected at write time (CLI error exit; Studio `ERR_EXPORT_UNSUPPORTED`); keep those nodes and all ancestors at opacity 1. Native charts and native tables allow opacity 1 only; schematic charts and ordinary shapes, images, and groups may be transparent.
- **Animation targets**: `target` must be a non-empty `id` of a visual node on the same slide. `stack`/`row`/`grid` cannot be targets, but their expanded visual children with explicit ids can. A `group` animates only as a whole; inner children cannot animate separately. **Formula restriction**: a `formula` node, a Shape with inline formulas, a Table with any formula cell, and any group with such a descendant are rejected at compile time with `MOTION_TARGET_UNSUPPORTED`. This prevents PowerPoint from refusing the file; animate an ordinary object or remove that animation instead. Static formula export is unaffected.
- **Charts**: use native charts for quantitative data; never draw shapes or paste screenshots to fake charts. Standard native charts and `combo` write ChartML plus an embedded workbook with editable data; `waterfall` is a single-series stacked-bar approximation of signed deltas accumulated from zero (no `total` field); `heatmap`, `treemap`, `sunburst`, and `sankey` are native-shape schematics, not data charts, with no embedded data sheet, legend, color bar, or exact value labels. `combo` supports the primary axis only; unsupported types report `CHART_UNSUPPORTED_TYPE`. See [api.md](references/api.md) for all 16 types.
- **Embedding is not fidelity; preview is not acceptance**: embedded fonts are not guaranteed to be adopted by PowerPoint. Without opening the deck in real PowerPoint, report only CLI/Studio results. There is no PNG/PDF/HTML/ZIP or whole-slide screenshot export; screenshots cannot replace native objects; `scene.json` or `deck.doc.json` is not a `.pptx`; Studio is not a publishing server.
- **Truthful content, restrained design**: never invent data, sources, cases, testimonials, logos, or ratings. Mark missing material as an assumption or TBD and label forecasts/estimates. Avoid card walls, rainbow gradients, glow orbs, emoji, and animation on everything ([design.md](references/design.md)).

## 10. Pre-delivery checklist

- [ ] `faslide build deck.ts -o deck.pptx` exits `0`, prints output path, page count, and size, with no errors.
- [ ] One judgment per page; no overflow, overlap, or truncation; numbers carry units, period, and source; examples, forecasts, and estimates are labeled.
- [ ] Images are project-local in valid formats; informative images have `alt`; fonts are cached and fallback risk is known.
- [ ] Native objects, not a full-page screenshot; each chart fits its data channels; schematics never pose as data charts; formulas were verified in real PowerPoint or marked unverified.
- [ ] With motion: verified in target PowerPoint slideshow, no formula targets, no `MOTION_*` diagnostics.
- [ ] Studio-managed edits reproduce with no unresolved conflicts; for code projects `deck.ts` is the single source of truth; no scratch tests or drafts remain; delivery states what was verified and what was not.

## 11. Reference map

| Document | Use it for |
|---|---|
| [references/api.md](references/api.md) | SDK signatures, fields, defaults, limits, theme roles, text, shapes and 81-preset catalog, 394-icon index, images, tables, layout, groups, formulas, 16 chart types, motion, components, diagnostics, and fixes. |
| [references/design.md](references/design.md) | Optional built-in themes, semantic colors, typography, grid and whitespace, page archetypes, data-visualization choices, image/icon/table/formula/motion restraint, and the visual QA checklist. |
