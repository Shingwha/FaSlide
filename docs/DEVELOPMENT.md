# FaSlide Development Guide

> For contributors working on FaSlide's source, tests, and build system. To create presentations with the packaged `faslide` CLI, use [SKILL.md](../skill/faslide/SKILL.md); the TypeScript entry points, Node APIs, and test scripts below are not authoring interfaces.

## 1. Setup and common commands

Requires Node.js >= 22 (currently verified on Node 24). The real-Chrome smoke test needs a local Chrome; set `CHROME_PATH` to override its location.

```powershell
npm install
npm run build:cli       # esbuild bundle -> dist/cli/faslide.mjs
npm run build:studio    # Studio frontend -> apps/studio/dist
npm run typecheck       # tsc over source and tests
npm test                # build:studio + build:cli + vitest run
npm run check           # typecheck + build:cli + npm test
npm run test:e2e        # build:studio + real-Chrome CDP smoke
npm run package:runtime # self-contained runtime zip for the current OS/arch
npm run package:release # source + prebuilt artifacts archive
```

`dist/`, `apps/studio/dist/`, `projects/`, `.faslide/`, `tmp/`, and `node_modules/` are generated or local state. They are ignored and never belong in source commits.

## 2. CLI bundle

- Build script: `scripts/build-cli.mjs`; entry: `packages/studio-server/src/bin.ts`; output: `dist/cli/faslide.mjs`, a single ESM file with a `#!/usr/bin/env node` banner. `package.json` maps `bin.faslide` to it.
- esbuild bundles first-party `@faslide/*`; `fontkit`, `harfbuzzjs`, and `tsx` stay external and load from installed `node_modules`. `tsx` is a runtime dependency.
- Packaged mode is marked with `define: { __FASLIDE_BUNDLE__: "true" }`. Only in that mode does `bin.ts` register `tsx/esm/api` to load a user's `deck.ts`, and Node's `registerHooks` map `@faslide/sdk`, `@faslide/sdk/icons`, `@faslide/core`, and `@faslide/core/zip` to `packages/{sdk,core}/src` shipped with the CLI. A deck in any cwd can therefore import the SDK without project-local `node_modules`.
- Path resolution differs between source and bundle:
  - `packages/fonts/src/library.ts` looks up the font registry via `FASLIDE_REGISTRY_PATH`, then source-relative, bundle-relative, and `<cwd>/assets/fonts/registry.json`.
  - `packages/studio-server/src/index.ts` walks up from its module directory to a package root containing `package.json` and `apps/studio`; `FASLIDE_ROOT` overrides it.

| Use case | Entry point |
|---|---|
| Users, SKILL, release archives | `faslide ...` (bundled `dist/cli/faslide.mjs`) |
| Debugging CLI source | `npx tsx packages/studio-server/src/bin.ts ...` |
| Testing internal modules | Node APIs exported from `packages/studio-server/src/cli.ts` (`checkDeck`, `sceneDeck`, `buildDeck`, `runFontsCli`) |

Local checks against the bundle:

```powershell
node dist/cli/faslide.mjs build tests/fixtures/projects/smoke/deck.ts -o tmp/smoke.pptx
node dist/cli/faslide.mjs fonts
node dist/cli/faslide.mjs fonts SourceHanSerifCN.ttf
node dist/cli/faslide.mjs skill install --dir tmp/skills
node dist/cli/faslide.mjs studio tests/fixtures/projects/smoke --port 0 --no-open
```

After unzipping a source release, run `npm ci` and then `npm exec -- faslide <command>`; the prebuilt CLI is at the same relative path, `dist/cli/faslide.mjs`. The root `npm run faslide -- ...` script runs the bundle as well. Rebuild `build:cli` after changing CLI or compiler source when invoking the bundle directly; `npm test` and `npm run check` rebuild first.

## 3. Project map

| Path | Responsibility |
|---|---|
| `packages/core/src` | DeckDoc/Scene types, units, diagnostics, deck theme token types, color validation, Node-zlib ZIP; `./zip` subpath |
| `packages/fonts/src` | Font registry, cache, on-demand downloads, fontkit/HarfBuzz parsing and shaping, TTF subsetting, EOT/OTF embedding |
| `packages/compiler/src` | Project loading and asset boundaries, theme token and font resolution, layout, chart models derived from the deck theme, LaTeX -> MathML -> OMML, motion compilation, Scene generation |
| `packages/pptx/src` | Scene -> native OOXML writer: shapes, lines, groups, tables, images, charts, formulas, transitions, timing, fonts, notes |
| `packages/sdk/src` | Author SDK: `defineTheme`, `defineDeck`, nodes, style helpers, layout and groups, motion, preset shapes, Lucide icon exports |
| `packages/scene-web/src` | Read-only DOM/SVG/MathML browser projection of the Scene |
| `packages/studio-server/src` | HTTP/SSE server, managed-document transactions, font-library API, PPTX export, CLI |
| `apps/studio/src` | React 19 + esbuild Studio workbench; no bundled `examples/` directory (open a managed project or pass a code project directory) |
| `assets/fonts` | `registry.json` and `LICENSES.md` only; no font binaries |
| `scripts` | `build-cli.mjs`, `build-studio.mjs`, `package-runtime.ts`, `package-release.ts`, `verify-pptx.ps1` (manual desktop PowerPoint check, not a runtime dependency) |
| `skill/faslide` | Authoring SKILL and its `references/` |
| `tests` | Unit, integration, E2E, manual tests, helpers, and fixtures |
| `docs` | Architecture, development, and verification notes for contributors |

