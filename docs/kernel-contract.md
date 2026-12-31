# FaSlide Kernel Contract

Status: implemented in 0.1.1. This document is the source of truth for the kernel refactor.

## 1. Package boundaries

- `@faslide/contracts`: pure semantic primitives, units, diagnostics, capabilities, preset-shape metadata.
- `@faslide/sdk`: authoring schema and thin builders. Depends only on contracts.
- `@faslide/ir`: resolved, renderer-agnostic Scene model and resolved theme/chart helpers.
- `@faslide/compiler`: load, validate, resolve, lower, layout, capability checks.
- `@faslide/pptx`: pure OOXML serializer. Consumes IR and resources only.
- `@faslide/build`: compile/export orchestration, atomic output, build reports.
- `@faslide/render`: Scene -> scene-web browser capture; never part of the PPTX path.
- `@faslide/core`: low-level ZIP and MathML utilities only.

No package may depend on a higher layer. In particular, contracts and IR must not depend on the SDK.

## 2. Units

- Authoring and IR geometry use logical pixels (`Px`).
- Animation time uses milliseconds (`Ms`).
- Opacity is a number in `[0, 1]`.
- The PPTX writer converts px to EMU/centipoints and px motion paths to OOXML slide fractions.
- Scene must not contain OOXML-specific serialized data such as `pathData`.
- Connector geometry is authored as anchors and resolved by the compiler into a frame,
  direction flips, and optional native binding metadata (`bindFrom` / `bindTo`).
- Paint is solid, linear gradient, radial gradient, or preset pattern; glow is a
  separate shape effect.

## 3. Geometry

- Positioned nodes use `frame: Rect`.
- Direct Container children use `size: Size`.
- Group children use non-negative group-local `frame`.

## 4. Styles and values

- All styles are patches: omitted fields inherit, `base` selects a named style, `"none"` clears a paintable value.
- Theme token strings are valid only inside `Theme(...)`.
- Outside Theme, use literal values or explicit theme handles.
- Theme handles are opaque references and must not be spread into style objects.
- `opacity` is a visual-node property, not a style property.
- `textAlign` belongs to paragraphs or text frames, not plain text nodes.

## 5. Equations

- Native equations use Cambria Math.
- Equation IR contains LaTeX, MathML, fontSize, color, alignment and opacity only.

## 6. Charts

Chart specs are discriminated by data family:

- category charts: require `categories`
- circular charts: require `categories` and one series
- XY charts: scatter/bubble use `xValues` and `values`; `categories` is omitted
- hierarchy charts: use `nodes`

XY validation:

- `xValues.length === values.length`
- bubble also requires `sizeValues.length === values.length`

ChartEx uses `maxDepth`; deeper nodes roll up into their parent.

Waterfall is explicitly reported as an approximation.

## 7. Chart styles

Chart styles share semantic roles with text and shapes:

- palette
- chartArea / plotArea surfaces
- title / legend text roles
- category / value axes
- major / minor gridlines
- series defaults and per-series overrides
- data labels
- point colors for circular charts

Data-label positions are chart-type specific. The compiler validates each combination and falls back to the chart default with a capability diagnostic.

The same semantic style is projected to ChartML and ChartEx.

## 8. Animation

Animation specs are split into:

- instant: `appear`, `disappear`; `duration` is forbidden
- timed: fade/fly/wipe/zoom/pulse/grow/spin/motionPath
- path: motion paths use pixel offsets in authoring and IR

`delay` is valid for all effects.

## 9. Capabilities and diagnostics

Every feature has an explicit support level: `native`, `approximation`, or `unsupported`.

- Compiler emits capability diagnostics and a capability report.
- Writer assumes valid IR and emits only serialization/internal errors.
- The public authoring schema exposes only supported fields.

## 10. Fonts

Build results include a font embedding report with requested mode, used faces, embedded state, byte counts and failure reasons.

## 11. Schema versioning

0.1.1 publishes contracts, IR, compiler, and writer as one versioned line. Consumers should use package versions from the same release.

The authoring document, DeckDoc, and Scene share one format generation (`SCHEMA_VERSION` in `@faslide/contracts`), bumped only when their serialized shape changes incompatibly. Gallery manifests and Scene Bundles are build artifacts rebuilt and deployed together with the gallery app, so they carry no schema version and are validated structurally.
