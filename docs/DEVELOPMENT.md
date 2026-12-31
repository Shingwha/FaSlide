# FaSlide Development Guide

## 1. Setup and commands

Requirements: Node.js >= 22 and npm.

```powershell
npm ci
npm run typecheck
npm run build:cli
npm test
npm run test:watch
npm run check
npm run package:runtime
npm run gallery:build
npm run check:gallery
```

`npm run check` runs strict typechecking, builds the CLI, and runs the full Vitest
suite. `npm run check:gallery` builds the static gallery and validates its manifest,
Scene Bundles, resources, Viewer pages, and PPTX ZIP files.

## 2. Package graph

```text
contracts ◄── sdk
   ▲           ▲
   │           │
   ir ◄── compiler ──► fonts
   ▲
   │
 pptx ──► build ──► cli
```

See [Architecture](ARCHITECTURE.md) for package responsibilities and the compiler
pipeline.

## 3. Public API rules

- Keep one canonical data shape per concept.
- Builders return plain serializable objects.
- Do not add hidden symbol brands to public values.
- Theme references use `{ $theme, $path }`.
- All styles are patches; `base` selects a named style.
- Use CSS/SVG property names where they map cleanly.
- Use PowerPoint object names for document and native object concepts.
- `Container` is the only layout node.
- Ordinary synchronous TypeScript functions are the only reuse and automation layer. Do not add function registries, hidden context, or a function runtime.
- `undefined` inherits; `"none"` clears supported values.
- Invalid or unsupported input produces structured diagnostics.

## 4. Compiler rules

- Normalize authoring input once.
- Keep normalized IR, resolved document, and Scene separate.
- Do not pass authoring handles into the PPTX writer.
- Centralize defaults and role materialization.
- Preserve explicit-only patch semantics.
- Validate capability constraints instead of silently dropping fields.
- Keep compilation deterministic for identical source, assets, and fonts.

## 5. CLI and runtime packaging

- `scripts/build-cli.mjs` bundles the CLI and its runtime dependencies.
- Each project compile bundles the entry module graph into a fresh temporary ESM file.
- Packaged runtimes map public SDK imports to shipped source files.
- CLI surface:
  ```text
  faslide build <entry> [-o <out.pptx>]
  faslide --version
  faslide update check [--dir <skills-dir>] [--force] [--json]
  faslide fonts list
  faslide fonts fetch <family...>
  faslide icons list
  faslide shapes list
  faslide skill status [--dir <skills-dir>]
  faslide skill install [--dir <skills-dir>] [--force] [--dry-run]
  faslide skill uninstall [--dir <skills-dir>] [--yes] [--dry-run]
  ```
- Builds never download fonts implicitly.
- `package.json.version` is the release version. `SKILL.md` frontmatter must match it, and the runtime `VERSION.json` is generated from it.
- Public Releases contain platform runtime ZIPs and `SHA256SUMS`; GitHub's automatic source archives are sufficient.
- Every release bumps the version, including documentation-only Skill changes. Never reuse a published tag.
- `.github/workflows/release.yml` builds Windows, Linux, and macOS runtimes and publishes the Release when a `v*` tag is pushed.

### Gallery

- `packages/gallery` is an independent static-site builder; the CLI has no gallery commands.
- `apps/gallery` contains the browser gallery and read-only Viewer.
- `packages/scene-web` paints resolved Scene data without layout or editing behavior.
- `examples/gallery/<id>/gallery.json` controls title, description, tags, kind, and `publishedAt` (YYYY-MM-DD).
- `examples/gallery` contains the showcase decks; the manifest lists them newest first by `publishedAt`.
- `npm run gallery:build` writes `dist/gallery`, including a lightweight `cover.json`, full `scene.json`, subset fonts, resources, Viewer pages, and prebuilt PPTX downloads.
- `npm run check:gallery` builds and validates the complete static gallery.
- The Pages workflow caches the font library with a content key derived from the font registry and Gallery theme files. Gallery builds opt into automatic font downloads; normal CLI builds remain offline and never fetch fonts implicitly.
- Browser behavior is checked manually with `npm run gallery:dev`; pass `-- --production` to exercise production cache headers. Automated browser E2E is not part of the default toolchain.
- Development serving uses `Cache-Control: no-store`. Production serving uses `no-cache` for HTML/Manifest/Scene JSON and immutable long caching for content-hashed assets.
- The browser caches Manifest-addressed Cover/Scene JSON and font bytes through the Cache API; cache keys include the Manifest content hash or font content hash, and dev `no-store` responses bypass persistent caching.
- Gallery and Viewer share an AbortSignal-based lifecycle with bfcache `suspend` / `resume`; async loads are canceled on destroy and observers, listeners, timers, and Scene DOM are released deterministically.
- Viewer thumbnails render lazily as they approach the filmstrip viewport instead of building every page during startup.

## 6. Tests

Tests are contract-oriented and compact:

