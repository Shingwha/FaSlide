# FaSlide Verification Notes

> Re-run the gates after changes. Automated checks do not replace visual review in desktop PowerPoint.

## Automated gates

Run `npm run check` from the repository root. It performs:

- strict TypeScript checking across packages and tests, including unused-symbol checks;
- the CLI bundle build;
- the full Vitest suite over `tests/unit` and `tests/integration`.

The suite is contract-oriented. See [DEVELOPMENT.md](DEVELOPMENT.md#4-tests) for the layer and responsibility of each suite. In broad terms it verifies:

- public authoring: theme/style resolution, precedence, optional components, capability elision, stable content diagnostics, classic chart families, formulas, tables and grouped layouts, plus fresh evaluation of imported project modules;
- native presentation output: resolved chart palettes and labels, native ChartML and ChartEx parts with hierarchy workbooks and deterministic export, deck-level `fontEmbedding` policy and used-face filtering;
- CLI and project runtime: deterministic builds from a directory or entry file, invalid-content no-write behavior, packaged CLI execution, project asset loading, canonical read-only resource lists, explicit idempotent font fetch, and offline builds that never download missing fonts;
- public font API: exact library family strings only, local `{file}` fonts with metadata read from bytes, rejection of aliases and raw font strings outside theme definitions;
- engine units: LaTeX→MathML→native OMML and inline metrics, project asset confinement, real HarfBuzz shaping/SVG outlines, TrueType subsetting and MTX/EOT font wrapping, fsType permissions, full OTF embedding, and font registry/cache/mirror behavior using injected in-memory fonts and temporary homes.

Automated tests do not open desktop PowerPoint. They verify package structure and font payload signatures, not how a particular PowerPoint build rasterises an embedded face.

## Manual target-machine checks

- Desktop PowerPoint acceptance (text wrapping, embedded-font adoption, animation playback, chart editing and formula rendering) is a manual target-machine check. State explicitly what was observed on the target device.
- Font engine tests assert that default/subset embedding writes native MTX-compressed EOT (`Flags=0x5`), full TrueType writes `Flags=0x4`, and CFF/OTF uses uncompressed EOT (`Flags=0`). Use interactive PowerPoint visual inspection to confirm glyph display; ZIP presence, COM export, PNG hashes or `Fonts.Embedded` flags alone do not prove that embedded outlines were used.
- Real desktop acceptance should include wrapping, font adoption for installed/subset/full faces, chart/table editability, formula display and animation playback on the target Office version.

## Native PPTX structure

- Integration tests generate native `.pptx` packages and inspect the ZIP: classic chart XML and embedded `.xlsx` workbooks, native ChartEx style/colors/workbook/fallback parts, slide relationships and content types, media, slides and presentation parts.
- Formula tests assert native OMML for fractions, roots, scripts, n-ary expressions, matrices and Greek symbols.
- Font embedding tests inspect EOT/MTX payload signatures and flags; exact glyph outlines are checked on the TrueType subset before compression.

## Packaging checks

For release candidates, run `npm run package:runtime` and verify the produced archive independently:

- extract it outside the workspace and use its packaged CLI to build an external copy of the multi-file fixture;
- confirm the result is a readable native PPTX with the expected slides;
- build the README example with the packaged CLI as a second entry-path check.

These packaging checks are release validation, not part of the normal unit/integration gate.

## Current capability notes

- Optional modifiers without native representation are ignored before Scene: native chart/table whole-object opacity; group opacity containing native table/chart/formula; motion targeting formula-bearing objects, group children or layout containers; path even-odd fill rule; span size/tracking.
- `combo` secondary-axis requests are accepted and rendered on the primary axis.
- Inline spans support font, color, italic and underline; paragraph/text styles also support size, line-height, tracking and spacing.
- Fonts load from the local cache; `faslide fonts fetch <family...>` is the explicit download step and `build` never fetches missing fonts. Embedding mode is authored in `deck.ts` via `fontEmbedding` (`subset` default, `none` explicit, `full` complete used faces); only faces actually used by Scene are written. Default `subset` writes MTX-compressed EOT subsets for TTF faces; `full` writes complete TTF faces. CFF/OTF uses uncompressed EOT and should be verified in the target desktop PowerPoint when actual inspection is needed.
- Waterfall is a native stacked `c:barChart` approximation with no connectors/totals/subtotals. Custom rich delta labels and percent formatting are derived in the export. Embedded `Base`/`Height` workbook columns are static derived values.
- Classic `chart()` types export classic ChartML with a workbook; treemap/sunburst export native Microsoft ChartEx (`chartExN.xml`, style/colors, xlsx, `mc:AlternateContent cx4`) for Office 2016+ PowerPoint. Interactive Edit Data acceptance is a target-machine check.
- Exports are native PPTX only; Scene is an internal compilation contract rather than a presentation output.
