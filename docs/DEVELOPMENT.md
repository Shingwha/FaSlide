# FaSlide Development Guide

> Contributor guide. Authors should use [SKILL.md](../skill/faslide/SKILL.md); the interfaces below are internal packages and build tooling.

## 1. Setup and commands

Requirements: Node.js >= 22 and npm.

```powershell
npm install
npm run typecheck       # strict TS across packages and tests, including unused-symbol checks
npm run build:cli       # esbuild -> dist/cli/faslide.mjs
npm test                # build CLI, then Vitest (unit + integration)
npm run test:watch      # Vitest watch mode
npm run check           # typecheck + full test gate (builds CLI)
npm run package:runtime # runtime archive for current OS/arch
npm run package:release # source + prebuilt CLI archive
```

`dist/`, `tmp/`, `projects/`, `.faslide/`, `node_modules/` are generated or local state.

## 2. Architecture and package ownership

```text
sdk -> core (shared contracts and value helpers)
compiler -> sdk + core + fonts + esbuild (module graph loading)
pptx -> core Scene contract + fonts
components -> sdk
cli -> compiler + core + fonts + pptx
```

- `packages/sdk/src/{theme,authoring,presets,icons-api}.ts` implement the public contract. `theme-defaults.ts` is the single internal default table shared with the compiler. Author values stay separate from internal normalized/compiler types.
- `packages/core/src/{units,diagnostics,types,charts,theme}` holds shared contracts: resolved Theme/Scene shapes, color resolution/math, font metadata derived from the font registry, and chart helpers shared by resolution and export. `@faslide/core/mathml` exposes the shared MathML XML parser/escape helpers.
- `packages/compiler/src/index.ts` is a narrow public barrel. `compile.ts` owns the compile kernel; `authoring/{normalize,theme}.ts` normalize DeckSpec and materialize themes; `layout/`, `charts/`, `formula/`, `motion.ts` produce Scene semantics; `project/` loads code, assets and invokes the pipeline; `walk.ts` centralizes document traversal.
- `packages/compiler/src/authoring/theme.ts` is the only theme materializer: SDK values carry intent and references; compiler fills neutral defaults, derives semantic defaults, resolves styles and validates references.
- `packages/pptx/src/` writes native PPTX. `xml.ts` is the single XML/color helper for both slides and charts. `charts/` owns ChartML/ChartEx frames, styles and workbooks; `formula/` lowers shared MathML to OMML. It depends only on shared Scene contracts and fonts.
- `packages/components` provides optional higher-level helpers built only on public SDK.
- `packages/fonts` owns parsing/shaping, registry-driven cache/download, TrueType subsetting and EOT/MTX writing.
- `packages/cli` is the bundled executable entry (`build`, `fonts`, `skill install`, help). `compileProject(entry)` is the single project pipeline and `compileDeck(source)` is the in-memory authoring entry. `loadDeckEntry` bundles the entry module graph fresh on each call with esbuild.

## 3. CLI and runtime

- `scripts/build-cli.mjs` bundles `packages/cli/src/bin.ts` and externalizes `esbuild`, `fontkit`, `harfbuzzjs`, `tsx`, `tsx/*`. In packaged mode (`__FASLIDE_BUNDLE__`) the CLI registers tsx and Node resolve hooks mapping `@faslide/sdk`, `@faslide/sdk/icons`, `@faslide/core`, `@faslide/core/zip`, `@faslide/core/mathml`, `@faslide/components` to shipped package sources.
- The runtime archive ships `packages/{core,sdk,components}/src` and manifests, the bundled CLI, Skill, font registry and docs. Root dependencies include `esbuild` because project modules are bundled at runtime.
- User module imports are bundled into a fresh temporary ESM file by esbuild (`compiler/src/project/load.ts`). In packaged mode SDK/components stay external and resolve through runtime hooks; in source/tests they bundle from the workspace. Assets resolve from the original project root.
- CLI commands: `build`, `fonts`, `skill install`, `--help`. `build` accepts an entry file or project directory with `deck.ts`; font listing is read-only and naming fonts prewarms the local cache.

## 4. Tests

`npm test` is the normal entry: it builds the CLI, then runs Vitest over `tests/unit/**/*.test.ts` and `tests/integration/**/*.test.ts`. `npm run check` adds strict typechecking. Direct `vitest` runs are for iteration after `npm run build:cli`, because the packaged-CLI test uses the built artifact.

