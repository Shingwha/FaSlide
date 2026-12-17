# Projects and Compiler Specification

## Project layouts

A single-file deck is one `deck.ts` exporting `defineDeck(...)`. Larger projects split naturally:

```text
project/
  deck.ts             default export defineDeck(...)
  theme.ts            shared logical theme
  pages/
    cover.ts          default export slide({...})
    findings.ts
  components/         page fragments / optional component wrappers
  assets/             images and local font files
```

- Main modules compose pages/sections through native TypeScript imports. Order is the explicit order in source arrays.
- Page modules export a `SlideSpec` or a function returning one. Sections can live in the main file or separate modules.
- Project root is the directory of the entry file. All image/font asset paths are root-relative strings. Local assets must stay inside root; traversal and escaping symlinks are rejected.
- Single-file and multi-file forms use the same `DeckSpec`, compiler and Scene contracts.
- Final build output is one `.pptx`.

## Module loading

- CLI `build` accepts either a project directory containing `deck.ts` or a TypeScript/JavaScript module file. `studio` accepts a code project directory/file.
- `loadDeckEntry` uses esbuild to bundle the entry module graph into a fresh temporary ESM bundle, imports it, validates the default export is a `DeckSpec`, and removes the temp file. Every load gets a fresh module graph, so edits to imported pages and components are evaluated on the next compile.
- In packaged CLI mode, SDK/components imports in the bundle are external and resolved to runtime package sources through registered Node hooks. Source tests bundle from workspace packages.
- Assets/fonts are not copied into the temp bundle; compiler loads them from the original project root.
- Module syntax/load errors surface as readable build errors. Imported module cache is never shared between compiles.

## Compiler phases

### 1. Normalize author declarations

- Materialize the logical theme into internal resolved theme state, evaluating handles, style definitions, colors, fonts and tokens.
- Resolve deck/section/slide defaults: canvas size, metadata, background precedence, ids and notes/transition.
- Convert author nodes into internal normalized nodes for layout and Scene resolution.
- Compose text paragraphs/runs with resolved roles/marks; apply style precedence.
- Resolve geometry, paints, strokes, shadows, insets, spacing/radius/stroke tokens and chart style references.
- Collect content diagnostics for invalid titles, colors, refs, fonts, geometry, boxes, enums, ids and unsupported data.

### 2. Materialize theme

- Logical theme handles contain theme identity; compiler rejects foreign references.
- Colors resolve to concrete sRGB values. Theme defaults and derived chart palettes are materialized internally.
- Fonts resolve to internal face/stack definitions. Registered fonts reference the on-demand library; project fonts use local file sources through the asset/font loaders.
- Built-in text style defaults, local styles and theme styles all resolve through the same font/size/line-height/color logic.
- Theme materialization is internal; no resolved theme is returned to authors or persisted.

### 3. Layout and object resolution

- Text shaping uses loaded font faces and computes wraps/line boxes. `fixed` text that exceeds its shape height reports `LAYOUT_OVERFLOW`; `growShape` expands height.
- Stack/Row/Grid resolve children frames. Overflow beyond a layout container reports `LAYOUT_OVERFLOW`.
- Native tables compute column widths, row heights, merges, fills/borders/padding and content growth. Structural issues report `TABLE_INVALID_STRUCTURE`.
- Native groups expand nested layouts with canvas coordinates, derive bounds when needed, then convert children into group-local coordinates for Scene.
- Data charts resolve categories/series/axes/colors/typography into ChartML model data; diagrams resolve into schematic Scene shapes/groups.
- Block/inline formulas parse LaTeX into MathML for layout and preview. Invalid input reports `FORMULA_INVALID`.
- Motion declarations bind directly to their owning visual nodes; playback order follows document traversal.

### 4. Capability convergence

This pass runs before Scene is finalized. It ensures preview and PPTX share the same rendered semantics.

Implemented native behavior:

- Nested layouts and automatic group bounds/coordinates.
- Full theme/style/font usage on supported visual properties.
- Text style precedence and neutral baseline for unstyled primitives/components.
- All data chart types, waterfall stacked-bar lowering, schematic diagrams.
- Ordinary shape/image group opacity and whole-group/object motion.

Optional modifiers normalized consistently when no lossless native output exists:

- Native chart and native table whole-object opacity → Scene opacity 1.
- Group opacity where any descendant is a native table/chart/formula → whole group opacity ignored.
- Motion targeting formula nodes, formula-containing shapes/tables/groups, children inside a native group, or dissolved layout containers → omitted from Scene motion.
- Path `evenodd` fill rule → non-zero winding; optional rule ignored.
- Inline span size/tracking → not part of public span contract; ignored if forced dynamically.
- Combo secondary-axis request → rendered on primary axis.

Waterfall remains a documented stacked-bar approximation. Diagrams remain native editable shape structures. These are their current representations, not ignored requests.

### 5. Scene finalization

- Scene is deterministic for identical inputs, fonts and assets.
- Contains resolved pages, concrete frames, paint/shadows, shaped text, tables, charts, diagrams, groups and resolved motion.
- Scene-web and pptx render this same Scene.
- PPTX writer only validates its internal invariants. It does not reject author capabilities.

## Diagnostics and errors

- Errors block CLI build and Studio export; failed builds do not corrupt existing outputs.
- Diagnostics carry stable `code`, `severity`, `message`, optional `pageId`/`nodeId`/details.
- Content/data error categories include:
  - documents: `DOC_INVALID`, `DOC_DUPLICATE_ID`, `DOC_MISSING_FRAME`, `LAYOUT_OVERFLOW`;
  - theme/style: `THEME_INVALID`, `THEME_INVALID_COLOR`, `THEME_UNKNOWN_ROLE`, `THEME_REFERENCE_FOREIGN`, `THEME_UNKNOWN_FONT`, `THEME_UNKNOWN_SHADOW`, `THEME_UNKNOWN_TYPE`;
  - media/fonts: `ASSET_MISSING`, `ASSET_UNSUPPORTED`, `FONT_MISSING`;
  - tables: `TABLE_INVALID_STRUCTURE`;
  - formulas: `FORMULA_INVALID`;
  - charts/diagrams: `CHART_INVALID_DATA`, `CHART_UNSUPPORTED_TYPE`;
  - transitions/motion: `TRANSITION_UNSUPPORTED`, `MOTION_*`.
- Ignored optional modifiers do not produce blocking diagnostics. Unknown/malformed content is never classified as ignored.

## Project root assets

- Images: PNG, JPEG, GIF verified by bytes/dimensions. `image.src` and image backgrounds resolve under project root. Missing/invalid/out-of-root resources report asset diagnostics.
- Fonts: registered references resolve through the font cache/download library. `{ file }` font definitions resolve under project root and feed the same font parser, subset/embed pipeline.
- Runtime/project assets remain separate from source packages; bundled font binaries are never shipped.
