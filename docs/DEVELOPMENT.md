# FaSlide Development Guide

> Contributor guide. Authors use [SKILL.md](../skill/faslide/SKILL.md); the interfaces below are internal packages and build tooling.

## 1. Setup and commands

Requirements: Node.js >= 22 and npm.

```powershell
npm ci                  # install exactly the locked dependencies
npm run typecheck       # strict TypeScript across packages and tests, including unused-symbol checks
npm run build:cli       # esbuild -> dist/cli/faslide.mjs
npm test                # build CLI, then run Vitest
npm run test:watch      # Vitest watch mode
npm run check           # typecheck + full test gate (builds CLI)
npm run package:runtime # runtime archive for current OS/arch and SHA256SUMS
npm run package:release # source + prebuilt CLI archive
```

`dist/`, `tmp/`, `projects/`, `.faslide/`, `node_modules/`, and local `specs/` are generated or local state and are ignored by git.

## 2. Packages and dependency graph

```text
sdk -> core (shared internal contracts and core types)
compiler -> sdk + core + fonts + esbuild (project module loading)
pptx -> core Scene contract + fonts
cli -> compiler + core + fonts + pptx (+ internal SDK resource definitions)
```

- **`packages/sdk/src`** — public authoring contract. `theme.ts` declares theme types and `defineTheme`; `authoring.ts` declares node/deck input types and pure builders; `icons-api.ts` builds native outline icon paths; `index.ts` is the narrow public barrel. `theme-defaults.ts` holds non-public symbols and the single defaults table shared with the compiler. `icon-library.ts` is generated catalog data; `presets.ts` re-exports the core preset catalog.
- **`packages/core/src`** — shared internal contracts: `types.ts` (resolved Theme, authoring intermediate DocNode, Scene, logical paragraph/list metadata, motion), `units.ts`, `diagnostics.ts`, `charts.ts`, `theme/` (color resolution/derivation, font metadata from registry, token defaults), `zip.ts`, `mathml/`. `preset-shapes.generated.ts` is generated compact metadata for the 177 official non-connector presets, including adjustment keys/defaults and textRect guide formulas; `preset-shapes.ts` resolves effective text rectangles. Regenerate the data with `node scripts/gen-preset-shapes.mjs <open-pptd preset-geometry.data.js> <presetShapeDefinitions.xml> packages/core/src/preset-shapes.generated.ts`. It is not a public authoring surface.
- **`packages/compiler/src`** — `index.ts` public compiler barrel; `compile.ts` compile kernel; `authoring/theme.ts` the only theme materializer and value resolvers; `authoring/normalize.ts` one-pass leaf/children validation and normalization; `layout/{text,table,compose}.ts`; `charts/{resolve,chartex}.ts`; `formula/`; `motion.ts`; `project/{load,assets,index}.ts`; `walk.ts` shared traversal.
+ **`packages/compiler/src`** — `index.ts` public compiler barrel; `compile.ts` compile kernel; `authoring/theme.ts` the only theme materializer and value resolvers; `authoring/normalize.ts` one-pass leaf/children validation and normalization; `layout/{text,table,compose,shape}.ts`; `charts/{resolve,chartex}.ts`; `formula/`; `motion.ts`; `project/{load,assets,index}.ts`; `walk.ts` shared traversal.
- **`packages/pptx/src`** — native OOXML writer. `xml.ts` holds XML/color helpers; `slide.ts`/`draw.ts`/`parts.ts` write slides/shapes/package; `text.ts` writes logical paragraphs, native lists and OMML; `table.ts` writes native tables; `charts/` owns ChartML/ChartEx frames, styles, workbooks; `motion.ts` writes native timing. It reads Scene and resources only and does not import compiler or SDK authoring values.
- **`packages/fonts/src`** — font parsing/shaping, canonical registry/cache/download, TrueType subsetting, MTX/EOT encoding, and OTF embedding.
- **`packages/cli/src`** — bundled executable entry. `bin.ts` registers runtime loaders/hooks and skill installation; `cli.ts` owns `build`, resource `list`/`fetch`, and shapes listing. `compileProject(entry)` is the project pipeline; `compileDeck(source)` is in-memory authoring.

