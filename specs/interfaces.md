# Interface Inventory

The typed source exports are authoritative. This file summarizes the stable public and cross-package boundaries.

## `@faslide/sdk`

Runtime exports:

```text
defineTheme defineTextStyle defineSurfaceStyle defineTableStyle defineChartStyle
solid linearGradient stroke shadow
defineDeck section slide
paragraph span inlineMath text
shape rect roundRect ellipse path presetShape line
image cell table formula chart diagram
stack row grid group
```

Types exported from `packages/sdk/src/index.ts` cover document/section/slide inputs and outputs, node specs, style inputs/references, color/font/number/shadow handles, geometry/path commands, layout/table/chart/diagram series types, motion, icons and theme definitions.

`Theme` contains typed reference records for colors/fonts/spacing/radii/strokeWidths/shadows/chartPalettes/textStyles/surfaceStyles/tableStyles/chartStyles. References carry `{kind, theme, name}` runtime identity.

`@faslide/sdk/icons` runtime exports `libraryIcon` and `LIBRARY_ICON_NAMES`, plus type `LibraryIconName`.

## `@faslide/components`

- `metricCard(props)` → `ShapeSpec`.
- `footer(props)` → `AuthorNode[]`.

Both depend only on public `@faslide/sdk` and accept explicit style/color/theme-handle props.

## `@faslide/compiler`

```ts
compileDeck(source: DeckSpec, options?: { assets?: AssetTable; fonts?: FontRegistry }): Promise<CompileResult>
compileOrThrow(source: DeckSpec, options?): Promise<CompileResult>
compileNormalizedDeck(doc: NormalizedDeck, options?): Promise<CompileResult> // project pipeline phase
compileProject(entry: string, options?): Promise<CompiledProject>
loadDeckEntry(entry: string): Promise<{ source: DeckSpec; entryPath: string; rootDir: string }>
loadThemeFonts(theme: InternalTheme, assets?): Promise<FontRegistry>
```

- `CompileResult`: `{ scene, diagnostics, pageHashes }`.
- `CompiledProject`: `{ doc (normalized internal), baseDir, assets, fonts, result, entryPath }`.
- Compiler also exports layout/chart/motion/formula semantic helpers used by internal packages/tests.
- Normalized model types live in `@faslide/core` and are internal contracts.

## `@faslide/pptx`

```ts
writePptx(scene: Scene, resources: { fonts: FontRegistry; images: Map<string, LoadedAsset> }, options?): Promise<Uint8Array>
mathmlToOmml(mathml: string): string
PptxUnsupportedError
```

PPTX package internally owns chart parts/frame/workbook and OMML converters. It imports only core Scene/types/fonts and first-party utility code.

## `@faslide/scene-web`

Exports Scene renderer/page view, resource/font loading helpers and stylesheet. Consumes finalized Scene only.

## `@faslide/studio-server`

- CLI exports: `buildDeck`, `checkDeck`, `sceneDeck`, `runFontsCli` and bin entry.
- `startStudioServer(options)` returns `{server, port, url, close(), recompile(id?), listProjects(), payload(id)}`.
- HTTP endpoints and payload fields are summarized in [04-boundaries.md](04-boundaries.md).
- Compiler/project API supports code entries only; `project.entry` is the source module basename; payload includes Scene, diagnostics, page hashes, resources, theme name, export status.

## Capability policy

- Applied in Scene: author style precedence; explicit theme/font/style handles; neutral baseline; nested layouts and automatic group bounds; native chart/diagram lowering; deterministic ids and motion binding.
- Ignored before Scene when not natively expressible: native chart/table opacity; incompatible group opacity; motion on formulas/group children/layout containers; path even-odd; span size/tracking; combo secondary-axis request (primary drawing).
- Content/data problems remain blocking error diagnostics.

## Chain of responsibility

- SDK builds declarations only.
- Compiler owns normalization, theme materialization, validation, layout and capability decisions.
- Scene is final and shared.
- pptx and scene-web only project Scene.
- components build on SDK.
- Studio server/frontend preview and export code projects; authoring source remains TypeScript modules.
