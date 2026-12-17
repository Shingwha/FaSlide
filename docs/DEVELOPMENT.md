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
npm run check           # typecheck + build CLI + test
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

Vitest runs `tests/unit/**/*.test.ts` and `tests/integration/**/*.test.ts`. Keep tests contract-focused and concise: extend existing scenario suites instead of adding repeated micro-tests for equivalent branches.

Current suites:

- `tests/integration/authoring-contract.test.ts` — public SDK surface, explicit theme/style resolution, precedence, components, capability handling, content diagnostics, all data charts + diagrams, formulas/tables/rich text/group layouts, multi-file freshness.
- `tests/integration/cli.test.ts` — project directory/entry check/build/scene determinism, diagnostics/no-write, fonts list, packaged CLI.
- `tests/unit/studio-server/server.test.ts` — code-project payload, SSE events, failed recompile retains last Scene, native export ZIP structure.
- `tests/unit/fonts/*` — font engine fixtures (no bundled binaries).
- `tests/unit/compiler/formula/formula.test.ts` — KaTeX → MathML → OMML conversion (OMML owned by pptx).
- `tests/unit/compiler/project/assets.test.ts` — image format/project boundary helpers.
- `tests/e2e/smoke.ts` — real Chrome via built-in CDP.
- `tests/fixtures/projects/multifile-deck` — shared multi-file fixture: cover + results pages, local PNG, theme styles and optional component usage.
- `tests/fixtures/projects/overflow-deck` — expected content-diagnostic fixture.

E2E temporary code projects stay under repo-local ignored `tmp/` so imports resolve from workspace dependencies; clean them up on exit. Real PowerPoint checks remain manual target-machine acceptance.

## 5. Fonts

- `assets/fonts/registry.json` lists 27 on-demand registered fonts plus 12 OS-only references; no font binaries are shipped.
- Cache: `$FASLIDE_HOME/assets/fonts` or `~/.faslide/assets/fonts`. `faslide fonts` is read-only; `faslide fonts <name...>` warms the cache. Cold-cache builds may fetch fonts, so preload before offline work.
- Theme font values accept registered names/keys/files or project-local `{file}` TTF/OTF relative to project root. Custom files follow project boundary rules and embed through the same subset/EOT/OTF pipeline.
- PowerPoint may not adopt embedded faces; verify actual rendering on the target machine.

## 6. Runtime and release

`npm run package:runtime` stages `bin/faslide.mjs`, production node_modules, Studio dist, package SDK/core/components sources, Skill, font registry/license and docs, then writes `dist/release/faslide-runtime-<platform>-<arch>.zip` and SHA256SUMS. Installers only install the CLI runtime. `faslide skill install` copies the bundled Skill atomically. Do not push, tag, publish or create releases unless requested.

## 7. Working conventions

- Write docs in the present tense, describing current behavior directly.
- Use `npm ci` to verify `package-lock.json` matches manifests; update the lockfile whenever dependencies change.
- Keep CLI help, Skill docs, README and implementation consistent in the same change.