There is no bundled component package or runtime component registry. Project-local functions are ordinary authored TypeScript and require no engine ownership.

## 3. API and normalization rules for contributors

- Keep one public data shape per concept. Public authoring inputs contain plain values and opaque handles, not internal discriminants. Internal brands/symbols live in `packages/sdk/src/theme-defaults.ts`.
- SDK builders construct values and preserve unknown runtime keys for compiler diagnostics. They do not fill style defaults, flatten children, assign IDs, or normalize theme config.
- The compiler normalizes once. Its output Scene contains resolved actual hex colors, concrete font roles/families, numeric geometry/insets, complete text roles, normalized table cells and chart specs. Exporters consume only that resolved representation.
- Theme materialization is the only place defaults are injected into complete theme text/chart roles. Local plain text styles stay explicit-only patches. `undefined` inherits; clearable paints use `null`. Preserve these distinctions in every new feature.
- New options belong in the document schema, theme normalization, relevant resolver, Scene contract and writer, with diagnostics for unsupported combinations. There is no silent drop/clamp path. New diagnostic messages and public documentation are English.
- Table style state is grouped under `header`, `body`, `border`, and `cellPadding`. `stripeRows` is false unless true. Cell style patches an inherited header/body text role. Keep layout/writer tests meaningful when changing table behavior.
- Chart styles resolve complete title/label/axis/legend roles. Native chart output consumes role font families, sizes, colors, grid color, and independent legend color. Preserve deterministic chart parts/workbook generation.
- Native paragraph output is one `<a:p>` per logical paragraph. Visual measurement lines never become paragraphs or hard breaks. Logical runs include wrap-boundary whitespace; font collection traverses them. Native list numbering state is computed per text body.
- Motion and opacity are strict capabilities: unsupported targets/containers diagnose, and ordinary groups apply authored opacity. Do not add fallback branches that make invalid input export silently.

## 4. CLI, project loading, and runtime packaging

- `scripts/build-cli.mjs` bundles `packages/cli/src/bin.ts` with esbuild and externalizes `esbuild`, `fontkit`, `harfbuzzjs`, `tsx`, `tsx/*`.
- Each project compile bundles the entry module graph into a fresh temporary ESM file with esbuild, then imports it. Edits to imported pages/functions are evaluated on the next compile. Assets resolve from the original entry directory.
- In the packaged CLI (`__FASLIDE_BUNDLE__`), Node resolve hooks map `@faslide/sdk`, `@faslide/sdk/icons`, `@faslide/core`, `@faslide/core/zip`, `@faslide/core/mathml` to source files shipped in the runtime. Project modules import those bare names. `loadDeckEntry` recognizes a valid deck by the shared author brand.
- `scripts/package-runtime.ts` stages `bin/faslide.mjs`, production runtime dependencies, `packages/{core,sdk}` sources/manifests, bundled skill, font registry/license, and root docs into `dist/runtime-stage`, then writes `dist/release/faslide-runtime-<platform>-<arch>.zip` and updates `SHA256SUMS`.
- CLI surface is intentionally small: `build`, `fonts list|fetch`, `icons list|fetch`, `shapes list`, `skill install`, and `--help`. Lists are read-only one canonical name per line. Fetch requires explicit names and is idempotent for available resources. Build is offline and reads local font cache. Shapes are bundled native definitions and require no fetch.

## 5. Tests

`npm test` builds the CLI then runs Vitest over `tests/unit/**/*.test.ts` and `tests/integration/**/*.test.ts`. `npm run check` adds strict typecheck. Direct Vitest runs are appropriate for iteration after `npm run build:cli`, because the packaged-CLI test uses the built artifact.

Tests describe product contracts rather than snapshots. Prefer behavior assertions and stable diagnostic codes. Keep the suite compact and high-value; avoid micro-tests for equivalent branches or large golden files.

