# FaSlide Architecture

## 1. Pipeline

```text
project/deck.ts (+ theme.ts, data/*, lib/*, ui/*, pages/*)
  -> @faslide/sdk          serializable authoring schema + thin builders
  -> @faslide/compiler     load -> validate -> resolve -> lower -> layout -> capability check
  -> @faslide/ir           resolved, renderer-agnostic Scene
  -> @faslide/pptx         native OOXML package
  -> @faslide/build        compile + write + atomic output
  -> @faslide/render       scene-web HTML in headless Chrome/Edge -> per-page PNG
  -> @faslide/cli          argument parsing and human-readable output
```

The SDK performs no layout, file I/O, or semantic validation. Builders create plain
objects with explicit `kind` fields and structured theme references.

Authoring functions are ordinary synchronous TypeScript functions evaluated while
the project module graph loads. They generate plain authoring data before
normalization; the compiler never executes or stores functions.

The compiler normalizes once and lowers authoring semantics into IR. Scene contains only resolved values: actual colors,
concrete font faces, numeric geometry, complete text roles, table cells, chart data,
and logical runs.

The public authoring contract is documented in the
[API Reference](../skill/faslide/references/api.md).

## 2. Packages

| Package | Responsibility |
|---|---|
| `@faslide/contracts` | Pure semantic primitives, units, diagnostics, capabilities, font reports, preset-shape metadata. |
| `@faslide/sdk` | Public authoring schema, types, and builders. Depends only on contracts. |
| `@faslide/ir` | Resolved Scene and theme/chart contracts. No SDK or exporter dependencies. |
| `@faslide/compiler` | Project loading, validation, theme/style resolution, semantic lowering, layout, diagnostics, capability reports. |
| `@faslide/pptx` | Pure OOXML serializer. Consumes IR and resources; returns bytes plus font embedding report. |
| `@faslide/build` | Stable build facade: compile, write, atomic output, capability/font reports. |
| `@faslide/scene-web` | Read-only browser projection of Scene into DOM and SVG. |
| `@faslide/render` | Compiles a deck, renders the Scene through scene-web in a headless Chromium browser (CDP), and writes per-page PNGs. |
| `@faslide/gallery` | Static gallery builder, source scanner, manifest/Scene Bundle output, and local server. |
| `@faslide/fonts` | Font registry/cache, parsing, shaping, subsetting, and embedding. |
| `@faslide/core` | Low-level ZIP and MathML utilities only. |
| `@faslide/cli` | Build/resource commands, version checks, and Skill lifecycle management. |

## 3. Compiler stages

### Load

Resolve the entry, bundle the TypeScript module graph with esbuild, import it fresh,
and validate the default export.

### Normalize

Validate schema shapes, unknown keys, ranges, theme references, IDs, animation
targets, and capability constraints. Produce the internal document model.

### Resolve

Materialize theme defaults, resolve colors/fonts/styles, load assets and fonts,
resolve chart data, and convert equations to MathML.

### Layout

Expand `Container`, measure text, size tables, compute group-local coordinates, and
produce Scene. Measured overflow is a warning; invalid geometry is an error.

### Export

The PPTX writer projects Scene into native slides, DrawingML, ChartML/ChartEx, OMML,
embedded fonts, relationships, and package parts. It does not re-layout or resolve
themes. Image format encoding is centralized in the PPTX image module; SVG pictures
serialize through `asvg:svgBlip`.

### Render

`@faslide/render` compiles the same Scene, inlines Scene resources (images and fonts as
data URLs) into one self-contained page, and captures each page with the headless
Chrome/Edge/Chromium DevTools protocol. It writes `<deck>/render/<pptx-name>-NN.png`
(no HTML deliverable). Every native capability must render in scene-web as well as in
the PPTX writer; the browser preview is the single visual verification path.

## 4. Scene contract

Scene is versioned and renderer-agnostic. It contains:

- slide size and metadata;
- resolved theme and asset manifest;
- pages with backgrounds, nodes, notes, transitions, and animation;
- shapes, pictures, tables, charts, equations, and native groups;
- resolved connector geometry (frame, flips, optional `stCxn` / `endCxn` binding);
- resolved paints (solid, linear/radial gradient, pattern) and glow effects;
- logical text runs and measurement lines;
- numeric geometry and resolved paints.

Scene is an internal/export contract, not a presentation deliverable.

Scene must not contain exporter-specific serialized data. For example, motion paths remain pixel offsets in IR; the PPTX writer converts them to OOXML slide fractions.

## 5. Extensibility

- New authoring node: schema/type → builder → normalizer → resolver/layout → Scene node → writer.
- New chart family: chart spec union → chart resolver → PPTX chart writer.
- New exporter: consume Scene through a stable exporter interface.
- New resource source: implement a resource provider without changing compiler semantics.

The project avoids a generic plugin registry until multiple real implementations
require it.
