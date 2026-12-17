# FaSlide Verification Notes

> Observed results on the current codebase. Re-run after changes; automated checks do not replace visual review in desktop PowerPoint.

## Automated gates

- `npm run typecheck` — strict TypeScript checks pass across packages, apps and tests.
- `npm run build:cli` — passes; bundled CLI is about 996 KB.
- `npm run build:studio` — passes; Studio assets are about 307 KB JS and 43 KB CSS.
- `npx vitest run` — 11 files / 78 tests pass:
  - public SDK surface, theme handle resolution and neutral baseline;
  - style precedence and optional components;
  - capability handling (chart/table/group opacity, formula motion, layout motion, path rules) and content diagnostics;
  - all classic data chart types, native ChartEx treemap/sunburst, waterfall lowering, formulas, tables, rich text and grouped layouts compile into Scene;
  - fresh reload of edited imported page modules;
  - deterministic CLI builds from project directory and entry path, diagnostics without partial writes, packaged CLI, font inventory;
  - Studio payload, SSE, failed-recompile snapshot retention, native export ZIP structure;
  - font engine fixtures, formula MathML→OMML output and asset boundary helpers.
  - feedback regressions: circular chart palette + decimal percent labels, waterfall literal-label formatting, ChartEx parts/workbooks/determinism, hierarchy validation/rollup, deck-level fontEmbedding (default subset, explicit none/subset/full) with used-face filtering, theme/local table styles and surface descriptors.
  - TrueType `.fntdata` tests assert MTX payload signatures (`0x03`, valid three block offsets) and native EOT flags: `0x5` for subset (including the default when `fontEmbedding` is omitted), `0x4` for full. Interactive Windows PowerPoint was used to verify the exported 12-page font test deck: installed fonts and MTX-embedded TTF subsets (including Coda, Jersey 15, Liter, 寒蝉点阵体, 阿里妈妈系列, 霞鹜系列, BoutiqueBitmap) displayed real glyphs. Automated COM rendering on this host is less conclusive for embedded faces, so visual target-machine observation remains authoritative.

## Real-browser smoke

`npm run test:e2e` drives an installed Chrome over built-in CDP without Playwright/Puppeteer.

Verified against the multi-file fixture:

- Home lists the opened code project and renders its cover from Scene.
- Project view shows 2 page storyboards; native text, SVG chart and table DOM come from Scene.
- Font library lists 27 on-demand fonts and supports cache warming.
- Presentation mode enters fullscreen playback and Escape returns to preview.
- Editing `pages/cover.ts` triggers recompilation and SSE updates the displayed Scene.
- Export writes `out/current.pptx` with 2 native slides.
- No uncaught browser exceptions occurred.

If Chrome is unavailable on another machine, report the smoke as not run.

## Native PPTX checks

- The CLI/server tests generate a native `.pptx` from the multi-file fixture and inspect the ZIP: chart parts (`ppt/charts/chartN.xml` with native bar chart), embedded `.xlsx`, image media, slide and presentation parts.
- Formula tests assert native OMML output.
- Desktop PowerPoint acceptance (wrapping, font adoption, animation playback, charts and formulas) remains a manual target-machine check. Automated tests do not start PowerPoint; state explicitly what was verified on the target device.

## Packaging checks

- `npm run package:runtime` completes and creates `faslide-runtime-win32-x64.zip` (~7.1 MB, 240 entries) with production dependencies, built Studio, package sources, Skill and font registry metadata.
- Extracting that archive outside the workspace and running its packaged CLI on an external copy of the multi-file fixture generated a 2-page, 132.8 KB native PPTX.
- The README TypeScript example was extracted and built by the bundled CLI: 1 page, 23.1 KB native PPTX.

## Current capability notes

- Optional modifiers without native representation are ignored before Scene: native chart/table whole-object opacity; group opacity containing native table/chart/formula; motion targeting formula-bearing objects, group children or layout containers; path even-odd fill rule; span size/tracking.
- `combo` secondary-axis requests are accepted and rendered on the primary axis.
- Inline spans support font, color, italic and underline; paragraph/text styles also support size, line-height, tracking and spacing.
- Fonts are loaded on demand and not bundled. Embedding mode is authored in `deck.ts` via `fontEmbedding` (`subset` default, `none` must be explicit, `full` embeds complete used faces); only faces actually used by Scene are written. Default `subset` writes native-style MTX compressed EOT subsets (`Flags=0x5`) for TTF faces; `full` writes complete TTF faces (`Flags=0x4`). OTF/CFF still uses the legacy uncompressed path and is a known limitation. Visual adoption should be checked in target desktop PowerPoint; automated COM export and `Fonts.Embedded` are not reliable substitutes for visual inspection.
- Waterfall is a native stacked `c:barChart` approximation with no connectors/totals/subtotals. Studio preview no longer draws preview-only connectors; custom rich delta labels and percent formatting now match the preview. Embedded `Base`/`Height` workbook columns are static derived values.
- Studio SVG is a read-only preview. Classic `chart()` types export classic ChartML + workbook; treemap/sunburst export native Microsoft ChartEx (`chartExN.xml`, style/colors, xlsx, `mc:AlternateContent cx4`) for Office 2016+ PowerPoint. `diagram()` and shape-fallback modes were removed. Desktop PowerPoint COM opened a generated smoke deck containing native treemap and sunburst and exported both rendered charts; interactive Edit Data acceptance remains a target-machine check.
- Exports are native PPTX only; preview is not a substitute for the presentation file.
