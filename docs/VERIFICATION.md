# FaSlide Verification Notes

## Automated gates

Run:

```powershell
npm run check
```

This performs:

- strict TypeScript checking across packages and tests;
- CLI bundle build;
- full Vitest suite over `tests/unit/**/*.test.ts` and `tests/integration/**/*.test.ts`.

The suite verifies:

- serializable public schema and JSON roundtrip;
- theme references and style patch composition;
- authoring functions, nested returned arrays, conditional content, and deterministic generated IDs;
- Container Flex/Grid layout and group coordinates;
- native lists, logical paragraphs, and OMML;
- native ChartML/ChartEx parts and workbooks;
- preset geometry, adjustments, and custom paths;
- font metadata and embedding modes;
- deterministic CLI builds, atomic no-write behavior, resources, and offline operation.

Automated tests do not open desktop PowerPoint. XML assertions do not prove how a particular PowerPoint build lays out or rasterizes a file.

## Manual PowerPoint checks

Use desktop PowerPoint for behavior only the target application proves.

### Native lists

Build a presentation with:

- a numbered item wrapping across several native lines;
- a nested bullet;
- a numbered run restarted at a non-1 value;
- a numbered run restarted at 1;
- an ordinary paragraph between numbered runs.

Inspect:

- sequential numbers increment once per logical item;
- continuation lines align under the hanging indent;
- nested bullets use the intended glyph and indentation;
- explicit starts and restarts display correctly;
- OMML remains visible and editable.

### Other rendered behaviors

- Text wrapping, font appearance, and embedded-font behavior.
- Native chart editing and target rendering, especially combo, waterfall, and ChartEx.
- Complex equations and object/slide animation playback.
- Tables with merged cells, wrapped rows, dark headers, and borders.

On Windows, `scripts/verify-pptx.ps1` can open PowerPoint via COM and export slide PNGs. Confirm no user PowerPoint process is open first; never force-close user documents.

## Native PPTX structure

Integration tests generate real `.pptx` packages and inspect ZIP parts and XML:

- one `<a:p>` per logical paragraph;
- native `buAutoNum`, `buChar`, indentation, and `startAt`;
- ChartML/ChartEx parts and embedded `.xlsx` workbooks;
- OMML in display and mixed paragraphs;
- preset `a:prstGeom` and custom `a:custGeom`;
- font parts and embedding flags.

## Packaging and installation

For a release candidate:

```powershell
npm run build:cli
npm run package:runtime
```

Then verify independently:

- actual `faslide` on `PATH` prints the expected help;
- `faslide --version` matches `package.json.version` and the Skill frontmatter;
- `faslide update check --json` reports CLI and Skill status, with a cached/offline fallback;
- `fonts list`, `icons list`, and `shapes list` print canonical one-per-line names;
- an external self-contained project builds through the installed CLI;
- `faslide skill install` atomically replaces the installed skill;
- `faslide skill status` detects missing, current, outdated, newer, and locally modified Skills;
- `faslide skill uninstall` previews by default and removes only the selected Skill after `--yes`;
- `uninstall.ps1 -DryRun` and `uninstall.sh --dry-run` preserve files;
- archive SHA-256 matches `SHA256SUMS`.

## Current capability notes

- Public authoring values are serializable plain schema objects.
- Authoring functions execute before normalization and never enter the presentation schema or Scene.
- `Container` is the only layout node.
- Scene is renderer-agnostic and contains resolved data only.
- Native lists use one logical paragraph per item.
- Native charts use ChartML or ChartEx with embedded workbooks.
- Waterfall is a stacked-column approximation.
- Treemap and sunburst target modern desktop PowerPoint.
- Whole-table/chart opacity and ineligible group opacity diagnose instead of silently degrading.
- `fontEmbedding` is authored per presentation: `subset` by default, `full`, or explicit `none`.
