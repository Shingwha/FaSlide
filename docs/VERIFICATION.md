# FaSlide Verification Notes

> Observed results from the 2026-12 redesign work. Re-run after changes; do not treat this as a guarantee for desktop PowerPoint on all machines.

## Automated gates executed

- `npm run typecheck` — passed (strict TS across packages, apps, tests).
- `npm run build:cli` — passed; bundled CLI about 979 KB.
- `npm run build:studio` — passed; browser bundle about 303 KB JS + 49 KB CSS.
- `npx vitest run` — 10 files / 72 tests passed after trimming legacy suites; includes:
  - public SDK surface/theme handle resolution/neutral baseline;
  - style precedence and optional components;
  - capability ignoring (chart/table/group opacity, formula motion, layout motion, non-native path rules) with content errors still blocking;
  - all native data chart types + waterfall lowering + all schematic diagram types + formulas/tables/rich text/grouped layouts compile into Scene;
  - fresh reload of edited imported page modules;
  - deterministic CLI PPTX builds, diagnostics/no-write, packaged CLI;
  - Studio code-project payload/SSE/export; removed managed endpoints return 404;
  - font engine fixtures, formula MathML→OMML output, asset boundary helpers.

## Real-browser smoke

`npm run test:e2e` drives locally installed Chrome over built-in CDP (no Playwright/Puppeteer). Against the redesigned multi-file fixture it passed: read-only Home/project preview with no managed entry, 2-page Scene thumbnails with native text/SVG chart/table, 27-font inventory, present/Escape, hot reload of an edited imported page module over SSE, PPTX-only export of 2 native slides, and 404s for removed managed routes. If Chrome is unavailable on another machine, report it as not run rather than inferred from unit tests.

## Native PPTX checks

- CLI/Studio tests generate a native `.pptx` from the multi-file fixture and inspect the ZIP: chart parts (`ppt/charts/chartN.xml` with native bar chart), embedded `.xlsx`, image media, slides/presentation parts.
- Formula unit conversion asserts native OMML output.
- Office/desktop PowerPoint visual acceptance (wrapping, font adoption, animation playback) remains a manual target-machine check; this environment does not automate PowerPoint itself. Do not claim it was verified unless performed.
- Runtime packaging: `npm run package:runtime` passed and produced `faslide-runtime-win32-x64.zip` (~7.1 MB / 240 entries, includes esbuild + SDK/core/components). Extracting it outside the workspace and running its packaged CLI on an external copy of the multi-file fixture generated a 2-page 132.8 KB native PPTX.
- README accuracy: the TypeScript minimal example was extracted and built with the bundled CLI successfully (1 page, 23.1 KB native PPTX).
- No PNG/PDF/HTML or multi-PPTX export path exists; preview is not a deliverable replacement for the native PPTX.

## Known limitations after redesign

- Unsupported optional refinements are intentionally ignored before Scene as specified in [ARCHITECTURE.md](ARCHITECTURE.md); they are not errors and should not be reported as faithfully rendered.
- `combo` secondary axis and `path` even-odd fill requests are accepted but currently use primary-axis/non-zero behavior (ignored modifier).
- Span-level font size/tracking are not represented in the inline span type; use paragraph/text styles.
- Custom project-local fonts flow through the existing loader/embedder; embedded fonts may still be ignored by a particular PowerPoint version/device.
