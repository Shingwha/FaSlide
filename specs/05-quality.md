# Quality and Verification Specification

## Test strategy

Tests protect public contracts and risky engine boundaries. Keep them concise and scenario-oriented; extend existing contract suites instead of adding repetitive micro-tests for equivalent branches.

## Current suites

- `tests/integration/authoring-contract.test.ts`
  - exact public SDK runtime surface and standalone icon entry;
  - explicit theme handle use, unused-style inertness, neutral baseline;
  - text/paragraph/span precedence and local styles;
  - optional components/styles without implicit deck theme;
  - ignored non-native modifiers vs content errors;
  - representative compilation of all data charts/diagrams, formulas, tables, rich text, nested group/layout composition;
  - fresh re-evaluation of imported page modules.
- `tests/integration/cli.test.ts`
  - project directory and entry file checks;
  - deterministic CLI output; scene output;
  - content diagnostics block writes;
  - font inventory/ensure behavior;
  - packaged CLI help and build behavior.
- `tests/unit/studio-server/server.test.ts`
  - read-only code payload/resources;
  - failed recompile preserves last good Scene and recovery;
  - export ZIP contains native chart/workbook/media; download endpoint;
  - SSE snapshots.
- `tests/unit/fonts/*` — font parsing/shaping/subsetting/embedding/registry fixtures using tiny generated fonts.
- `tests/unit/compiler/formula/formula.test.ts` — LaTeX→MathML and native OMML output on representative formulas.
- `tests/unit/compiler/project/assets.test.ts` — image type/dimension sniffing and project-root confinement.
- `tests/e2e/smoke.ts` — real Chrome via built-in CDP against built Studio and multi-file project.

## Shared fixtures

- `tests/fixtures/projects/multifile-deck` — real project with `deck.ts`, `theme.ts`, cover/results page modules, PNG asset, styled chart/component/table/layout usage. Shared by contract, CLI, server and browser tests.
- `tests/fixtures/projects/overflow-deck` — deterministic content error input.
- Font fixtures under `tests/unit/fonts/fixtures` and generated tiny fonts.

## Required gates

- `npm run typecheck`
- `npm run build:cli`
- `npm run build:studio`
- `npm test` (builds Studio/CLI then runs Vitest)
- `npm run check` (typecheck + CLI build + test pipeline)
- `npm run test:e2e` when Chrome is available
- `npm run package:runtime` and external-project CLI smoke when packaging/runtime hooks/loaders change

## Behavioral assertions

- Adding an unreferenced theme/style value does not alter Scene.
- Style precedence: inline span > paragraph > explicit node > style recipe > neutral baseline; paragraph color never masks a span color.
- Invalid dynamic theme refs/colors, missing assets/fonts, invalid LaTeX, invalid chart data and overflow produce error diagnostics and no partial output.
- Optional non-native modifiers are ignored before Scene; resulting Scene and PPTX succeed without blocking.
- Multi-file project hot reload reads latest imported page content on each compile.
- Deterministic builds produce byte-identical PPTX for identical inputs/resources.
- Export opens as valid ZIP with expected OOXML members, native chart/workbook parts and media.

## Documentation and contract hygiene

- README, Skill, API reference, design guide, architecture docs and specs describe only the current present-tense system and API.
- Public docs do not include superseded names, historical comparisons, migration notes or implementation-history commentary.
- Authoring examples are runnable. README minimal example is extracted/built during verification.
- Exported surface is explicit: public SDK runtime exports match documented list; internal compiler/pptx/Scene types are not documented as author API.
- CLI/output wording is English. Skill/API/design content may use English; specs may use Chinese for architectural discussion.
- Comments describe current behavior and constraints, not project history.

## Manual desktop verification

Automated tests cannot prove PowerPoint rendering. Before delivery, open the generated `.pptx` in target desktop PowerPoint and verify layout, fonts, images, charts, formulas and motion as applicable. State clearly what was verified automatically and what requires device acceptance.
