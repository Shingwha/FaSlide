# Repository Map

## Documentation

- `README.md` — installation, CLI usage, single- and multi-file authoring example, features.
- `docs/ARCHITECTURE.md` — end-to-end current architecture.
- `docs/DEVELOPMENT.md` — contributor setup, package ownership, test commands, packaging.
- `docs/VERIFICATION.md` — observed verification results and manual desktop checks.
- `skill/faslide/SKILL.md` — author workflow guide.
- `skill/faslide/references/api.md` — public SDK reference.
- `skill/faslide/references/design.md` — visual design guidance.
- `specs/` — current architecture/contract specifications and interface inventory.

## Packages

| Path | Contents |
|---|---|
| `packages/sdk/src` | Public authoring API: `index.ts`, `theme.ts`, `authoring.ts`, `presets.ts`, `icons-api.ts`, `icon-library.ts` |
| `packages/core/src` | Shared Scene/value types, units, diagnostics, internal theme materialization/derivation, color utilities, ZIP helper |
| `packages/fonts/src` | fontkit/HarfBuzz font loading, shaping, TTF subsetting, OTF/EOT embedding, registry/cache downloads |
| `packages/compiler/src` | Authoring normalization (`authoring/`), theme materialization, layout, charts/diagram resolution (`charts/`), formula MathML (`formula/`), motion, project loader (`project/`), Scene assembly (`index.ts`) |
| `packages/pptx/src` | Native OOXML writer (`index.ts`, `slide.ts`, `text.ts`, `draw.ts`, `table.ts`, `motion.ts`, `parts.ts`), chart serializers/workbook (`charts/`), OMML conversion (`formula/`) |
| `packages/scene-web/src` | Browser Scene renderer (`index.ts`, `paint.ts`, `text.ts`, `chart.ts`, CSS) |
| `packages/components/src` | Optional `metricCard` and `footer` helpers |
| `packages/studio-server/src` | CLI (`cli.ts`, `bin.ts`), local Studio HTTP/SSE server (`index.ts`) |
| `apps/studio/src` | React Home, ProjectView, SceneFrame, FontLibraryPanel, motion preview, API client, styles |

## Tooling

- `scripts/build-cli.mjs` builds `dist/cli/faslide.mjs` with esbuild.
- `scripts/build-studio.mjs` builds `apps/studio/dist`.
- `scripts/package-runtime.ts` builds self-contained platform runtime archive.
- `scripts/package-release.ts` builds source release archive.
- `scripts/verify-pptx.ps1` supports manual desktop PowerPoint acceptance.

## Authoring assets

- `assets/fonts/registry.json` and `LICENSES.md` describe downloadable fonts; font binaries live in user cache.
- `skill/faslide/` contains the installable author guide.

## Tests and fixtures

```text
tests/
  integration/
    authoring-contract.test.ts   public API, themes/styles, capabilities, all chart families, groups, hot reload
    cli.test.ts                  project checks/builds, deterministic output, diagnostics, fonts, packaged CLI
  unit/
    studio-server/server.test.ts code payload, SSE, failed compile snapshot, native export
    fonts/                       font engine tests and tiny fixtures
    compiler/formula/            LaTeX→MathML/OMML tests
    compiler/project/            asset boundary tests
  e2e/                           real Chrome CDP smoke
  manual/                        target-machine font/PowerPoint helpers
  fixtures/projects/
    multifile-deck/              primary multi-file authoring fixture
    overflow-deck/               deterministic content-error fixture
```

## Conventions

- TypeScript strict with `noUncheckedIndexedAccess`.
- Source uses ESM, `.ts` workspace exports, double quotes/semicolons.
- Authors work in TypeScript modules; runtime normalization is deterministic and centralized in compiler.
- Public runtime exports are explicit; keep README, Skill, docs and specs in present tense for the current system.
- Tests focus on public contracts and high-risk engine boundaries, reusing shared fixtures.
- Don't push, tag, publish or create releases unless requested.
