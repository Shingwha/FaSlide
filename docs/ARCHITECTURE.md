# FaSlide Architecture

> Authoring contract: [SKILL.md](../skill/faslide/SKILL.md) and [API reference](../skill/faslide/references/api.md).

## 1. Pipeline

```text
project/deck.ts (+ theme.ts, pages/*.ts, components/*.ts) + project-root assets
  -> @faslide/sdk          pure authoring values, opaque theme handles, plain drawing data
  -> @faslide/compiler     flatten children -> assign IDs -> materialize theme
                           -> normalize once -> strict diagnostics -> layout
                           -> chart/formula resolution -> finalized Scene
  -> @faslide/pptx         native OOXML slides, DrawingML text/lists/shapes/tables,
                           OMML formulas, ChartML/ChartEx + workbooks, embedded fonts
```

- The SDK constructs values and handles. It performs no layout, file I/O, or semantic validation. `defineTheme` records the raw configuration under a non-enumerable symbol and returns a frozen handle object graph.
- The compiler flattens nested `AuthorChildren`, drops `false`/`null`/`undefined`, assigns deterministic page-local IDs, materializes the theme, and normalizes authored values exactly once.
- `Scene` contains resolved data only: actual hex colors, concrete font families/roles, numeric geometry, final table cell roles, chart specifications, and logical text runs. Exporters never read author inputs or handles.
- Compilation is deterministic for identical source, assets, and fonts. Strict content or capability errors produce diagnostics and block writing. The CLI writes the final archive atomically, so an existing output remains intact on failure.

## 2. Packages

| Package | Responsibility |
|---|---|
| `@faslide/sdk` | Public authoring API: `defineTheme`, pure builders for values/nodes/deck/sections/slides, type declarations, and the shared internal defaults table. `@faslide/sdk/icons` owns `libraryIcon` and its catalog types. No compiler or Scene types. |
| `@faslide/compiler` | Fresh project module loading, child flattening and identity, theme materialization, strict normalization, layout, motion, chart/formula resolution, diagnostics, and final Scene. No OOXML generation. |
| `@faslide/pptx` | Native OOXML writer: DrawingML/PPTX parts, native paragraphs and list numbering, tables, ChartML/ChartEx parts and workbooks, MathML→OMML, EOT font parts, slide timing. Consumes Scene and resources only. |
| `@faslide/fonts` | Font parsing and shaping, canonical registry/cache/download, TrueType subsetting, and EOT/MTX/OTF embedding. |
| `@faslide/core` | Internal shared contracts: units, diagnostics, resolved Theme/Scene types, color resolution, font metadata, chart helpers, units, ZIP and MathML utilities. Not a public authoring API. |
| `@faslide/cli` | `faslide` executable: `build`, read-only resource lists, explicit resource fetch, and authoring-skill installation. Resource names come from the same definitions used by authors. |

## 3. Authoring and normalization model

### 3.1 SDK values

- Every node builder returns plain data with a non-enumerable author brand. Boolean/conditional composition is preserved in `children` until compile. `line()` keeps arrow options in non-enumerable metadata on the line; `libraryIcon()` keeps an internal icon marker so compiler-only stroke rules remain enforceable.
- Theme handles are frozen objects created by `defineTheme`, branded to their owning theme. Handles are the only theme references accepted outside `defineTheme` raw configuration. There are no runtime wrapper functions for paints, strokes, shadows, styles, or components.
- Defaults live in one internal table (`packages/sdk/src/theme-defaults.ts`) shared by SDK handle creation and compiler materialization.

### 3.2 Theme materialization

- `packages/compiler/src/authoring/theme.ts` is the single materializer. It validates raw configuration, derives default colors/tokens, loads canonical built-in faces or local `{file}` descriptors, validates numeric/shadow tokens, and creates resolved complete text roles, surface recipes, grouped table styles, and chart styles.
- Theme text roles and inline theme text styles materialize against the theme role baseline (theme `body` font role, theme `text` color, neutral sizes/line heights/zero tracking/upright). They never inherit another named role. Named handles are complete resolved roles.
- Fixed neutral baselines keep unstyled content readable: nodes without a text style use MiSans, 18 px, line height 1.4, `#111827`; unstyled tables use their neutral blue/white/dark grid; unstyled charts use neutral chart colors/fonts. Theme definitions are opt-in.
- Text role interning hashes every effective attribute (font, size, line height, color, tracking, italic, underline), so equal roles reuse a key and distinct roles do not collide.

### 3.3 Resolution and cascade

- `fill`, `stroke`, and `shadow` share one plain-data parser across theme definitions, theme/local styles, and direct node properties. Theme-mode strings resolve token names; local mode accepts only strict hex/numeric values or same-theme handles.
- A plain local `TextStyleInput` remains an explicit-only patch. A `TextStyleRef` is a complete role replacement. Node base = neutral → node style → explicit node properties. Paragraph base = inherited node role → paragraph handle replacement or plain patch → explicit paragraph properties. Inline spans override only font/color/italic/underline. Cell and chart text roles use the same helpers.
- Surface application is neutral/unpainted → style fields → explicit fill/stroke/shadow/radius. `undefined` inherits; `null` clears paint, stroke, or shadow where the field is clearable. Surface padding supplies the default inset for embedded shape text; explicit node `inset` wins.
- Table styles group header/body/border/cell padding. A referenced theme style is complete; local/custom styles fall back to the neutral table baseline. `stripeRows` is false unless explicitly true. Cell plain style patches the header/body role it inherits; a cell theme text handle replaces it completely. Cell typography fields are expressed through `style`.
- Chart styles resolve four complete roles (title/label/axis/legend) plus palette, grid color, and independent legend color. Plain local role text patches the current role; theme text-style handles or theme inline styles replace it completely. Native output emits the resolved role font family, size, color, italic, underline, and tracking for single-line chart text. Chart data families and hierarchy nodes are validated and normalized before chart resolution.

