# Package and Application Boundaries

## Dependency direction

```text
@faslide/core         internal shared value types, units, diagnostics, Scene contract, internal theme materialization helpers
@faslide/sdk          public authoring API; pure builders + logical theme + icon subpath
@faslide/fonts        font parsing, shaping, subsetting, embedding metadata, registry/cache/download
@faslide/compiler     author normalization, theme resolution, layout, charts/formulas/diagrams semantics, Scene output
@faslide/scene-web    Scene → DOM/SVG/MathML browser projection
@faslide/pptx         Scene → OOXML, ChartML, OMML, embedded workbook, media, timing, fonts
@faslide/components   optional higher-level helpers built on public SDK
@faslide/studio-server CLI, code-project loading/serving, font library API, PPTX export
apps/studio           React preview/export frontend
```

Allowed runtime dependencies:

- `sdk → core` (type-only value primitives).
- `compiler → sdk + core + fonts + esbuild`.
- `pptx → core + fonts`.
- `scene-web → core`.
- `components → sdk`.
- `studio-server → compiler + pptx + fonts`.
- `apps/studio → scene-web + core + React`.

Compiler consumes the public author contract. PPTX and scene-web consume finalized Scene. PPTX owns all presentation serialization: ChartML/frame parts/workbook and MathML→OMML conversion. Compiler holds chart/diagram/formula semantics and layout data in Scene.

## `@faslide/sdk`

- Public entry `index.ts` exports only the authoring runtime and types documented in [01-author-api.md](01-author-api.md).
- `theme.ts` defines logical theme/style values and handles without Node/compiler dependencies.
- `authoring.ts` defines node/document builders and pure author data structures.
- `presets.ts` contains generated native vector preset geometry and name catalog.
- `icons-api.ts` + `icon-library.ts` implement the standalone `@faslide/sdk/icons` entry and do not import the SDK root.
- Constructors perform only structural/lookup work. Semantic validation belongs to compiler.

## `@faslide/compiler`

- `src/authoring/theme.ts` materializes theme handles/styles and resolves color/number/shadow/paint references.
- `src/authoring/normalize.ts` converts author declarations to normalized internal nodes/pages.
- `src/index.ts` exposes `compileDeck(DeckSpec)` and internal `compileNormalizedDeck`. It coordinates layout, object resolution, motion binding, capability convergence and Scene assembly.
- `src/charts/resolve.ts` and `schematic.ts` resolve chart/diagram models. Serialization lives in pptx.
- `src/formula/` parses/measures MathML for layout; OMML conversion lives in pptx.
- `src/project/load.ts` builds a fresh module bundle per load. `src/project/index.ts` provides `compileProject(entry)` across load, normalize, assets/fonts and compile.
- Normalized/DeckDoc/ResolvedTheme types remain internal contracts shared with renderers; they are not re-exported by SDK.

## `@faslide/pptx`

- `src/index.ts` writes PPTX from Scene + fonts/images. `charts/` assembles ChartML, frames and embedded workbooks. `formula/` converts MathML to OMML.
- Writer consumes only finalized Scene and never imports SDK/compiler.
- `PptxUnsupportedError` indicates internal Scene/resource invariant failure; ordinary author capability decisions are already settled before Scene.

## Studio server and CLI

- `studio-server` provides:
  - `faslide build <entry|dir> [-o out.pptx]`: check/compile/write one native PPTX atomically;
  - `faslide studio [dir]`: localhost read-only code preview service;
  - `faslide fonts [name...]`: cache status/preload;
  - `faslide skill install [--dir]`: copy bundled Skill.
- HTTP API:
  - `GET /api/health`;
  - `GET /api/projects`, `GET /api/projects/:id` (code project summary/payload);
  - `GET /api/projects/:id/events` SSE snapshots;
  - `POST /api/projects/:id/recompile`;
  - `POST /api/projects/:id/export`, `GET /api/projects/:id/export/latest`;
  - font library/font bytes, image bytes, static Studio assets.
- Server stores snapshots/compiled output in memory and writes exported PPTX under project `out/`. Source files are read-only inputs.
- Failed recompiles keep last good snapshot and return diagnostics; export is disabled until compilation succeeds.
- No authentication; service binds loopback only, validates write Origin and path traversal, sends standard no-sniff/frame/referrer headers.
- `bin.ts` bundled runtime registers Node hooks for `@faslide/sdk`, `@faslide/sdk/icons`, `@faslide/core`, `@faslide/core/zip`, `@faslide/components`.

## Studio frontend

- Home: auto-discovers code projects from configured locations, displays cover rendered from real Scene.
- Project view: storyboard/page thumbnails, stage preview, diagnostics, source-connected live updates, present mode with basic animation preview, export/status.
- Font library panel: list 27 registered fonts/cache state and prewarm action.
- All displayed pages come from Scene projection; editor overlays/dialogs are absent. Source edits happen in external editor and arrive through SSE recompile.
- Font list/cache requests may update local font cache; source projects remain unchanged.

## Runtime archive

- Root production dependencies: `esbuild`, `fontkit`, `harfbuzzjs`, `tsx`.
- CLI build externalizes `esbuild`, `fontkit`, `harfbuzzjs`, `tsx`; bundles first-party server/compiler/pptx code.
- Runtime archive stages CLI bundle, production node_modules, built Studio, fonts registry/license, Skill, docs, and sources for `packages/{core,sdk,components}` with manifests.
- Installed CLI can compile code projects outside the repository: external SDK/components resolve through runtime hooks, esbuild bundles the user's module graph, assets resolve from that project root.
- Installers install only CLI runtime; skill installation is explicit. Fonts remain on-demand in user cache.