Core invariants from [ARCHITECTURE.md](ARCHITECTURE.md): layout is computed once at compile time; the browser does not reflow; the PPTX writer consumes only the Scene; unsupported capabilities produce explicit diagnostics; output is deterministic for identical input.

## 4. Tests

`npm test` runs only `tests/unit/**/*.test.ts` and `tests/integration/**/*.test.ts` under Vitest. E2E and manual scripts are not part of Vitest.

```text
tests/
  unit/
    fonts/          subsetting, EOT, OTF, registry, cache downloads, shaping, mini fixtures
    compiler/       compiler, elements, layout, project/assets, theme tokens and fonts, formulas, charts (incl. XML helpers)
    pptx/           writer, elements, formulas
    scene-web/      browser projection with DOM stub
    sdk/            SDK, defineTheme/defineDeck, elements, icons, preset shapes
    studio-server/  HTTP/SSE, managed documents, read-only/hot reload/conflicts/export
  integration/
    cli.test.ts               CLI behavior and subprocess checks of dist/cli/faslide.mjs
    api-ergonomics.test.ts    early style-helper validation and explicit null semantics
    motion.test.ts            MotionSpec parsing, validation, native timing XML and boundaries
    motion-safety.test.ts     group animation targets; formula-bearing nodes/groups rejected
    editor-pure.test.ts, rich-text.test.ts, font-library-editor.test.ts
                              Studio pure helpers and frontend logic, including palette/font editing
  e2e/
    smoke.ts, cdp.ts          built-in WebSocket CDP against real Chrome; fixture code project + temporary managed project
  helpers/
    motion-fixtures.ts        motion fixtures shared by tests and manual PowerPoint acceptance
  fixtures/
    decks/broken.ts           expected compile-error fixture
    projects/smoke/           minimal deck with a local theme, shared by CLI/compiler/pptx/scene-web (with PNG asset)
    projects/<fixture>/       richer local-theme decks for server/browser, image-asset, and formula acceptance
  manual/
    motion-powerpoint.ts      generates real-PowerPoint motion acceptance decks into tmp/ or a target directory
    fonts/verify.ts           manual font-embedding checks; fonts/tools/ holds PowerShell/PPTF helper scripts
```

Conventions:

- Package-pure unit tests go in `tests/unit/<package>/`; cross-package, public CLI, and public SDK behavior go in `tests/integration/`. Do not add `packages/*/test/`.
- Tests import internal source by relative path to `packages/.../src`; public packages are imported as `@faslide/*`. Shared helpers live in the relevant test directory or `tests/helpers`.
- Real Chrome and real PowerPoint checks live in `tests/e2e` and `tests/manual`, not in unit tests.
- Browser E2E temporary code projects must stay under repo-local ignored `tmp/`, otherwise the fixture cannot resolve `@faslide/sdk` from the workspace. Clean them up on exit.
- Theme tests cover the deck-local `defineTheme` contract: palette validation for `#RRGGBB` values, MiSans defaults for every font role, per-role selection across the registered fonts, direct `#RRGGBB` overrides on nodes and style helpers, chart colors derived from the palette, and Studio's neutral default with local palette and font editing. Every test deck defines its own theme; there are no built-in theme presets to test.
- Font and theme tests use fonts pre-warmed in `~/.faslide/assets/fonts` or small in-memory fixtures. On a cold cache, preload the fonts each test deck references with `faslide fonts` first.
- Run desktop PowerPoint acceptance serially, with no leftover `POWERPNT` processes:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/verify-pptx.ps1 `
  -Src C:/absolute/path/deck.pptx -Out C:/absolute/path/rendered
```

## 5. Fonts and cache