### 3.4 Identity, children, motion, opacity

- `AuthorChildren` flattening is left-to-right depth-first at every `slide`, `group`, `stack`, `row`, and `grid` boundary. Dropped falsy sentinels do not consume IDs. Remaining nodes receive `${pageId}:n${counter++}` in preorder only when they have no explicit ID; layout containers receive IDs too. Duplicate explicit or generated IDs on one page diagnose `DOC_DUPLICATE_ID`.
- Layout containers are compile-time constructs expanded to positioned visual nodes. They reject motion, opacity, and unknown fields. Native groups remain Scene nodes and convert children to local coordinates.
- Motion is declared inline on nodes. Normalization rejects layout-container motion, formula-node motion, motion on formula-bearing targets, and motion on any node inside a native group. Eligible node/group animations are validated by the motion resolver into deterministic Scene timing data.
- Opacity is allowed on text, shapes, images, formulas, and ordinary groups. Native tables/charts expose no whole-object opacity. A group with explicit opacity that descends to a native table/chart/formula diagnoses `OPACITY_UNSUPPORTED`; it is never silently flattened to opaque.

## 4. Native text and lists

1. `packages/compiler/src/layout/text.ts` shapes real fonts for measurement, line wrapping, inline formulas, and overflow. Visual lines remain diagnostic/measurement data.
2. Each logical paragraph also carries complete `logicalRuns` with all authored content, including whitespace that visual wrapping omits. Font embedding collection and native writing use logical runs.
3. List metadata is normalized strictly and laid out against the effective role font size: `hanging = round(fontSize * 1.5, 2)` px, `indent = hanging * (level + 1)`. Numbering run state is computed per text body from consecutive same-level numbered items. A run that starts above 1 repeats its `startAt` value on every paragraph because PowerPoint groups native numbering by outline level and effective start value. Adjacent restarted runs whose native identity would collide receive a distinct native outline level while retaining their authored `level` metadata and measured indent.
4. `packages/pptx/src/text.ts` emits one `<a:p>` per logical paragraph. Paragraph properties own alignment, line/spacing, indentation, native bullets (`buFont` + `buChar`), or native numbering (`buFont` + `buAutoNum`). Complete logical runs emit native runs and explicit breaks; formulas emit native OMML. PowerPoint performs wrapping, including continuation alignment of numbered items.
5. Table cells and shape-embedded text use the same writer. Vertical middle alignment centers typographic line boxes; optical ink compensation is not part of layout.

## 5. Native tables, charts, formulas, fonts

- Preset shapes: `packages/core/src/preset-shapes.generated.ts` is the compact runtime catalog of 177 official non-connector presets, including labels, categories, adjustment names/defaults, guide formulas, and native `textRect` formulas. `scripts/gen-preset-shapes.mjs` regenerates it from open-pptd metadata and ECMA-376 `presetShapeDefinitions.xml`. The SDK stores `kind:"preset"` plus optional official adjustment overrides; the compiler validates them and resolves the effective text rectangle; the PPTX writer emits `a:prstGeom` with native `a:avLst/a:gd` guides. True custom paths remain `kind:"path"` and export as `a:custGeom`.
- Tables: normalization resolves effective header/body roles per cell, fills, borders, and padding. `layout/table.ts` computes native column widths, merge occupancy, row heights (growing for wrapped content), alignment, and cell borders. `pptx/table.ts` writes `a:tbl` with native cell text, borders (including opacity), padding, and fills.
- Charts: normalized chart styles become resolved role/scalar/palette overrides. `compiler/src/charts/{resolve,chartex}.ts` validate data and resolve series, colors, labels, and fonts. `pptx/src/charts/` emits native ChartML workbooks/parts for classic families and native ChartEx parts for treemap/sunburst. Waterfall is a stacked-bar approximation with derived signed labels; secondary axis is not modeled.
- Formulas: the existing LaTeX→MathML→OMML kernel is preserved. Block formulas and single-formula paragraphs use display math; mixed paragraphs keep inline OMML in the same native paragraph. Formula-bearing nodes use Office compatibility wrappers and are rejected as motion targets.
- Fonts: registry metadata/cache/download, canonical names, local `{file}` family detection, shaping, subsetting, and EOT/MTX writing live in `@faslide/fonts`. `fontEmbedding` is authored per deck (`subset` default, `full`, or explicit `none`). Builds never download fonts.

## 6. Project loading and runtime

- Directory entries resolve `deck.ts`; file entries are TypeScript or JavaScript modules. Each compile bundles the entry module graph with esbuild into a fresh temporary ESM file and imports it, so page/component edits are evaluated on the next compile.
- Images and local fonts resolve relative to the entry directory and remain confined to the project root. Project modules import `@faslide/sdk`; in the packaged CLI, Node resolve hooks map SDK/core imports to the runtime's shipped source packages. There is no bundled component workspace or runtime hook.
- `compileProject(entry)` is the single project pipeline: load module graph, normalize/materialize, load root assets/fonts, compile Scene. `compileDeck(source)` is the in-memory authoring entry. Compilation is offline unless a caller explicitly opts into library font download; CLI `build` never does.
- `scripts/build-cli.mjs` bundles the CLI. `scripts/package-runtime.ts` packages the bundled CLI, registry/license/docs, skill, and `packages/{core,sdk}` sources; fonts remain on-demand in the user's cache.
- Third-party runtime code is limited to fontkit/HarfBuzz, tsx/esbuild tooling, and vendored KaTeX/OMML conversion. See [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
