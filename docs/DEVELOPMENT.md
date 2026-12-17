# FaSlide Development Guide

> Contributor guide. Authors should use [SKILL.md](../skill/faslide/SKILL.md); the interfaces below are internal/build commands, not a second authoring API.

## 1. Setup and commands

Requirements: Node.js >= 22 and npm. Real Chrome smoke supports `CHROME_PATH`.

```powershell
npm install
npm run typecheck       # strict TS across packages/apps/tests
npm run build:cli       # esbuild -> dist/cli/faslide.mjs
npm run build:studio    # Studio frontend -> apps/studio/dist
npm test                # build Studio + CLI, then Vitest (unit + integration)
npm run check           # typecheck + build CLI + test
npm run test:e2e        # build Studio + real-Chrome CDP smoke
npm run package:runtime # runtime archive for current OS/arch
npm run package:release # source + prebuilt artifacts archive
```

`dist/`, `apps/studio/dist/`, `tmp/`, `projects/`, `.faslide/`, `node_modules/` are generated or local state.

## 2. Boundaries

```text
sdk (public authoring) -> core (shared value types only)
compiler -> sdk + core + fonts + esbuild (module graph loading)
scene-web -> core Scene contract
pptx -> core Scene contract + fonts   (no compiler import)
components -> sdk
studio-server -> compiler + pptx + fonts
```

- `packages/sdk/src/{theme,authoring,presets,icons-api}.ts` implement the public contract. Keep raw author values separate from internal normalized/compiler types.
- `packages/compiler/src/authoring/{theme,normalize}.ts` materialize theme handles/styles and normalize DeckSpec to internal DeckDoc. `compileDeck(DeckSpec)` is the public compiler input; `compileNormalizedDeck` is an internal phase used by project pipeline. `layout/`, `charts/resolve.ts`, `formula/`, `motion.ts` produce Scene semantics only.
- `packages/pptx/src/charts/` owns ChartML/frame parts/workbook; `packages/pptx/src/formula/` owns MathML->OMML. Keep it independent of compiler.
- `packages/studio-server` has no document persistence. `compileProject(entry)` loads code, normalizes/materializes, loads root assets/fonts, compiles Scene. `loadDeckEntry` bundles the module graph fresh on every call with esbuild so page-module edits do not hit stale ESM cache.
- `apps/studio` is read-only preview/storyboard/present/font inventory/export. Do not reintroduce a JSON deck document or source-writing UI.

## 3. CLI/runtime details

- `scripts/build-cli.mjs` externalizes `esbuild`, `fontkit`, `harfbuzzjs`, `tsx`, `tsx/*`. In packaged mode (`__FASLIDE_BUNDLE__`) `packages/studio-server/src/bin.ts` registers tsx and Node resolve hooks mapping `@faslide/sdk`, `@faslide/sdk/icons`, `@faslide/core`, `@faslide/core/zip`, `@faslide/components` to shipped package sources. Runtime archive ships `packages/{core,sdk,components}/src` plus manifests.
- User module imports are bundled into a temp ESM file by esbuild (`compiler/src/project/load.ts`). In packaged mode SDK/components stay external and use the runtime hooks; in source/tests they bundle from the workspace. Assets remain resolved from the original project root.
- `scripts/package-runtime.ts` installs production deps including `esbuild` (needed at runtime for project bundling).
- CLI public commands: `build`, `studio`, `fonts`, one-shot `skill install`. Studio previews code projects read-only and never creates/modifies source. Default `studio` no-args opens cwd if it has a code entry, otherwise empty home.

## 4. Tests

Vitest runs `tests/unit/**/*.test.ts` and `tests/integration/**/*.test.ts`.

Current focused suites (redundant legacy-API/editor suites were removed in the redesign):

- `tests/integration/redesign-contract.test.ts` — new authoring/theme/style/component/capability/errors, all chart + diagram families, grouped layouts, hot multi-file reload.
- `tests/integration/cli.test.ts` — multi-file project check/build/scene determinism, diagnostics/no-write, fonts list, packaged CLI/rejected JSON entry.
- `tests/unit/studio-server/server.test.ts` — code payload, SSE events, failed recompile keeps last Scene, native export zip (chart/workbook/image), removed managed endpoints.
- `tests/unit/fonts/*` — reusable font engine fixtures (no bundled binaries).
- `tests/unit/compiler/formula/formula.test.ts` — KaTeX -> MathML -> OMML conversion (OMML from pptx).
- `tests/unit/compiler/project/assets.test.ts` — image format/project boundary helpers.
- `tests/e2e/smoke.ts` — real Chrome via built-in CDP, run with `npm run test:e2e`.
- `tests/fixtures/projects/redesign-multifile` — shared multi-file project fixture (cover + results pages, local PNG, theme styles, components).
- `tests/fixtures/projects/redesign-broken` — expected content diagnostic fixture.

Do not add many granular tests for aliases or old editor code. Prefer contract-level assertions and shared fixtures; delete tests tied to removed APIs rather than preserving compatibility shims.

## 5. Fonts

- `assets/fonts/registry.json` lists 27 on-demand registered fonts plus 12 OS-only references; no font binaries are shipped.
- Cache: `$FASLIDE_HOME/assets/fonts` or `~/.faslide/assets/fonts`. `faslide fonts` is read-only; `faslide fonts <name...>` warms cache. Cold-cache tests may need preload/network.
- Theme font values accept registered names/keys/files or project-local `{file}` TTF/OTF relative to project root. Custom files follow project boundary and embed through the same subset/EOT/OTF pipeline.
- PowerPoint may not adopt embedded faces; verify actual rendering on the target machine.

## 6. Runtime/release

`npm run package:runtime` stages `bin/faslide.mjs`, production node_modules, Studio dist, package SDK/core/components sources, Skill, font registry/license and docs, then writes `dist/release/faslide-runtime-<platform>-<arch>.zip` and SHA256SUMS. Installers only install CLI runtime. `faslide skill install` copies the bundled Skill atomically. Do not push/tag/release unless explicitly requested.