- `assets/fonts/registry.json` lists the 27 selectable fonts plus system reference fonts. Theme font roles (`heading`, `body`, `emphasis`, `mono`) name registered families and all default to MiSans; all selectable fonts are valid choices. Alimama faces are explicit, optional display selections only and are never assigned by default. Font bytes are resolved on first use from `$FASLIDE_HOME/assets/fonts` (default `~/.faslide/assets/fonts`) or downloaded from the registry's `url`/`mirrors` and cached.
- `faslide fonts` without arguments is read-only and reports `cached` / `downloadable` / `missing`. `faslide fonts <name...>` warms the cache. Cold-cache builds and tests may access the network, so preload before going offline and reuse the same `FASLIDE_HOME` on offline machines.
- Never commit font binaries or bundle them into the CLI or runtime archive. Embedding writes font data into the PPTX, but PowerPoint may not apply every embedded face; the limits are recorded in [VERIFICATION.md](VERIFICATION.md) and the SKILL.

## 6. Runtime archive, installers, and release

```powershell
npm run check
npm run test:e2e
npm run build:studio
npm run build:cli
npm run package:runtime
npm run package:release
```

- **Runtime archive**: `scripts/package-runtime.ts` writes `dist/release/faslide-runtime-<platform>-<arch>.zip` for the current platform and updates `dist/release/SHA256SUMS`. It stages `bin/faslide.mjs`, production-only `node_modules` (`fontkit`, `harfbuzzjs`, `tsx`, transitive dependencies), `apps/studio/dist`, `packages/{core,sdk}/src` plus manifests, `skill/faslide`, `assets/fonts/registry.json`, `assets/fonts/LICENSES.md`, `README.md`, `THIRD_PARTY_NOTICES.md`, `package.json`, and `VERSION.json`.
- **Installers**: `install.ps1` (Windows PowerShell 5.1+) and `install.sh` (Linux/macOS) install only the CLI runtime and launcher. They require Node >= 22, fetch the runtime zip and `SHA256SUMS` from a GitHub release (latest via `/releases/latest/download/...` redirect, or a pinned version/tag), verify SHA-256, unpack to `<home>/versions/<version>`, write `current.txt`, and create `faslide.cmd` or `faslide`. Default home is `~/.faslide/cli`; use `-InstallHome`/`--home` or `FASLIDE_CLI_HOME` to override. They add the launcher directory to the user PATH unless `-NoPath`/`--no-path` is given. Local testing uses `-ArchivePath`/`--archive` with a sibling `SHA256SUMS`. Installers never call npm and never install the SKILL or fonts.
- **Skill**: after installing the CLI, `faslide skill install [--dir <skills-parent>]` copies the bundled `skill/faslide` to `<skills-parent>/faslide` (default `~/.agents/skills/faslide`) via a temporary staging directory, swapping atomically with backup/restore.
- **Source release**: `scripts/package-release.ts` writes `dist/release/faslide-<version>-release.zip` containing source, configs, docs, skill, scripts, built Studio assets, and the prebuilt CLI. It excludes `node_modules`, font binaries, tests, and local state. In a clean directory, verify with `npm ci --ignore-scripts --no-audit --no-fund`, then `npm exec -- faslide fonts` and `npm exec -- faslide build <deck.ts> -o out.pptx`.
- **GitHub release assets**: each platform's `faslide-runtime-<platform>-<arch>.zip` plus `SHA256SUMS`, and the source archive. End users install the runtime archive without npm. Do not push, tag, publish to npm, or create releases unless explicitly requested.

The root `dist/` directory is temporary build output and may be removed before handing over source; rebuild with `build:cli`, `build:studio`, and the packaging scripts.

## 7. Pitfalls

- Path logic tied to `import.meta.url` in `packages/fonts/src/library.ts` and `packages/studio-server/src/index.ts` behaves differently in `dist/` and source. Re-run the bundled-CLI integration tests after changing it.
- The public CLI is `build`, `studio`, `fonts`, and one-shot `skill install`. `build` is blocked only by errors and prints readable English diagnostics; layout, contrast, overflow, and theme heuristics are not emitted as warnings. Judge visual quality from previews and real PowerPoint. `--strict`, `--json`, `check`, and `scene` are not public CLI commands; `checkDeck`/`sceneDeck` are internal debugging APIs.
- Themes are local design tokens: `defineTheme` supplies the deck's palette and font roles. Do not add built-in theme identifiers, color-scheme catalogs, or theme presets to source, fixtures, Studio, or docs; code projects define their own theme and managed decks start from the neutral Studio default. Color properties use bare palette keys (`primary`, `onPrimary`, `accent`, `onAccent`, `muted`, `border`, and so on) or direct `#RRGGBB` values. Authors choose font families explicitly; MiSans is the default for every role, and Alimama faces are opt-in display choices only.
- Use `npm ci` to check that `package-lock.json` matches `package.json`, and update the lockfile whenever bins, scripts, or dependencies change.
- Checked-in skill docs, CLI help, and user-facing messages should stay consistent when commands or behavior change.
