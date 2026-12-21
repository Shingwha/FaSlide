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
```

`npm run check` runs strict typechecking, builds the CLI, and runs the full Vitest suite.

## 2. Packages and dependency graph

```text
compiler ───────► core ───────► sdk
 │                  ▲            │
 │                  │            │
 ├──────► fonts ────┘            │
 │                               │
pptx ────────────────────────────┘
 │
build ───────► cli
```

- **`packages/sdk/src`** — public schema and builders. `theme.ts` owns theme types and `Theme`; `authoring.ts` owns document/node types and builders; `primitives.ts` owns shared public primitives.
- **`packages/core/src`** — internal contracts, units, diagnostics, theme helpers, preset metadata, ZIP and MathML utilities.
- **`packages/compiler/src`** — `compile.ts`, `authoring/normalize.ts`, `authoring/theme.ts`, `layout/*`, `charts/*`, `formula/*`, `motion.ts`, and project loading.
- **`packages/pptx/src`** — native OOXML writer. Reads Scene and resources only.
- **`packages/build/src`** — stable build facade and atomic output.
- **`packages/fonts/src`** — font parsing/shaping, registry/cache/download, subsetting, and embedding.
- **`packages/cli/src`** — thin executable and resource commands.

## 3. Public API rules

- Keep one canonical data shape per concept.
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

## 4. Compiler rules

- Normalize authoring input once.
- Keep normalized IR, resolved document, and Scene separate.
- Do not pass authoring handles into the PPTX writer.
- Centralize defaults and role materialization.
- Preserve explicit-only patch semantics.
- Validate capability constraints instead of silently dropping fields.
- Keep compilation deterministic for identical source, assets, and fonts.

## 5. CLI and runtime packaging

- `scripts/build-cli.mjs` bundles the CLI and its runtime dependencies.
- Each project compile bundles the entry module graph into a fresh temporary ESM file.
- Packaged runtimes map public SDK imports to shipped source files.
- CLI surface:
  ```text
  faslide build <entry> [-o <out.pptx>]
   faslide --version
   faslide update check [--force] [--json]
  faslide fonts list
  faslide fonts fetch <family...>
  faslide icons list
  faslide shapes list
   faslide skill status [--dir <skills-dir>]
  faslide skill install
   faslide skill uninstall [--dir <skills-dir>] [--yes]
  ```
- Builds never download fonts implicitly.
- `package.json.version` is the release version. `SKILL.md` frontmatter must match it, and the runtime `VERSION.json` is generated from it.
- Public Releases contain platform runtime ZIPs and `SHA256SUMS`; GitHub's automatic source archives are sufficient.
- Every release bumps the version, including documentation-only Skill changes. Never reuse a published tag.

## 6. Tests

Tests are contract-oriented and compact:

- `tests/integration/authoring-contract.test.ts` — schema roundtrip, theme references, style patches, Container, authoring functions, IDs, animation, diagnostics, and fresh project evaluation.
- `tests/fixtures/projects/function-deck/**` — data-driven visual, page, and deck functions with conditional content and deterministic IDs.
- `tests/integration/native-lists.test.ts` — logical paragraphs, native bullets/numbering, restarts, and OMML.
- `tests/integration/native-charts.test.ts` — palettes, text roles, ChartML/ChartEx, workbooks, hierarchy, and determinism.
- `tests/integration/native-shapes.test.ts` — preset geometry, adjustments, custom paths, and text rectangles.
- `tests/integration/font-api.test.ts` and `font-embedding.test.ts` — canonical fonts, local metadata, and embedding modes.
- `tests/integration/cli.test.ts` — deterministic builds, invalid no-write behavior, packaged CLI, resources, and offline builds.
- `tests/integration/cli-lifecycle.test.ts` — version metadata, Release checks, and Skill install/status/uninstall behavior.
- `tests/unit/**` — fonts, formula conversion, and project assets.

Avoid micro-tests for every field and large snapshots. Prefer behavior assertions and stable diagnostic codes.

## 7. Working conventions

- Public docs, SKILL references, and diagnostics are English.
- Keep README, architecture docs, tests, and implementation consistent.
- Run `npm run check` before commits.
- For authoring changes, verify a real SDK export and inspect target PowerPoint output when native rendering behavior is in scope.
