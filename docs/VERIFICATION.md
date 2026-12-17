# FaSlide Verification Notes

> Re-run the gates after changes. Automated checks do not replace visual review in desktop PowerPoint.

## Automated gates

Run `npm run check` from the repository root. It performs:

- strict TypeScript checking across packages and tests, including unused-symbol checks;
- the CLI bundle build;
- the full Vitest suite over `tests/unit` and `tests/integration`.

The suite is contract-oriented. See [DEVELOPMENT.md](DEVELOPMENT.md#5-tests) for each file's responsibility. In broad terms it verifies:

- **Public authoring:** plain fill/stroke/shadow values and handles, explicit-only local text patches versus complete theme roles, paragraph and cell cascade, grouped table styles with stripes off unless enabled, ordinary function components with nested children/flattening/auto IDs, strict diagnostics for unsupported options/ranges/motion/opacity, and fresh evaluation of imported project modules.
- **Native lists and paragraphs:** logical runs contain only authored content; one logical paragraph emits one native `<a:p>`; measured visual wraps do not duplicate numbering or paragraphs; native `buAutoNum`, `buChar`, `startAt`, indentation, and list metadata are checked; OMML remains native in display and mixed paragraphs.
- **Native charts and output:** theme/local palettes, explicit series colors, complete chart text roles and patches, role fonts/legend color, circular and waterfall labels, native ChartML/ChartEx parts with hierarchy workbooks, deterministic export, and malformed data diagnostics.
- **Tables:** neutral baseline versus theme/local table styles, header/body cell roles, cell patches including italic overrides, fills/stripes, borders, padding, and structured table compilation.
- **Fonts and CLI:** exact canonical family names, local `{file}` metadata read from bytes, handle-only node fonts, deck-level embedding modes/used-face filtering, deterministic directory/entry builds, invalid-content no-write behavior, packaged CLI execution, canonical read-only lists, explicit idempotent fetch, and offline cold-build failure.
- **Units:** LaTeX→MathML→OMML, project asset confinement, real HarfBuzz shaping/outlines, TrueType subsetting and MTX/EOT payloads, fsType policy, full OTF embedding, and font registry/cache behavior using injected tiny fonts and temporary homes.

Automated tests do not open desktop PowerPoint. They verify package structure and native XML/signatures, not how a particular PowerPoint build lays out or rasterizes a file.

## Manual PowerPoint checks

Use desktop PowerPoint for behavior that only the target application proves. State exactly what software and pages were observed.

### Native lists

Build a presentation whose text includes:

- a numbered list with at least one long item wrapping to several native lines, followed by another numbered item;
- a nested bullet level;
- a numbered run restarted at a non-1 value, followed by automatic continuation;
- a numbered run restarted at 1 after another numbered item;
- an ordinary paragraph between numbered runs.

Inspect the `.pptx` XML for native `a:buAutoNum type="arabicPeriod"`, `a:buChar`, `a:lvl`, negative `a:indent`, positive `a:marL`, and the `startAt` attributes repeated across each run that begins above 1. Adjacent restarted runs that would share a native start identity may use a distinct native `lvl` with unchanged indentation. Open the actual exported file in PowerPoint and check the pages:

- sequential numbers increment once per logical item;
- a wrapped item's continuation lines align under its hanging indent and carry no extra number or bullet;
- nested bullets use the intended glyph and deeper indentation;
- explicit non-1 starts and restarts display the authored values;
- OMML formulas remain visible and editable.

Automated XML assertions support this check but cannot substitute for seeing the rendered pages. On Windows, `scripts/verify-pptx.ps1 -Src <pptx> -Out <dir> [-Width 1440 -Height 900]` opens PowerPoint via COM and exports slide PNGs. Confirm no user PowerPoint process is open before using it; never force-close a user's documents.

### Other rendered behaviors

- Text wrapping, font appearance on the target Office version, embedded-font behavior for library/subset/full/none modes, and optical alignment.
- Native chart editing and target rendering, especially classic combo legends, waterfall approximation labels, and ChartEx treemap/sunburst layout on PowerPoint 2016+.
- Complex formulas (fractions, roots, matrices, large operators) and object/slide motion playback.
- Tables with merged cells, wrapped rows, dark headers with explicitly chosen light text, and border visibility.

## Native PPTX structure

- Integration tests generate native `.pptx` packages and inspect ZIP parts and slide/text XML: logical paragraphs, native list properties, classic chart XML and embedded `.xlsx` workbooks, native ChartEx style/color/workbook/fallback parts, slide relationships/content types, media, and presentation parts.
- Formula conversion is checked at MathML/OMML boundaries and in slide XML. Native list tests check the actual exported slide document as well as Scene lineage.
- Font embedding tests inspect EOT/MTX payload signatures and flags. ZIP presence, COM export success, PNG hashes, or font flags alone do not prove a specific renderer used embedded outlines.

## Packaging and installation checks

For a release candidate, build and install the runtime from the feature worktree:

```powershell
npm run build:cli
npm run package:runtime
MSYS_NO_PATHCONV=1 powershell.exe -NoProfile -ExecutionPolicy Bypass -File install.ps1 `
  -ArchivePath '<worktree>\dist\release\faslide-runtime-win32-x64.zip' -Force
```

Then verify independently:

- the archive/stage contains bundled CLI, `packages/core` and `packages/sdk`, skill references, font registry/license, and documentation, without a component package;
- the actual `faslide` on `PATH` prints help with the expected command surface; `fonts list`, `icons list`, and `shapes list` produce canonical one-per-line names;
- an external self-contained project builds through the installed CLI with its deck-local assets/fonts and no network font download;
- `faslide skill install` replaces the installed skill atomically; installed files match the worktree skill by hash;
- the archive SHA-256 matches `dist/release/SHA256SUMS`.

## Current capability notes

- Native lists and logical paragraphs are strict native DrawingML output. Paragraph strings split on newlines into separate native paragraphs; newlines inside a paragraph value emit explicit breaks.
- Local plain text styles patch only provided fields. Theme text-style handles replace complete roles. Inline spans accept font, color, italic, and underline with explicit false values clearing inherited decorations.
- Native tables use grouped styles, optional explicit stripes, and cell text patches. Native charts use grouped text roles; native chart XML emits role font family, size, color, italic, underline, and tracking for single-line chart text. Whole-object opacity is available on eligible visual nodes and ordinary groups; table/chart opacity and groups containing native table/chart/formula with explicit opacity diagnose.
- Motion supports eligible text, shape, image, table, chart, and whole native group targets. Formula-bearing nodes, layout containers, and children inside native groups diagnose `MOTION_TARGET_UNSUPPORTED`.
- `fontEmbedding` is authored per deck (`subset` default, `full`, explicit `none`). Only faces used by Scene are written. Default `subset` writes MTX-compressed EOT subsets for TTF faces; `full` writes complete TTF faces; CFF/OTF uses uncompressed EOT and actual target-device appearance is a manual check.
- Waterfall is a native stacked-column approximation without native connectors or total bars; derived signed labels and percentage formatting are generated in export. Classic families use native ChartML plus an embedded workbook; treemap/sunburst use native ChartEx and target modern desktop PowerPoint. Interactive Edit Data acceptance is a target-machine check.
- Exports are native PPTX only. Scene is an internal compilation contract, not a presentation deliverable.