- **`tests/unit`**
  - `compiler/formula/formula.test.ts` — LaTeX→MathML→OMML lowering and inline metrics.
  - `compiler/project/assets.test.ts` — project image/font path confinement and asset loading.
  - `fonts/embed.test.ts`, `library.test.ts`, `registry.test.ts`, `shaper.test.ts` — fsType policy, TrueType subsetting/MTX/EOT payloads, full OTF handling, registry/cache/download resolution, canonical metadata, and real HarfBuzz shaping/outlines using injected tiny fonts and temporary homes.
- **`tests/integration`**
  - `authoring-contract.test.ts` — plain value equivalence, complete roles versus explicit-only patches, grouped table styles/cell cascade, ordinary function components/children/IDs/motion, strict diagnostics, and fresh multi-file project evaluation.
  - `native-lists.test.ts` — logical runs versus visual measurement lines, native bullet/number XML, indentation, restarts, `startAt` rules, OMML in mixed content, and invalid metadata diagnostics.
  - `native-charts.test.ts` — theme/local palettes, explicit series colors, resolved chart role fonts/colors/legend, circular and waterfall labels, native ChartEx parts/workbooks, hierarchy rollup, determinism, and malformed data.
  - `font-embedding.test.ts` — deck-level `fontEmbedding` modes, used-face filtering, and native font parts.
  - `cli.test.ts` — file/directory deterministic builds, invalid-content no-write behavior, packaged CLI execution, canonical lists, explicit idempotent fetch, and offline cold-build failure.
  - `font-api.test.ts` — canonical family validation, handle-only raw font usage outside themes, and local family metadata derived from font bytes.
- **`tests/support`** holds in-memory tiny font generators, compiler deck helpers, isolated font-cache setup, and the documented miniature OTF fixture.
- **`tests/fixtures/projects`** contains the multi-file project and intentional-overflow project.

Automated checks do not replace visual review in desktop PowerPoint.

## 6. Fonts

- `assets/fonts/registry.json` is the source of truth for library font metadata and OS-only references. Core derives canonical metadata from it. No font binaries ship. The public family name is `family`; registry keys/aliases are lookup/display metadata and are not accepted by authoring or fetch.
- Cache path: `$FASLIDE_HOME/assets/fonts` or `~/.faslide/assets/fonts`. `faslide fonts list` is read-only. `faslide fonts fetch <family...>` explicitly populates cache and is idempotent. `build` never downloads.
- Theme font values are exact canonical family strings or project-local single-field `{ file }` TTF/OTF relative to the deck root. Local family names come from font bytes. Node/local text `font` values are handles to theme roles. Custom files follow project path confinement and the same embedding pipeline.
- `fontEmbedding: "none" | "subset" | "full"` is authored in `defineDeck` and defaults to `"subset"`. Compiler passes it in Scene; CLI follows the declaration without override flags. `"subset"` embeds used-glyph subsets of faces used by Scene text/charts; `"full"` embeds complete used faces; `"none"` disables embedding explicitly.
- TrueType/glyf faces write MicroType Express (MTX) compressed EOT: `Flags=0x5` for subset or `0x4` for full, payload version `0x03`. `mtx.ts` is a pure TypeScript encoder for CTF glyph/CVT/HDMX blocks and an adaptive Huffman/LZCOMP container adapted from sfntly's Apache-2.0 tools.
- CFF/OTF faces use uncompressed EOT (`Flags=0x0`); target-device PowerPoint acceptance remains a manual check. Variable fonts/TTC are unsupported. Large CJK `full` embedding is CPU-intensive; `subset` is the usual delivery mode.

## 7. Working conventions

- Write public docs, SKILL references, and new diagnostic messages in English, present tense, describing the current contract directly.
- Use `npm ci` to verify `package-lock.json` matches manifests; update the lockfile when dependencies change.
- Keep CLI help, authoring skill, README, architecture, tests, and implementation consistent in one change.
- Run `npm run check` before commits. For authoring changes, also verify a real SDK export and, when native list or render behavior is in scope, inspect the target PowerPoint output.