- `tests/integration/authoring-contract.test.ts` — schema roundtrip, theme references, style patches, Container, authoring functions, IDs, animation, diagnostics, and fresh project evaluation.
- `tests/fixtures/projects/function-deck/**` — data-driven visual, page, and deck functions with conditional content and deterministic IDs.
- `tests/integration/native-lists.test.ts` — logical paragraphs, native bullets/numbering, restarts, and OMML.
- `tests/integration/native-charts.test.ts` — palettes, text roles, ChartML/ChartEx, workbooks, hierarchy, and determinism.
- `tests/integration/native-shapes.test.ts` — preset geometry, adjustments, custom paths, and text rectangles.
- `tests/integration/native-svg.test.ts` — SVG-only media parts, `asvg:svgBlip`, content types, and capability reporting.
- `tests/integration/font-api.test.ts` and `font-embedding.test.ts` — canonical fonts, local metadata, and embedding modes.
- `tests/integration/cli.test.ts` — deterministic builds, invalid no-write behavior, packaged CLI, resources, and offline builds.
- `tests/integration/cli-lifecycle.test.ts` — version metadata, Release checks, and Skill install/status/uninstall behavior.
- `tests/integration/scene-web.test.ts` — browser projection of preset shapes, text, equations, charts, tables, and pictures.
- `tests/integration/gallery-build.test.ts` — Scene Bundle, resource, PPTX, manifest, and static-server contracts.
- `tests/unit/**` — fonts, formula conversion, and project assets.

Avoid micro-tests for every field and large snapshots. Prefer behavior assertions
and stable diagnostic codes.

## 7. Verification

### Automated gates

`npm run check` verifies:

- strict TypeScript checking across packages and tests;
- CLI bundle build;
- serializable schema and JSON roundtrip;
- theme references, style patches, Container layout, and authoring functions;
- native lists, OMML, ChartML/ChartEx parts, workbooks, shapes, and fonts;
- deterministic CLI builds, atomic no-write behavior, resources, offline operation,
  version metadata, and Skill lifecycle commands.

Automated tests do not open desktop PowerPoint. XML assertions do not prove how a
particular PowerPoint build lays out or rasterizes a file.

### Native PPTX structure

Integration tests generate real `.pptx` packages and inspect ZIP parts and XML:

- one `<a:p>` per logical paragraph;
- native `buAutoNum`, `buChar`, indentation, and `startAt`;
- ChartML/ChartEx parts and embedded `.xlsx` workbooks;
- OMML in display and mixed paragraphs;
- preset `a:prstGeom` and custom `a:custGeom`;
- SVG-only `ppt/media/*.svg` parts and canonical `asvg:svgBlip` references;
- font parts and embedding flags.

### Manual PowerPoint checks

Use desktop PowerPoint for behavior only the target application proves.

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

Also review:

- text wrapping, font appearance, and embedded-font behavior;
- native chart editing and target rendering, especially combo, waterfall, and ChartEx;
- complex equations and object/slide animation playback;
- tables with merged cells, wrapped rows, dark headers, and borders.

On Windows, `scripts/verify-pptx.ps1` can open PowerPoint via COM and export slide
PNGs. Confirm no user PowerPoint process is open first; never force-close user
documents.

### Known capability constraints

- Waterfall is a stacked-column approximation.
- Treemap and sunburst target modern desktop PowerPoint.
- Whole-table/chart opacity and ineligible group opacity diagnose instead of silently degrading.
- `fontEmbedding` is authored per presentation: `subset` by default, `full`, or explicit `none`.

## 8. Release checklist

For a release candidate:

```powershell
npm run check
npm run package:runtime
```

Before publishing a `vX.Y.Z` tag, verify independently:

- the tag version matches `package.json.version` and the Skill frontmatter;
- the Release workflow builds all supported platform assets;
- `SHA256SUMS` matches every uploaded runtime ZIP;
- a clean install can run `faslide --version` and `faslide --help`;
- `faslide update check --json` reports CLI and Skill status, with a cached/offline fallback;
- `fonts list` and `icons list` print canonical one-per-line names; `shapes list` prints grouped English descriptions;
- `faslide render` writes per-page PNGs through headless Chrome/Edge and leaves no HTML artifacts;
- an external self-contained project builds through the installed CLI;
- `faslide skill install` atomically installs or updates the Skill;
- `faslide skill status` detects missing, current, outdated, newer, and locally modified Skills;
- `faslide skill uninstall` previews by default and removes only the selected Skill after `--yes`;
- `uninstall.ps1 -DryRun` and `uninstall.sh --dry-run` preserve files.

## 9. Working conventions

- Public docs, SKILL references, and diagnostics are English.
- Authoring geometry uses `frame`; direct Container children use `size`.
- Authoring and IR geometry use logical pixels; animation time uses milliseconds.
- Chart specs are discriminated by data family; scatter/bubble do not use categories.
- Instant animations forbid duration; motion paths use pixel offsets.
- Writer code must not resolve themes, re-layout, or silently degrade authoring features.
- Keep README, architecture docs, tests, and implementation consistent.
- Run `npm run check` before commits.
- For authoring changes, verify a real SDK export and inspect target PowerPoint output when native rendering behavior is in scope.

## 10. Documentation rules

- Keep one canonical home per concept.
- Put format support in capability tables.
- Use positive, intent-based authoring guidance.
- Keep validation details in API and Development.
- Extend existing tables and routes before adding new prose.