Tests describe product contracts, not implementation snapshots. Prefer behavioral assertions and stable diagnostic codes over exact export lists, registry counts, localized messages, byte-size thresholds or line-by-line XML templates. One scenario covers one meaningful flow; do not add a micro-test for every equivalent branch. Choose the lowest layer that can verify the behavior:

- `tests/unit` is fast and in-memory. It covers LaTeX→MathML→OMML lowering and inline metrics, project asset path confinement, and the font engine: real HarfBuzz shaping and SVG outlines, TrueType subset/MTX embedding and fsType policy, full OTF embedding, plus font registry/cache/download resolution with injected temp homes and fake fetch.
- `tests/integration` exercises compilation, native export, files and the built CLI:
  - `authoring-contract.test.ts` — theme/style resolution, text precedence, explicit component props, optional-modifier elision, diagnostics, classic chart families, formulas/tables/groups, table styles and fresh project module evaluation.
  - `native-charts.test.ts` — palette projection, circular and waterfall labels, native ChartEx parts and hierarchy workbooks, rollup and malformed hierarchy diagnostics, deterministic export.
  - `font-embedding.test.ts` — deck-level `fontEmbedding` policy, used-face filtering and native font parts.
  - `cli.test.ts` — directory/entry deterministic builds, invalid-content no-write behavior and the packaged CLI.
- `tests/support` holds shared in-memory font generators, the documented miniature OTF fixture, compiler deck helpers and the isolated font-cache helper. Integration tests inject tiny fonts or seed a temporary `FASLIDE_HOME`; they do not depend on the developer's real font cache or network.
- `tests/fixtures/projects` contains the multi-file and intentional-overflow projects used by the CLI and project compilation tests.

Automated checks do not replace visual review in desktop PowerPoint.

## 5. Fonts

- `assets/fonts/registry.json` is the single source of truth for on-demand registered fonts and OS-only references. Core derives built-in font metadata from it; no font binaries ship.
- Cache: `$FASLIDE_HOME/assets/fonts` or `~/.faslide/assets/fonts`. `faslide fonts` is read-only; `faslide fonts <name...>` warms the cache. Cold-cache builds may fetch fonts, so preload before offline work.
- Theme font values accept registered names/keys/files or project-local `{file}` TTF/OTF relative to project root. Custom files follow project boundary rules and embed through the same subset/EOT/OTF pipeline.
- Embedding policy lives in `deck.ts`: `defineDeck({ fontEmbedding: "none" | "subset" | "full" })`, default `"subset"`. Compiler carries it in Scene; CLI exports follow that declaration with no override flags. Default `"subset"` embeds used-glyph subsets of only the faces actually used by Scene text/charts; `"none"` disables embedding explicitly, and `"full"` embeds complete used faces.
- TrueType/glyf faces are written with **MicroType Express (MTX) compressed EOT**: `Flags=0x5` (MTX + subset) or `Flags=0x4` (MTX full), payload version byte `0x03`. `packages/fonts/src/mtx.ts` is a pure TypeScript encoder (CTF glyph/CVT/HDMX blocks + adaptive Huffman/LZCOMP container) adapted from sfntly's Apache-2.0 reference tools.
- CFF/OTF faces (`font.def.format === "otf"`, e.g. xiaowei) use uncompressed EOT (`Flags=0x0`) and are not reliably adopted by PowerPoint. Variable fonts/TTC are unsupported. Large CJK `full` embedding is CPU-intensive because LZCOMP runs over the whole font; `subset` is the default and recommended delivery mode.

## 6. Runtime and release

`npm run package:runtime` stages `bin/faslide.mjs`, production node_modules, package SDK/core/components sources, Skill, font registry/license and docs, then writes `dist/release/faslide-runtime-<platform>-<arch>.zip` and SHA256SUMS. Installers install the CLI runtime. `faslide skill install` copies the bundled Skill atomically. Do not push, tag, publish or create releases unless requested.

## 7. Working conventions

- Write docs and comments in the present tense, describing current behavior directly.
- Use `npm ci` to verify `package-lock.json` matches manifests; update the lockfile whenever dependencies change.
- Keep CLI help, Skill docs, README and implementation consistent in the same change.
