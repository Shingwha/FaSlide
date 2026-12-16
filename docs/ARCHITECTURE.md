# FaSlide Architecture

> Current architecture as implemented in this repository. For authoring APIs and workflows, see [SKILL.md](../skill/faslide/SKILL.md).

## 1. Data flow

```text
deck.ts (TypeScript SDK)  or  projects/<name>/deck.doc.json (managed project)
  + project-local assets
  -> @faslide/compiler
       project loading and validation, asset boundary -> DeckDoc (schema 1)
       layout + fonts + charts + formulas -> Scene (single source of truth)
  -> @faslide/pptx
       native, editable PPTX (the only delivery format)
  -> @faslide/scene-web
       DOM/SVG/MathML browser projection -> Studio editing overlay
```

Invariants:

- Layout is computed once at compile time; the browser never reflows, and the PPTX writer only consumes the Scene.
- Unsupported capabilities produce explicit diagnostics; identical inputs produce deterministic output.
- First-party runtime code is an independent implementation. Only the formula code and font catalog credited in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) derive from earlier work.

## 2. First-party packages

| Package | Responsibility |
|---|---|
| `@faslide/core` | Types, units, diagnostics, deck theme schema and color/font token validation; `./zip` is the in-house ZIP reader/writer built on Node zlib. |
| `@faslide/fonts` | TTF/OTF parsing, HarfBuzz shaping, TTF subsetting, EOT embedding, font registry, cache, and mirror downloads. No font binaries are bundled. |
| `@faslide/compiler` | Project loading, Scene compilation, layout, charts, block/inline formulas, motion validation and resolution. |
| `@faslide/pptx` | Native OOXML writer: shapes, lines, groups, tables, images, charts, OMML, transitions, `p:timing`, fonts, notes. |
| `@faslide/sdk` | `defineTheme`, `defineDeck`, nodes, layout containers, components, style helpers, motion, preset shapes, Lucide icons. |
| `@faslide/scene-web` | Browser DOM/SVG/MathML projection of the Scene; Studio adds fonts and basic animation preview. |
| `@faslide/studio-server` | Local HTTP/SSE server, font library API, managed-document transactions, PPTX export, CLI (`src/cli.ts`, `src/bin.ts`). |

