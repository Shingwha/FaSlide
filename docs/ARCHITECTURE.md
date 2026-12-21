# FaSlide Architecture

## 1. Pipeline

```text
project/deck.ts (+ theme.ts, data/*, lib/*, ui/*, pages/*)
  -> @faslide/sdk          serializable authoring schema + thin builders
  -> @faslide/compiler     load -> normalize -> resolve -> layout
  -> Scene                 resolved, renderer-agnostic document
  -> @faslide/pptx         native OOXML package
  -> @faslide/build        compile + write + atomic output
  -> @faslide/cli          argument parsing and human-readable output
```

The SDK performs no layout, file I/O, or semantic validation. Builders create plain
objects with explicit `kind` fields and structured theme references.

Authoring functions are ordinary synchronous TypeScript functions evaluated while
the project module graph loads. They generate plain authoring data before
normalization; the compiler never executes or stores functions.

The compiler normalizes once. Scene contains only resolved values: actual colors,
concrete font faces, numeric geometry, complete text roles, table cells, chart data,
and logical runs.

The public authoring contract is documented in the
[API Reference](../skill/faslide/references/api.md).

## 2. Packages

| Package | Responsibility |
|---|---|
| `@faslide/sdk` | Public schema, types, and builders. No compiler or Scene types. |
| `@faslide/compiler` | Project loading, normalization, theme/style resolution, chart/formula resolution, layout, diagnostics, and Scene. |
| `@faslide/pptx` | Native OOXML writer. Consumes Scene and resources only. |
| `@faslide/build` | Stable build facade: compile, validate, write PPTX, atomic output. |
| `@faslide/scene-web` | Read-only browser projection of Scene into DOM and SVG. |
| `@faslide/gallery` | Static gallery builder, source scanner, manifest/Scene Bundle output, and local server. |
| `@faslide/fonts` | Font registry/cache, parsing, shaping, subsetting, and embedding. |
| `@faslide/core` | Internal contracts, units, diagnostics, theme helpers, ZIP and MathML utilities. |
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
themes.

## 4. Scene contract

Scene is versioned and renderer-agnostic. It contains:

- slide size and metadata;
- resolved theme and asset manifest;
- pages with backgrounds, nodes, notes, transitions, and animation;
- shapes, pictures, tables, charts, equations, and native groups;
- logical text runs and measurement lines;
- numeric geometry and resolved paints.

Scene is an internal/export contract, not a presentation deliverable.

## 5. Extensibility

- New authoring node: schema/type → builder → normalizer → resolver/layout → Scene node → writer.
- New chart family: chart spec union → chart resolver → PPTX chart writer.
- New exporter: consume Scene through a stable exporter interface.
- New resource source: implement a resource provider without changing compiler semantics.

The project avoids a generic plugin registry until multiple real implementations
require it.
