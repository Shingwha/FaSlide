# FaSlide Development Guide

> Contributor guide. Authors should use [SKILL.md](../skill/faslide/SKILL.md); the interfaces below are internal packages and build tooling.

## 1. Setup and commands

Requirements: Node.js >= 22 and npm. Real Chrome smoke supports `CHROME_PATH`.

```powershell
npm install
npm run typecheck       # strict TS across packages/apps/tests
npm run build:cli       # esbuild -> dist/cli/faslide.mjs
npm run build:studio    # Studio frontend -> apps/studio/dist
npm test                # build Studio + CLI, then Vitest (unit + integration)
npm run check           # typecheck + full test gate (builds Studio and CLI)
npm run test:e2e        # build Studio + real-Chrome CDP smoke
npm run package:runtime # runtime archive for current OS/arch
npm run package:release # source + prebuilt artifacts archive
```

`dist/`, `apps/studio/dist/`, `tmp/`, `projects/`, `.faslide/`, `node_modules/` are generated or local state.

## 2. Architecture and package ownership

```text
sdk (public authoring) -> core (shared value types only)
compiler -> sdk + core + fonts + esbuild (module graph loading)
scene-web -> core Scene contract
pptx -> core Scene contract + fonts
components -> sdk
studio-server -> compiler + pptx + fonts
```

- `packages/sdk/src/{theme,authoring,presets,icons-api}.ts` implement the public contract. Author values stay separate from internal normalized/compiler types.
- `packages/compiler/src/authoring/{theme,normalize}.ts` materialize theme handles/styles and normalize DeckSpec to internal normalized data. `compileDeck(DeckSpec)` is the public compiler input; `compileNormalizedDeck` is an internal phase used by project pipeline. `layout/`, `charts/resolve.ts`, `formula/`, `motion.ts` produce Scene semantics.
- `packages/pptx/src/charts/` owns ChartML/frame parts/workbook; `packages/pptx/src/formula/` owns MathML→OMML. It depends only on shared Scene contracts and fonts.
- `packages/components` provides optional higher-level helpers built only on public SDK.
- `packages/studio-server` provides the CLI, code-project discovery/loading, local HTTP/SSE preview, font library and PPTX export. `compileProject(entry)` loads code, normalizes/materializes, loads root assets/fonts and compiles Scene. `loadDeckEntry` bundles the module graph fresh on every call with esbuild so edits to imported page modules are picked up by the next compile.
- `apps/studio` is a read-only preview workbench: project storyboards, presentation/animation playback, font inventory and PPTX export. Authoring happens in TypeScript source.

Local design notes can be kept under the ignored `specs/` directory while developing; committed contracts live in this guide, [ARCHITECTURE.md](ARCHITECTURE.md), and the Skill references.

## 3. CLI and runtime

- `scripts/build-cli.mjs` externalizes `esbuild`, `fontkit`, `harfbuzzjs`, `tsx`, `tsx/*`. In packaged mode (`__FASLIDE_BUNDLE__`) `packages/studio-server/src/bin.ts` registers tsx and Node resolve hooks mapping `@faslide/sdk`, `@faslide/sdk/icons`, `@faslide/core`, `@faslide/core/zip`, `@faslide/components` to shipped package sources.
- The runtime archive ships `packages/{core,sdk,components}/src` and manifests. Root dependencies include `esbuild` because project modules are bundled at runtime.
- User module imports are bundled into a fresh temporary ESM file by esbuild (`compiler/src/project/load.ts`). In packaged mode SDK/components stay external and resolve through runtime hooks; in source/tests they bundle from the workspace. Assets resolve from the original project root.
- CLI commands: `build`, `studio`, `fonts`, one-shot `skill install`. `build` accepts an entry file or project directory with `deck.ts`. `studio` previews code projects read-only; no-arg opens cwd when it contains a code entry, otherwise shows an empty project list.

## 4. Tests

`npm test` is the normal entry: it rebuilds Studio and CLI, then runs Vitest over `tests/unit/**/*.test.ts` and `tests/integration/**/*.test.ts`. `npm run check` adds strict typechecking. Use `npm run test:e2e` separately for the optional real-Chrome smoke. Direct `vitest` runs are for iteration after `npm run build:cli`, because the packaged-CLI test uses the built artifact.

Tests describe product contracts, not implementation snapshots. Prefer behavioral assertions and stable diagnostic codes over exact export lists, registry counts, localized messages, byte-size thresholds or line-by-line XML templates. One scenario should cover one meaningful flow; do not add a micro-test for every equivalent branch. Choose the lowest layer that can verify the behavior:

- `tests/unit` is fast and in-memory. It covers LaTeX→MathML→OMML lowering and inline metrics, project asset path confinement, and the font engine: real HarfBuzz shaping and SVG outlines, TrueType subset/MTX embedding and fsType policy, legacy full OTF embedding, plus font registry loading and cache/download resolution with injected temp homes and fake fetch.
- `tests/integration` exercises compilation, native export, files, HTTP and the built CLI:
  - `authoring-contract.test.ts` — theme/style resolution, text precedence, explicit component props, optional-modifier elision, diagnostics, classic chart families, formulas/tables/groups, table styles and fresh project module evaluation.
  - `native-charts.test.ts` — palette projection, circular and waterfall labels, native ChartEx parts and hierarchy workbooks, rollup and malformed hierarchy diagnostics, deterministic export.
  - `font-embedding.test.ts` — deck-level `fontEmbedding` policy, used-face filtering and native font parts.
  - `cli.test.ts` — project check, directory/entry deterministic builds, invalid-content no-write behavior and the packaged CLI.
  - `studio-server.test.ts` — read-only project payload, failed-recompile recovery, native export download and SSE snapshots.
- `tests/support` holds shared in-memory font generators, the documented miniature OTF fixture, compiler deck helpers and the isolated font-cache helper. Integration tests inject tiny fonts or seed a temporary `FASLIDE_HOME`; they do not depend on the developer's real font cache or network.
- `tests/fixtures/projects` contains the user-facing multi-file and intentional-overflow projects used by the real CLI, Studio and browser smoke.
- `tests/e2e/smoke.ts` drives installed Chrome over built-in CDP for project listing/preview, source hot reload and native export. Temporary projects stay under ignored `tmp/` so workspace imports resolve; the script cleans up Chrome and fixtures on exit.

Font-inventory and playback details are covered at their own layers rather than duplicated in the browser smoke. Real desktop PowerPoint appearance (glyph adoption, wrapping, animation playback) remains manual target-machine acceptance documented in [VERIFICATION.md](VERIFICATION.md).

## 5. Fonts

- `assets/fonts/registry.json` is the source of truth for on-demand registered fonts and OS-only references; no font binaries are shipped.
- Cache: `$FASLIDE_HOME/assets/fonts` or `~/.faslide/assets/fonts`. `faslide fonts` is read-only; `faslide fonts <name...>` warms the cache. Cold-cache builds may fetch fonts, so preload before offline work.
- Theme font values accept registered names/keys/files or project-local `{file}` TTF/OTF relative to project root. Custom files follow project boundary rules and embed through the same subset/EOT/OTF pipeline.
- Embedding policy lives in `deck.ts`: `defineDeck({ fontEmbedding: "none" | "subset" | "full" })`, default `"subset"`. Compiler carries it in Scene; CLI and Studio exports follow that declaration with no override flags. Default `"subset"` embeds used-glyph subsets of only the faces actually used by Scene text/charts; `"none"` must be explicit to disable embedding, and `"full"` embeds complete used faces.
- TrueType/glyf faces are written with native-style **MicroType Express (MTX) compressed EOT**: `Flags=0x5` (MTX + subset) or `Flags=0x4` (MTX full), payload version byte `0x03`. `packages/fonts/src/mtx.ts` is a pure TypeScript encoder (CTF glyph/CVT/HDMX blocks + adaptive Huffman/LZCOMP container) adapted from sfntly's Apache-2.0 reference tools. This is what desktop PowerPoint accepts for embedded glyph use; the earlier raw TTF inside EOT (`Flags=0x1/0x0`) was only a packaging check and could render substitutes.
- Current limitation: CFF/OTF (`font.def.format === "otf"`, e.g. xiaowei) still uses the legacy uncompressed EOT path and is not reliably adopted by PowerPoint. Variable fonts/TTC remain unsupported. Large CJK `full` embedding is CPU-intensive because LZCOMP runs over the whole font; `subset` is the default and recommended delivery mode.

## 6. Runtime and release

`npm run package:runtime` stages `bin/faslide.mjs`, production node_modules, Studio dist, package SDK/core/components sources, Skill, font registry/license and docs, then writes `dist/release/faslide-runtime-<platform>-<arch>.zip` and SHA256SUMS. Installers only install the CLI runtime. `faslide skill install` copies the bundled Skill atomically. Do not push, tag, publish or create releases unless requested.

## 7. Working conventions

- Write docs in the present tense, describing current behavior directly.
- Use `npm ci` to verify `package-lock.json` matches manifests; update the lockfile whenever dependencies change.
- Keep CLI help, Skill docs, README and implementation consistent in the same change.
