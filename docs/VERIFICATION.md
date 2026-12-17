# FaSlide Verification Notes

> Observed results on the current codebase. Re-run after changes; automated checks do not replace visual review in desktop PowerPoint.

## Automated gates

- `npm run typecheck` — strict TypeScript checks pass across packages, apps and tests.
- `npm run build:cli` — passes; bundled CLI is about 979 KB.
- `npm run build:studio` — passes; Studio assets are about 303 KB JS and 43 KB CSS.
- `npx vitest run` — 10 files / 71 tests pass:
  - public SDK surface, theme handle resolution and neutral baseline;
  - style precedence and optional components;
  - capability handling (chart/table/group opacity, formula motion, layout motion, path rules) and content diagnostics;
  - all native data chart types, waterfall lowering, schematic diagrams, formulas, tables, rich text and grouped layouts compile into Scene;
  - fresh reload of edited imported page modules;
  - deterministic CLI builds from project directory and entry path, diagnostics without partial writes, packaged CLI, font inventory;
  - Studio payload, SSE, failed-recompile snapshot retention, native export ZIP structure;
  - font engine fixtures, formula MathML→OMML output and asset boundary helpers.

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
- Fonts are loaded on demand and not bundled. Embedded fonts can still be ignored by a particular PowerPoint version or device.
- Exports are native PPTX only; preview is not a substitute for the presentation file.
