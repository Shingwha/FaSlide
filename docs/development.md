# FaSlide Development Guide

## 1. Setup and commands

Requirements: Node.js >= 22 and npm. Toolchain and test code live in this repository; deck authors only need the installed CLI (see [Getting Started](getting-started.md)).

```powershell
npm ci
```

Common commands:

| Command | Purpose |
|---|---|
| `npm run typecheck` | Strict TypeScript check across packages and tests. |
| `npm test` | Build the CLI bundle, then run the full Vitest suite. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run check` | `typecheck` + `test`. |
| `npm run build:cli` | Bundle the CLI and prebuilt browser runtime. |
| `npm run package:runtime` | Build a platform runtime ZIP under `dist/release/`. |
| `npm run gallery:build` | Build the static gallery into `dist/gallery`. |
| `npm run gallery:dev` | Build and serve the gallery locally. |
| `npm run gallery:check` | Validate the built gallery. |
| `npm run check:gallery` | `gallery:build` + `gallery:check`. |
| `npm run parity -- <deck.ts>` | Optional Windows + desktop PowerPoint render/pixel comparison. |

The complete script list is `package.json`.

## 2. Repository map

- `packages/` — runtime packages; responsibilities are listed in [Architecture §2](architecture.md#2-packages). Dependency edges are declared in each `packages/*/package.json`.
- `apps/gallery/` — browser gallery and read-only viewer; `packages/gallery/` is the static-site builder.
- `examples/gallery/` — showcase decks, one deck per folder with a `gallery.json`.
- `skill/faslide/` — the shipped authoring Skill and its references.
- `tests/` — contract, integration, and unit tests; `tests/fixtures/` holds sample decks.
- `scripts/` — build, package, gallery, preset-generation, and verification tools.
- `docs/` — contributor documentation; `docs/rfcs/` contains design drafts that are not part of the public documentation.

## 3. Conventions

### Authoring API and public values

- Keep one canonical data shape per concept; shared primitives live in `@faslide/contracts`.
- Builders return plain serializable objects. Do not add hidden symbol brands or function registries to public values.
- Theme references use `{ $theme, $path }`. A style value is a named style reference (replaces inherited typography) or a patch object (omits/overrides fields, optionally with `base`). Do not describe all styles as patches.
- Use CSS/SVG property names where they map cleanly; use PowerPoint object names for document and native-object concepts. `style` owns an object's appearance, `textStyle` owns typography, and `textAlign` accepts `left`, `center`, or `right`.
- `Container` is the only layout node. Ordinary synchronous TypeScript functions are the only reuse and automation layer.
- `undefined` inherits; `"none"` clears supported values. Invalid or unsupported input produces structured diagnostics.
- Breaking changes do not get compatibility shims in 0.x; record them in the GitHub Release notes.

### Compiler and Scene

- Normalize authoring input once; lower values that depend on resolved inputs (connector anchors, boolean operands) into IR here. Keep normalized document, resolved values, and Scene separate.
- Centralize defaults, role materialization, and paint/shadow/glow resolution (`compiler/src/resolve/values.ts`). Validate capability constraints instead of silently dropping fields.
- Do not pass authoring handles into the PPTX writer. Renderers consume resolved Scene values (including connector `route`) and never re-derive routing or preset geometry.
- Keep compilation deterministic for identical source, assets, and fonts.
- Writer code must not resolve themes, re-layout, or silently degrade authoring features.

### Repository

- Authoring geometry uses `frame`; direct Container children use `size`. Authoring and IR geometry use logical pixels; animation time uses milliseconds. Chart specs are discriminated by data family.
- Temp files use `os.tmpdir()` with `mkdtemp(join(tmpdir(), "faslide-<purpose>-"))` and are cleaned up in `finally` / `afterAll`. Persistent caches live under `~/.faslide`; build outputs go to explicit output directories. Never create a project-local `tmp/` or rely on fixed/pid-only temp names.
- Keep README, architecture docs, tests, and implementation consistent.
- Run `npm run check` before commits. For authoring changes, verify a real SDK export and inspect target PowerPoint output when native rendering behavior is in scope.

## 4. Tests and verification

Tests live in `tests/integration/` (full pipeline/compiler/CLI/PPTX behavior) and `tests/unit/` (contracts, scene-web, gallery, render, and compiler units). Prefer behavior assertions and stable diagnostic codes over field-by-field micro-tests or large snapshots. Do not add tests that launch a browser.

`npm run check` verifies strict TypeScript, the CLI bundle, and the Vitest suite. Integration tests cover authoring contracts, theme/style resolution, diagnostics, native lists/OMML, ChartML/ChartEx workbooks, shapes/pictures/connectors, fonts, CLI no-write behavior, Skill lifecycle, scene-web projection, and gallery output.

Automated tests do not open desktop PowerPoint. XML assertions do not prove how a particular PowerPoint build lays out or rasterizes a file.

### Manual render check

`faslide render <deck>` renders per-page PNGs through scene-web in headless Chrome/Edge/Chromium. Inspect the PNGs one page at a time in order. `PREVIEW_APPROXIMATION` marks registered preview approximations; the canonical list and fidelity rules live in [API §12](../skill/faslide/references/api.md#12-build-diagnostics-and-preview-fidelity). The exported PPTX is the reference for those features.

### Manual PowerPoint checks

Use desktop PowerPoint for behavior only the target application proves. Build a presentation with a numbered item wrapping across native lines, nested bullets, numbered runs restarted at non-1 and at 1, and an ordinary paragraph between runs; confirm numbering, hanging indents, bullet glyphs, and OMML display/editability. Also review text wrapping and embedded fonts, native chart rendering/editing (especially combo, waterfall, and ChartEx), complex equations and animation playback, merged-cell tables, bound-connector re-routing, and glow/pattern fills versus preview.

On Windows, `scripts/verify-pptx.ps1` can open PowerPoint via COM and export slide PNGs. Confirm no user PowerPoint process is open first; never force-close user documents.

Known constraints: waterfall is a stacked-column approximation; treemap/sunburst target modern desktop PowerPoint; whole-table/chart opacity and ineligible group opacity diagnose; `fontEmbedding` defaults to `subset`. The preview-approximation registry lives in `contracts/src/powerpoint/fidelity.ts` and is documented in API §12.

## 5. Build, packaging, and release

### CLI and runtime packaging

- `scripts/build-cli.mjs` bundles the CLI and its runtime dependencies and writes `dist/cli/render-runtime.json` (the prebundled scene-web browser app).
- `@faslide/render` reads `render-runtime.json` beside the CLI entry; in development and tests it bundles `browser-app.ts` with esbuild on demand.
- `scripts/package-runtime.ts` ships `bin/faslide.mjs`, `bin/render-runtime.json`, production dependencies, the shipped SDK/Core sources, fonts registry and licenses, the bundled Skill, `VERSION.json`, README, and third-party notices in the platform runtime ZIP. Node itself and font binaries are not included.
- Each project compile bundles the entry module graph into a fresh temporary ESM file. Packaged runtimes map public SDK imports to shipped source files.
- `package.json.version` is the release version; `SKILL.md` frontmatter and the generated `VERSION.json` must match it. Every release bumps the version, including documentation-only Skill changes; never reuse a published tag.
- `.github/workflows/release.yml` builds Windows, Linux, and macOS runtimes when a `v*` tag is pushed. Public Releases contain platform runtime ZIPs and `SHA256SUMS`; GitHub's source archives are sufficient. GitHub Pages deployment is separate.
- Builds never download fonts implicitly; gallery builds opt into font downloads.

### Generated artifacts

- `packages/contracts/src/presets/data.generated.ts` — single preset-shape dataset (adjustments, guides, text rects, connection sites, paths). Regenerate with `node scripts/gen-preset-shapes.mjs <preset-geometry.data.js> <presetShapeDefinitions.xml> packages/contracts/src/presets/data.generated.ts`. The data file comes from open-pptd `packages/model/preset-geometry.data.js`; the XML is `presetShapeDefinitions.xml` from ECMA-376 Part 1 5th ed. (`OfficeOpenXML-DrawingMLGeometries.zip`).
- `dist/cli/render-runtime.json` — generated by `npm run build:cli`.
- `dist/gallery/**` — generated by `npm run gallery:build`.
- Gallery example `.pptx` outputs and `render/` directories are gitignored.

### CI gates

- Pages (`.github/workflows/pages.yml`) runs `npm run check` and `npm run check:gallery`.
- Release (`.github/workflows/release.yml`) runs `npm run typecheck`, `npm test`, and `npm run package:runtime` on all three platforms. Before tagging, still run `npm run check:gallery` and `npm run package:runtime` locally.
- `render` is not part of CI: it needs a local browser and cached fonts. Do not add browser-dependent tests to Vitest; verify rendering locally with `faslide render` or the gallery.
- CLI commands are documented only in [Getting Started](getting-started.md); do not duplicate the command surface here.

### Gallery

- `packages/gallery` is an independent static-site builder; the CLI has no gallery commands. `apps/gallery` contains the browser gallery and read-only viewer; viewer internals live under `apps/gallery/src/viewer/`.
- `examples/gallery/<id>/gallery.json` controls title, description, tags, kind, and `publishedAt` (YYYY-MM-DD). Keep tags concise: two or three keywords, ordered subject → technique → style; omit `Native`, aspect ratios, and anything covered by `kind` or the title.
- `npm run gallery:build` writes `dist/gallery`, including lightweight `cover.json`, full `scene.json`, subset fonts, resources, viewer pages, and prebuilt PPTX downloads. The manifest lists examples newest first by `publishedAt`.
- `npm run gallery:dev` builds and serves locally; pass `-- --production` to exercise production cache headers. Automated browser E2E is not part of the default toolchain.
- Development serving uses `Cache-Control: no-store`. Production serving uses `no-cache` for HTML, manifest, and Scene JSON, and immutable long caching for content-hashed assets.
- Font bytes are cached by the browser via the Cache API, keyed by content-hashed font URLs; dev `no-store` responses bypass persistent caching. Cover and Scene JSON use ordinary browser HTTP caching (`cache: "default"`), not the Cache API, and have no manifest content-hash cache key.

### Release checklist

For a release candidate:

```powershell
npm run check
npm run check:gallery
npm run package:runtime
```

Before publishing a `vX.Y.Z` tag, verify independently:

- the tag version matches `package.json.version` and the Skill frontmatter;
- GitHub Release notes list the release's features and breaking changes, including migration steps when APIs or `schemaVersion` change;
- the Release workflow builds all supported platform assets; `SHA256SUMS` matches every uploaded runtime ZIP;
- a clean install can run `faslide --version` and `faslide --help`;
- `faslide update check --json` reports CLI and Skill status with a cached/offline fallback;
- `fonts list` and `icons list` print canonical one-per-line names; `shapes list` prints grouped English descriptions;
- `faslide render` writes per-page PNGs through headless Chrome/Edge and leaves no HTML artifacts;
- an external self-contained project builds through the installed CLI;
- `faslide skill install` atomically installs or updates the Skill, and `status` reports current/outdated/newer/modified states;
- `faslide skill uninstall` previews by default and removes only the selected Skill after `--yes`;
- the repository uninstall scripts (`uninstall.ps1 -DryRun`, `uninstall.sh --dry-run`) preserve files.

## 6. Documentation rules

- One canonical home per fact:
  - landing, features, install entry, documentation map → `README.md` / `README.zh-CN.md`;
  - Node requirement, install/update/uninstall, first deck, CLI commands and defaults → `docs/getting-started.md`;
  - workflow, project layout and delivery gates → `skill/faslide/SKILL.md`;
  - API types, defaults, semantics, diagnostics and preview fidelity → `skill/faslide/references/api.md`;
  - copyable code → `skill/faslide/references/recipes.md`;
  - design judgment, visual languages and the pre-delivery review → `skill/faslide/references/design.md`;
  - package graph, kernel invariants, naming and source map → `docs/architecture.md`;
  - contributor setup, tests, CI, packaging, release, gallery and these rules → `docs/development.md`.
- The installed Skill ships only `skill/faslide/**`; process and layout cannot live only in `docs/`.
- Other documents link instead of repeating. Keep `README.md` and `README.zh-CN.md` structurally in sync when editing either.
- Code examples in API and recipe docs use neutral, self-contained placeholder copy. Never paste feedback, customer material, research claims, or gallery content into them; label illustrative numbers or sources explicitly as illustrative data.
- Public docs, SKILL references and diagnostics are English; `README.zh-CN.md` is the Chinese landing page. Drafts under `docs/rfcs/` are internal design notes, may be Chinese, are not part of the public documentation, and must carry a clear draft/not-implemented status.
- Put format support in capability tables; keep validation details in API and Development; extend existing tables and routes before adding prose.
- Record user-visible changes and breaking changes in the GitHub Release notes. Migration summaries belong in Release notes rather than a separate shipped migration guide.
