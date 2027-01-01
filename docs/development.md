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
suite. `npm run parity -- <deck.ts>` is an optional local check (Windows + desktop
PowerPoint) that builds a deck, renders it with scene-web, exports the PPTX through
`scripts/verify-pptx.ps1`, and reports per-page pixel differences. `npm run check:gallery` builds the static gallery and validates its manifest,
Scene Bundles, resources, Viewer pages, and PPTX ZIP files.

## 2. Package graph

```text
contracts ◄── sdk
   ▲           ▲
   │           │
   ir ◄── compiler ──► fonts
   ▲
   │
 pptx ──► build ──► cli ──► render ──► scene-web
```

See [Architecture](architecture.md) for package responsibilities, the shared
contracts modules, and the compiler pipeline.

## 3. Public API rules

- Keep one canonical data shape per concept; shared primitives live in `@faslide/contracts`.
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
- Breaking changes do not get compatibility shims in 0.x; record them in the GitHub Release notes.

## 4. Compiler rules

- Normalize authoring input once; geometry that depends on resolved values (connector anchors, boolean operands) is lowered to IR here.
- Keep normalized IR, resolved document, and Scene separate.
- Do not pass authoring handles into the PPTX writer.
- Centralize defaults and role materialization.
- Preserve explicit-only patch semantics.
- Validate capability constraints instead of silently dropping fields.
- Keep compilation deterministic for identical source, assets, and fonts.
- Resolve paint/shadow/glow through `compiler/src/resolve/values.ts` only.
- Renderers consume resolved Scene values (including connector `route`); they do not re-derive routing or preset geometry.

## 5. CLI and runtime packaging

- `scripts/build-cli.mjs` bundles the CLI and its runtime dependencies, and writes
  `dist/cli/render-runtime.json` (the prebundled scene-web browser app).
- `@faslide/render` reads `render-runtime.json` beside the CLI entry; in development and
  tests it bundles `browser-app.ts` with esbuild on demand.
- `scripts/package-runtime.ts` ships `bin/faslide.mjs`, `bin/render-runtime.json`, and the
  SDK/Core source packages in the platform runtime ZIP.