`apps/studio` is a React + esbuild frontend. Third-party runtime code is limited to `fontkit`, `harfbuzzjs`, `tsx`, and React/React DOM in Studio; see [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

## 3. SDK authoring model

- `defineTheme({ colors, fonts })` defines a deck-local theme; `defineDeck({ title, theme, language, ... }, sections)` returns a DeckDoc that carries it; `section` and `slide`/`defineSlide` organize sections and pages.
- Nodes: `text`; shapes `shape`, `rect`, `roundRect`, `ellipse`, `path`, `presetShape`; `line`/`connector`; `libraryIcon`; `image`; `table`; `chart`; `formula`. Layout containers `stack`/`row`/`grid` flatten into positioned nodes.
- `group(id, box, children)` creates a native group. Child coordinates are relative to the group's top-left corner. Groups may contain freely positioned shapes, images, tables, charts, formulas, and nested groups, but not layout containers. A group with opacity below 1 cannot contain tables, charts, or formulas.
- Color inputs are either a theme token (a bare palette key such as `primary`, `onPrimary`, `accent`, `onAccent`, `muted`, `border`, or `info`) or a direct `#RRGGBB` override. `solid`, `gradient`, `stroke`, `shadow`, and `background` build style values; tokens, hex values, and numeric values are validated while the value or document is built.
- Text uses `text`, `textBody`, `p`, and `run`, with marks `strong`, `em`, `accent`, `muted`, and `code`. Inline math uses `formulaRun`/`inlineFormula` or `\(...\)`; block math uses `formula(latex, { box, fontSize, color, align })`.
- Icons: `libraryIcon(name, { box, color, strokeWidth, ... })` from `@faslide/sdk/icons` emits native outline paths from the Lucide library.
- Charts: `chart(spec, { id, box })`; `ChartSpecDef` fields and constraints are documented in the [SKILL guide](../skill/faslide/SKILL.md).
- Explicit `null`: on `presetShape`, `fill: null` or `stroke: null` preserves no fill or no stroke; omitted or `undefined` uses the default. `metricCard` treats `fill: null` as transparent.

## 4. Elements and layout

- Canvas is fixed at 1280x720 px by default, with 4:3 and custom sizes configurable. HarfBuzz/fontkit shaping feeds line boxes, which determine wrapping, line height, container heights, and table row heights. Inline formulas contribute structural metrics to line height.
- Themes are local design tokens, not built-in themes or a preset catalog. Each deck defines its own with `defineTheme({ colors, fonts })`.
  - `colors` declares the semantic palette: `background`, `surface`, `text`, `muted`, `primary`, `onPrimary`, `accent`, `onAccent`, `border`, `positive`, `warning`, `danger`, `info`, and `chart`, each a six-digit `#RRGGBB` value. Nodes reference a token by its bare key (`fill: "primary"`, `color: "muted"`, `stroke("border", 1)`) or override it with a direct `#RRGGBB` value, including gradient stops. The compiler resolves tokens against the deck palette into concrete colors in the Scene; direct values pass through unchanged. An unknown token or malformed color is an error.
  - `fonts` selects registered font families per role: `heading`, `body`, `emphasis`, and `mono`. Every role defaults to MiSans, and authors normally choose heading, body, and emphasis faces explicitly. All 27 registered fonts can be selected. Alimama faces are explicit, optional display choices only: they are never a default or an automatic substitution. Text roles and marks map onto these font roles, and charts use the theme's fonts and colors.
- Shapes: `rect`, `roundRect`, `ellipse`, `path`, and `line`; preset shapes are native `a:custGeom` paths grouped as basic, flow, arrows, callouts, stars, and decorative. Lines support triangle, stealth, diamond, and oval arrowheads.
- Images: PNG, JPEG, or GIF resolved relative to the entry file and confined to the project directory. Supports `fit` (`cover`/`contain`), crop, alt text, opacity, rounded or shape masks, border, and shadow; written as native `p:pic`.
- Tables: native `a:tbl` with column widths, minimum row heights, merges, fills, and alignment; per-cell borders and padding; table-level border, padding, header/body/stripe fills, and striped rows. Tables containing formulas are wrapped in `mc:AlternateContent`.
- Fonts: the theme's font roles resolve to registered families. Registry entries are read from a local cache (`$FASLIDE_HOME/assets/fonts`, default `~/.faslide/assets/fonts`) or downloaded on demand and validated. TTF faces are subset; OTF faces are embedded in full as EOT. PowerPoint decides whether to apply an embedded face, so verify delivery in the target PowerPoint. No font binaries are distributed with the repository, CLI, or runtime archive.

## 5. Formulas

- LaTeX is converted to MathML with the vendored KaTeX build, then to native OMML for PPTX by the MathML-to-OMML parser. Both block and inline formulas work in text, shapes, and table cells; browser preview renders MathML.
- Invalid LaTeX is reported as `FORMULA_INVALID` at compile time.
- Formula-bearing shapes, text runs, and tables are wrapped in `mc:AlternateContent` for PowerPoint compatibility; see the motion constraint in section 7.

## 6. Charts

| Representation | Types | Output |
|---|---|---|
| Native classic | column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick (OHLC/HLC) | Native ChartML, embedded xlsx workbook, SVG preview |
| Native combination | combo (column/line/area sharing the primary axes) | Multiple chart groups with shared axes and a workbook |
| Native approximation | waterfall (single series, signed increments, cumulative and negative colors) | Stacked bar with transparent placeholders plus a workbook |
| Schematic | heatmap, treemap, sunburst, sankey | Native editable Scene shapes/groups; not data charts and have no legend or color scale |

Chart colors and typography are derived from the deck theme: series, waterfall, and schematic palettes come from its palette, and chart text uses its font roles. There is no separate chart theme to author. `ChartSpecDef` constraints and the full verification matrix are in the [SKILL guide](../skill/faslide/SKILL.md). Unsupported types (for example funnel, map, or 3D variants) raise `CHART_UNSUPPORTED_TYPE`.

## 7. Motion

- Slide transitions: `fade`, `push`, `wipe`, `cover`, `dissolve`, `zoom`, written as `p:transition`.
- Object animations: entrance `appear`, `fadeIn`, `flyIn`, `wipe`, `zoom`; emphasis `pulse`, `grow`, `spin`; exit `fadeOut`, `disappear`, `flyOut`, `wipeOut`, `zoomOut`; and `motionPath` with L/C segments. Start conditions are `onClick`, `withPrevious`, and `afterPrevious`; delay and duration are in milliseconds and path coordinates are relative.
- The compiler validates motion into `ScenePage.motion`; the PPTX writer emits native `p:timing` with stable node-to-shape IDs, including group IDs. Studio previews animations with the Web Animations API and has no full timeline editor.
- Safety constraint: PowerPoint rejects object animations that target nodes wrapped in `mc:AlternateContent`. Formula nodes, shapes or text containing formulas, tables with formula cells, and any group containing one are therefore rejected as animation targets with `MOTION_TARGET_UNSUPPORTED` at compile time, before any file is written. Plain shapes, lines, images, tables, charts, and groups are valid targets. A group with opacity below 1 containing a native table, chart, or formula raises `PptxUnsupportedError` at write time.
- Audio and video are not supported.

## 8. CLI, Studio, and storage

### CLI bundle

- `scripts/build-cli.mjs` uses esbuild to bundle first-party code into `dist/cli/faslide.mjs`, a single ESM file with a `#!/usr/bin/env node` banner and the `bin.faslide` mapping. `fontkit`, `harfbuzzjs`, and `tsx` remain external and load from installed `node_modules`.
- In bundled mode (`__FASLIDE_BUNDLE__ = "true"`), `packages/studio-server/src/bin.ts` registers `tsx` to load the user's `deck.ts`. Node `registerHooks` resolves `@faslide/sdk`, `@faslide/sdk/icons`, `@faslide/core`, and `@faslide/core/zip` to the `packages/{sdk,core}/src` sources shipped beside the CLI, so decks in any working directory build without project-local `node_modules`.
- Public commands: `faslide build <entry.ts> [-o out.pptx]`, `faslide studio [dir] [--port n] [--no-open]`, `faslide fonts [name...]`, and the one-shot `faslide skill install [--dir <skills-parent>]`. `build` blocks only on errors, prints readable diagnostics, writes atomically after validation, and exits 0 on success or 1 on failure. No heuristic style warnings are emitted. CLI help, status, and error output are English. `fonts` with no arguments is read-only; with names it preloads the user's cache. `check` and `scene` remain internal Node APIs in source (`cli.ts`) for tests and debugging, not public CLI commands.

### Runtime archive and installers

- `scripts/package-runtime.ts` (`npm run package:runtime`) builds `dist/release/faslide-runtime-<platform>-<arch>.zip` for the current platform and appends its line to `dist/release/SHA256SUMS`.
- The self-contained archive holds `bin/faslide.mjs`, production-only `node_modules` (`fontkit`, `harfbuzzjs`, `tsx`, and transitive dependencies), `apps/studio/dist`, `packages/{core,sdk}/src` with manifests, `skill/faslide`, `assets/fonts/registry.json` and `LICENSES.md`, README and notices, and `VERSION.json`. It contains no font binaries.
- `install.ps1` (Windows PowerShell) and `install.sh` (Linux/macOS) install only the CLI runtime and launcher. They fetch the archive and `SHA256SUMS` from GitHub releases (latest via the release redirect, or a pinned version) or accept a local archive, verify SHA-256, unpack into `<home>/versions/<version>`, write `current.txt` plus `faslide.cmd` or `faslide`, and add the launcher directory to the user PATH unless disabled. They never run npm and never install skills or fonts.
- `faslide skill install` copies the bundled `skill/faslide` to `<skills-parent>/faslide` (default `~/.agents/skills/faslide`) through a staged rename with backup and rollback.

### Studio and storage

- `apps/studio` is a local React workbench served by `@faslide/studio-server` on `127.0.0.1` only. It is single-user with no authentication; write requests that carry an `Origin` header are checked for same-origin loopback.
- Code projects opened with `faslide studio <dir>` are read-only: Studio previews the Scene, watches source changes over SSE, and recompiles live. Failed compiles keep the last good view and show diagnostics; Studio never writes `deck.ts` or its assets.
- Managed projects live in `projects/<name>/deck.doc.json` (`schema=1`, including the full deck-local theme) and are created and edited through Studio. A new managed deck starts from a neutral default theme; there is no theme catalog. Design controls edit the deck's own palette colors and font roles. Editing also covers selection, marquee, guides and snapping, alignment/distribution, layers, text paragraphs and marks, table grids and styles, native chart fields, preset shapes and icons, image replacement and masks, pages, notes, undo/redo, and presentation preview with basic animations. Saved changes compile to Scene via the same compiler; save is atomic with `baseHash` conflict detection (HTTP 409 keeps a local draft), and compile errors (HTTP 422) do not write. Studio exports only PPTX, into the project's `out/` directory.

## 9. Verification and release

- `npm run check` runs typecheck, builds the bundled CLI and Studio, and runs Vitest; `npm test` builds and runs the unit and integration suites under `tests/{unit,integration}`. `npm run test:e2e` builds Studio and drives local Chrome through the built-in WebSocket/CDP APIs with no third-party automation package. `tests/manual` and `scripts/verify-pptx.ps1` support real desktop PowerPoint acceptance and are not runtime dependencies.
- `npm run package:release` produces a source archive with the prebuilt Studio and CLI. Release assets are per-platform runtime archives plus `SHA256SUMS` (for the installers) and the source archive. Details are in [DEVELOPMENT.md](DEVELOPMENT.md); observed results are in [VERIFICATION.md](VERIFICATION.md).
