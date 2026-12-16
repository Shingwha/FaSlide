# FaSlide Verification Record

> Last updated: 2026-12-16 (Asia/Shanghai). Environment: Windows, Node.js, real Chrome, desktop PowerPoint. This page records what was actually run and observed; fidelity limits follow the evidence.

## Automated gates

| Check | Observed result |
|---|---|
| `npm run typecheck` | Passed with no TypeScript errors. |
| Diagnostics | Heuristic warnings such as layout overlap, contrast, horizontal overflow, and theme scoring are not emitted. Builds are blocked only by errors; visual quality is judged from previews and real PowerPoint. |
| `npm test` / `npm run check` | The full Vitest suite passed, including coverage for custom deck themes, font roles and defaults, direct color overrides, and chart colors derived from the theme. The bundled CLI and Studio builds completed. |
| `npm run test:e2e` | Real-Chrome CDP smoke passed with no uncaught JavaScript exceptions, using a temporary fixture code project and a temporary managed project. |

## Bundled CLI and SDK

- Subprocess tests against `dist/cli/faslide.mjs`: `build <deck> -o <tmp>` exits 0, prints a readable success summary, and writes a valid PPTX; `fonts` lists the registered and system-reference fonts with `cached` / `downloadable` / `missing` status; `studio <smoke> --port 0 --no-open` starts with `/api/health` ok and Home returning HTTP 200; the overlap-text fixture builds without warnings; `check`, `scene`, `--strict`, and `--json` are rejected as public CLI commands.
- `faslide fonts` with the bundled CLI lists status read-only, and preloads fonts when given names.
- Theme and SDK contract tests cover deck-local `defineTheme` definitions, complete `#RRGGBB` palettes, MiSans as the default for every font role, per-role choices across the registered fonts with Alimama only as an explicit optional display choice, bare theme-token and direct-hex resolution on nodes and style helpers, and chart colors and typography derived from the theme. Unknown tokens and unregistered fonts are rejected with errors.
- SDK behavior regressions pass: explicit `null` on `presetShape`/`metricCard` keeps no-fill/no-stroke semantics; group animations work; formula-bearing groups and tables are rejected as animation targets.
- `faslide build` with the bundled CLI produces valid PPTX for the smoke fixture; the formula fixture opens and renders as three pages in real desktop PowerPoint.
- Installed skill: `faslide skill install --dir <tmp>` installs the bundled `skill/faslide` (three Markdown files: SKILL.md, references/api.md, references/design.md). Installed skill and README/docs are English; CLI help, status, and error output are English.

## Runtime, installers, and release

- Runtime packaging: `npm run package:runtime` on win32-x64 produced `dist/release/faslide-runtime-win32-x64.zip` and its `SHA256SUMS` line. The archive contains the bundled CLI, production-only `node_modules`, Studio `dist`, SDK/core TypeScript sources, the skill, font registry, and notices; it contains no font binaries.
- Remote installer: `install.ps1` was fetched with a real `irm` request from the raw GitHub URL and executed end-to-end. It downloaded the latest published GitHub release runtime archive and `SHA256SUMS` for win32-x64, verified SHA-256, installed into the default user CLI home, and `faslide skill install` was then run against the installed CLI.
- Local installer: `install.ps1 -ArchivePath <zip> -InstallHome <isolated home> -NoPath` exited 0, verified SHA-256, and wrote the versioned runtime directory, `current.txt`, and `faslide.cmd`. It did not call npm or install the skill or fonts. Through the `.cmd` launcher, a user `deck.ts` outside the repository built successfully; the installed runtime's Studio returned `/api/health` ok and Home HTTP 200, and a generated PPTX opened and rendered in desktop PowerPoint.
- Source release: `npm run package:release` passed and produced a source archive with the prebuilt `dist/cli/faslide.mjs`, installers, and skill. In a separate temporary directory, `npm ci --ignore-scripts` followed by `npm exec -- faslide fonts` and `faslide build <deck.ts> -o out.pptx` passed. Generated release artifacts were removed after verification.

## Browser E2E coverage

Home project cards with native Scene covers (fixture and managed projects); read-only code-project preview of DOM text, tables, and SVG charts; managed editing with selection, keyboard nudge, and autosave recompilation; PPTX-only export, with PNG/ZIP/PDF/HTML export entry points and APIs absent; insertion picker for preset shapes and Lucide icons (search and insert); Design controls that edit the managed deck's local palette and font roles and persist them to the document and recompiled Scene; multi-selection with Shift+click, grouping, layout, and batch opacity/fill/stroke/shadow edits saved; chart editor field round-trip, lossless apply, X-channel editing, and invalid bubble/stock validation for scatter, bubble, radar, and OHLC charts. Font tests use fonts pre-warmed in `~/.faslide/assets/fonts`; cache files are not committed.

## Real PowerPoint evidence

- Earlier manual acceptance decks (since removed from the repository) opened and rendered in desktop PowerPoint, including capability, motion, formula, chart, and element samples. Fixtures were also built with the packaged CLI in temporary directories outside the repository and opened in real PowerPoint.
- Motion: `tests/manual/motion-powerpoint.ts` generated a motion sample. PowerPoint COM readback matched the authored effect counts, EffectType, triggers, durations, delays, and paths, and the values survived re-save. A separate minimal group-animation deck opened successfully with `p:spTgt` referencing the group shape id.
- Formulas: a formula sample rendered in desktop PowerPoint, covering text with an inline fraction, block fractions, radicals, scripts, matrices, and integrals, and table-cell formulas.
- Charts: area/doughnut, scatter/bubble/radar/candlestick, and waterfall/combo/heatmap/treemap/sunburst/sankey samples each opened and rendered in desktop PowerPoint; column/bar/line/pie were covered by an earlier sample.
- Components and styles: a sample covering lines and arrowheads, nested groups, independent table borders, merges, and stripes, and rounded/star image masks, borders, and shadows rendered in desktop PowerPoint.

## Fidelity limits and known gaps

- **Font embedding:** only Alimama ShuHeiTi was confirmed to render from embedded outlines in real desktop PowerPoint; other registered faces, including LXGW and Source Han Serif, may fall back. Not all registered fonts were individually verified for glyph identity. Test cross-machine delivery in the target PowerPoint. Browser preview always uses the actually downloaded TTF/OTF.
- **Formula animation guard:** shapes, text, tables, and formula nodes containing formulas are wrapped in `mc:AlternateContent`, and PowerPoint refuses object animations that target them. An earlier unopenable export was reproduced; the compiler now reports `MOTION_TARGET_UNSUPPORTED` before writing. Plain tables, charts, and groups without formulas can be animated.
- **Group opacity:** a group with opacity below 1 containing a native table, chart, or formula raises `PptxUnsupportedError`; unsupported output is not fabricated.
- **Charts:** combo secondary axes are not implemented; waterfall is a single-series native stacked-bar approximation; heatmap/treemap/sunburst/sankey are editable native shape schematics, not data charts, and have no legend or color scale; funnel, map, and 3D types are unsupported.
- **Scope:** icons are monochrome Lucide outline paths. Themes are local to each deck; there are no built-in theme presets or catalog. Audio, video, a template library, and PPTX/PPTD import are not available. Not every SDK feature has visual editing controls in Studio, and there is no full animation timeline editor; PPTX is the only export format. Office on other platforms, LibreOffice, and large-deck performance were not verified.