- Each project compile bundles the entry module graph into a fresh temporary ESM file.
- Packaged runtimes map public SDK imports to shipped source files.
- CLI surface:
  ```text
  faslide build <entry> [-o <out.pptx>]
  faslide render <entry> [-o <dir>] [--name <stem>] [--pages 1,3] [--scale <n>] [--browser <path>] [--json]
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
- `-o` / `--out` is the single output option for `build` and `render`.
- Builds never download fonts implicitly.
- `package.json.version` is the release version. `SKILL.md` frontmatter must match it, and the runtime `VERSION.json` is generated from it.
- Public Releases contain platform runtime ZIPs and `SHA256SUMS`; GitHub's automatic source archives are sufficient. Release notes on the GitHub Release record the version's features and breaking changes.
- Every release bumps the version, including documentation-only Skill changes. Never reuse a published tag.
- `.github/workflows/release.yml` builds Windows, Linux, and macOS runtimes and publishes the Release when a `v*` tag is pushed.

### Generated artifacts

- `packages/contracts/src/presets/data.generated.ts` — single preset-shape dataset
  (adjustments, guides, text rects, connection sites, paths). Regenerate with:
  ```text
  node scripts/gen-preset-shapes.mjs <preset-geometry.data.js> <presetShapeDefinitions.xml> packages/contracts/src/presets/data.generated.ts
  ```
  The data file comes from open-pptd `packages/model/preset-geometry.data.js`; the XML
  is `presetShapeDefinitions.xml` from ECMA-376 Part 1 5th ed.
  (`OfficeOpenXML-DrawingMLGeometries.zip`).
- `dist/cli/render-runtime.json` — generated by `npm run build:cli`.
- `dist/gallery/**` — generated by `npm run gallery:build`.
- Gallery example `.pptx` outputs and `render/` directories are gitignored.

### CI policy

- `npm run check` and `npm run check:gallery` are the CI gates (see
  `.github/workflows/pages.yml` and `release.yml`).
- `render` is not part of CI: it needs a local browser and cached fonts, and slows the
  pipeline. Do not add browser-dependent tests to Vitest; verify rendering locally with
  `faslide render`.

### Gallery

- `packages/gallery` is an independent static-site builder; the CLI has no gallery commands.
- `apps/gallery` contains the browser gallery and read-only Viewer.
- `packages/scene-web` paints resolved Scene data without layout or editing behavior.
- `examples/gallery/<id>/gallery.json` controls title, description, tags, kind, and `publishedAt` (YYYY-MM-DD).
- Keep gallery tags concise: two or three keywords per deck (never more than three), ordered subject → technique → style. Omit `Native`, aspect ratios, and anything already covered by `kind` or the title.
- `examples/gallery` contains the showcase decks; the manifest lists them newest first by `publishedAt`.
- `npm run gallery:build` writes `dist/gallery`, including a lightweight `cover.json`, full `scene.json`, subset fonts, resources, Viewer pages, and prebuilt PPTX downloads.
- `npm run check:gallery` builds and validates the complete static gallery.
- The Pages workflow caches the font library with a content key derived from the font registry and Gallery theme files. Gallery builds opt into automatic font downloads; normal CLI builds remain offline and never fetch fonts implicitly.
- Browser behavior is checked manually with `npm run gallery:dev`; pass `-- --production` to exercise production cache headers. Automated browser E2E is not part of the default toolchain.
- Development serving uses `Cache-Control: no-store`. Production serving uses `no-cache` for HTML/Manifest/Scene JSON and immutable long caching for content-hashed assets.
- The browser caches Manifest-addressed Cover/Scene JSON and font bytes through the Cache API; cache keys include the Manifest content hash or font content hash, and dev `no-store` responses bypass persistent caching.
- Gallery and Viewer share an AbortSignal-based lifecycle with bfcache `suspend` / `resume`; async loads are canceled on destroy and observers, listeners, timers, and Scene DOM are released deterministically.
- Viewer behavior is split into small modules under `apps/gallery/src/viewer/`: a shared `PageCursor` drives reading and presentation, `Filmstrip` owns lazy thumbnails and horizontal wheel scrolling, `Presenter` owns the presentation overlay, `IdleController` owns chrome auto-hide, and `input/*` recognizers turn keyboard, wheel, and touch gestures into navigation commands.
- Viewer thumbnails render lazily as they approach the filmstrip viewport instead of building every page during startup.

## 6. Tests

Tests are contract-oriented and compact:

- `tests/integration/authoring-contract.test.ts` — schema roundtrip, theme references, style patches, Container, authoring functions, IDs, animation, diagnostics, and fresh project evaluation.
- `tests/integration/creative-features.test.ts` — picture clips, boolean shapes (all operations and diagnostics), radial gradients, patterns, glow, and bound connectors.
- `tests/integration/native-shapes.test.ts` — preset geometry, adjustments, custom paths, and text rectangles.
- `tests/integration/native-lists.test.ts` — logical paragraphs, native bullets/numbering, restarts, and OMML.
- `tests/integration/native-charts.test.ts` — palettes, text roles, ChartML/ChartEx, workbooks, hierarchy, and determinism.
- `tests/integration/native-svg.test.ts` — SVG-only media parts, `asvg:svgBlip`, content types, and capability reporting.
- `tests/integration/font-api.test.ts` and `font-embedding.test.ts` — canonical fonts, local metadata, and embedding modes.
- `tests/integration/cli.test.ts` — deterministic builds, invalid no-write behavior, packaged CLI, resources, and offline builds.
- `tests/integration/cli-lifecycle.test.ts` — version metadata, Release checks, and Skill install/status/uninstall behavior.
- `tests/integration/scene-web.test.ts` — browser projection of preset shapes, text, equations, charts, tables, pictures, connectors, gradients, patterns, and glow.
- `tests/integration/gallery-build.test.ts` — Scene Bundle, resource, PPTX, manifest, and static-server contracts.
- `tests/unit/contracts/presets.test.ts` — preset evaluation at frame size (paths, text rect, sites), side matching, and non-zero winding boolean.
- `tests/unit/contracts/motion.test.ts` — motion effect registry, parameter validation, timeline scheduler, and path presets.
- `tests/integration/motion-pptx.test.ts` — object animation preset metadata, behavior XML, timing options, and animation diagnostics.
- `tests/integration/transition-pptx.test.ts` — classic transitions, Morph `mc:AlternateContent` output, and transition diagnostics.
- `tests/unit/**` — fonts, formula conversion, project assets, and compiler units.

Avoid micro-tests for every field and large snapshots. Prefer behavior assertions
and stable diagnostic codes. Do not add tests that launch a browser.

## 7. Verification

### Automated gates

`npm run check` verifies:

- strict TypeScript checking across packages and tests;
- CLI bundle build;
- serializable schema and JSON roundtrip;
- theme references, style patches, Container layout, and authoring functions;
- native lists, OMML, ChartML/ChartEx parts, workbooks, shapes, pictures, connectors, and fonts;
- deterministic CLI builds, atomic no-write behavior, resources, offline operation,
  version metadata, and Skill lifecycle commands.

Automated tests do not open desktop PowerPoint. XML assertions do not prove how a
particular PowerPoint build lays out or rasterizes a file.

### Manual render check

`faslide render <deck>` renders per-page PNGs through
scene-web in headless Chrome/Edge/Chromium. Inspect the PNGs one page at a time in
order. The renderer reports `PREVIEW_APPROXIMATION` warnings for pages using glow or
pattern fills; those previews approximate native DrawingML output.

### Native PPTX structure

Integration tests generate real `.pptx` packages and inspect ZIP parts and XML:

- one `<a:p>` per logical paragraph;
- native `buAutoNum`, `buChar`, indentation, and `startAt`;
- ChartML/ChartEx parts and embedded `.xlsx` workbooks;
- OMML in display and mixed paragraphs;
- preset `a:prstGeom` and custom `a:custGeom`;
- native connector `bentConnector3`/`curvedConnector3` with `stCxn`/`endCxn` bindings;
- radial gradients, `a:pattFill`, and `a:glow`;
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
- tables with merged cells, wrapped rows, dark headers, and borders;
- connector re-routing when bound shapes move;
- glow and pattern fills versus the browser preview.

On Windows, `scripts/verify-pptx.ps1` can open PowerPoint via COM and export slide
PNGs. Confirm no user PowerPoint process is open first; never force-close user
documents.

### Known capability constraints

- Waterfall is a stacked-column approximation.
- Treemap and sunburst target modern desktop PowerPoint.
- Whole-table/chart opacity and ineligible group opacity diagnose instead of silently degrading.
- `fontEmbedding` is authored per presentation: `subset` by default, `full`, or explicit `none`.
- Browser preview approximates glow (SVG blur/merge), pattern fills (8×8 tile), and
  elbow/curved connector routes (single bend/curve); PowerPoint is the reference.

## 8. Release checklist

For a release candidate:

```powershell
npm run check
npm run check:gallery
npm run package:runtime
```

Before publishing a `vX.Y.Z` tag, verify independently:

- the tag version matches `package.json.version` and the Skill frontmatter;
- the GitHub Release notes list the release's features and breaking changes;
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

- Public docs, SKILL references, and diagnostics are English; `README.zh-CN.md` is the Chinese landing page.
- Authoring geometry uses `frame`; direct Container children use `size`.
- Authoring and IR geometry use logical pixels; animation time uses milliseconds.
- Chart specs are discriminated by data family; scatter/bubble do not use categories.
- Instant animations forbid duration; motion paths use pixel offsets.
- Writer code must not resolve themes, re-layout, or silently degrade authoring features.
- Temp files use `os.tmpdir()` with `mkdtemp(join(tmpdir(), "faslide-<purpose>-"))` and are
  cleaned up in `finally` / `afterAll`; persistent caches live under `~/.faslide`; build
  outputs go to explicit output directories. Never create a project-local `tmp/` or rely
  on fixed/pid-only temp names.
- Keep README, architecture docs, tests, and implementation consistent.
- Run `npm run check` before commits.
- For authoring changes, verify a real SDK export and inspect target PowerPoint output when native rendering behavior is in scope.

## 10. Documentation rules

- One canonical home per fact:
  - install and first deck → `docs/getting-started.md`;
  - package graph, invariants, and naming → `docs/architecture.md`;
  - setup, tests, CI, release, generated files → `docs/development.md`;
  - API → `skill/faslide/references/api.md`;
  - copyable code → `skill/faslide/references/recipes.md`;
  - design judgment → `skill/faslide/references/design.md`;
  - process → `skill/faslide/SKILL.md`.
- Other documents link instead of repeating.
- Put format support in capability tables.
- Use positive, intent-based authoring guidance.
- Keep validation details in API and Development.
- Extend existing tables and routes before adding new prose.
- Record user-visible changes and breaking changes in the GitHub Release notes for each version.
