# FaSlide 3D API Refactor Spec

Status: Experimental / internal only — not part of the stable skill or public documentation contract.

Scope: Static, code-driven 3D models rendered as native editable PowerPoint shapes, with a clean path to future native 3D export.

Implementation note: work on `explore/static-vector-3d`. Do not commit or push unless explicitly requested.

## 1. Goal

Create a small, consistent public API for placing 3D models in FaSlide slides:

```ts
model3D({
  src: "./assets/reactor.glb",
  box: [56, 180, 760, 420],
  objectFit: "contain",
  view: {
    angle: "iso",
    projection: "perspective",
    explode: 0.65,
  },
  style: {
    base: theme.modelStyles.technical,
    color: "theme",
    surface: "solid",
    edges: "feature",
    lighting: "studio",
    shadow: "ground",
    atmosphere: "none",
  },
  animation: { effect: "fadeIn", duration: 600 },
});
```

The public API must follow existing FaSlide conventions:

- `src` for project-relative assets.
- `box / frame / size` for layout.
- `style` for appearance, with `base` theme references.
- `animation / opacity / id / name` for common visual behavior.
- Synchronous authoring functions.
- Compiler-side asset loading and validation.
- Structured diagnostics instead of silent degradation.

## 2. Non-goals

The first implementation does not include:

- PowerPoint native 3D model objects.
- Skinning, skeletal animation, morph targets, animation clips.
- Photo-textured PBR materials or custom shaders.
- Physics, particles, or continuous 3D simulation.
- A general-purpose 3D editor.
- Browser WebGL rendering for native 3D models.

These are extension points, not part of the initial public contract.

## 3. Design Principles

1. **One authoring node:** `model3D()` returns one serializable node.
2. **Small public surface:** common pages use six high-level style dimensions.
3. **Theme-owned style:** reusable appearances live in `Theme.modelStyles`.
4. **Low-level power stays internal:** full renderer controls live in `@faslide/3d`.
5. **Layout is not camera:** `box + objectFit` replaces `centerX / centerY / scale / autoFrame`.
6. **View is not style:** camera, projection, part filtering and explode belong to `view`.
7. **Assets resolve in Compiler:** SDK performs no file I/O.
8. **Vector first:** default output is native Freeform / Line / Group.
9. **Future native export:** the internal scene graph must be reusable by a later native 3D writer.
10. **No dual long-term API:** legacy fields exist only during migration and are removed afterwards.

## 4. Public API

### 4.1 Builder

```ts
function model3D(input: Model3DInput): Model3D;
```

### 4.2 Node

```ts
interface Model3D extends VisualProps {
  kind: "model3D";
  src: string;
  frame?: Rect;
  size?: Size;
  objectFit?: "contain" | "cover";
  view?: Model3DView;
  style?: Model3DStyleLike;
  alt?: string;
}
```

`Model3D` follows `Picture` and `Group` conventions:

- `id`, `name`, `animation`, `opacity` come from `VisualProps`.
- `box` and `frame` are aliases in `Model3DInput`.
- `size` is only valid as a direct `Container` child.
- Default `objectFit` is `contain`.
- `alt` describes the model for accessibility.

### 4.3 Input

```ts
type Model3DInput = Omit<Model3D, "kind" | "frame"> & {
  box?: BoxInput;
  frame?: BoxInput;
};
```

### 4.4 View

```ts
type Model3DAngle =
  | "iso"
  | "front"
  | "top"
  | "side"
  | { yaw: number; pitch: number; roll?: number };

interface Model3DView {
  angle?: Model3DAngle;
  projection?: "orthographic" | "perspective";
  explode?: number | Record<string, Point3D>;
  parts?: readonly string[];
}
```

Rules:

- `explode: 0` is the assembled/original view.
- Positive `explode` scales part metadata explode vectors.
- A record overrides vectors per part.
- `parts` filters visible parts without changing the source asset.
- `angle` presets are deterministic and documented.
- Public camera controls do not include `centerX`, `centerY`, `scale`, `distance`, or `autoFrame`.

### 4.5 Style

```ts
type Model3DColorMode = "source" | "theme" | "mono";
type Model3DSurfaceMode = "solid" | "clay" | "xray";
type Model3DEdgeMode = "none" | "feature" | "all";
type Model3DLightingPreset = "flat" | "studio" | "dramatic";
type Model3DShadowPreset = "none" | "soft" | "ground";
type Model3DAtmospherePreset = "none" | "mist";

interface Model3DStyleInput {
  base?: Model3DStyleRef;
  color?: Model3DColorMode;
  surface?: Model3DSurfaceMode;
  edges?: Model3DEdgeMode;
  lighting?: Model3DLightingPreset;
  shadow?: Model3DShadowPreset;
  atmosphere?: Model3DAtmospherePreset;
  palette?: readonly ColorValue[];
}

type Model3DStyleLike = Model3DStyleInput | Model3DStyleRef;
```

`Point3D` is added next to the existing 2D `Point` type:

```ts
interface Point3D {
  x: number;
  y: number;
  z: number;
}
```

The six dimensions are orthogonal:

| Dimension | Answers |
|---|---|
| `color` | Where do colors come from? |
| `surface` | Is the surface solid, clay-like, or transparent? |
| `edges` | Which edges are visible? |
| `lighting` | How is the form lit? |
| `shadow` | What shadow treatment is used? |
| `atmosphere` | Is depth fog applied? |

## 5. Theme API

### 5.1 Theme definition

```ts
interface ThemeDefinition {
  // existing fields...
  modelStyles?: Record<string, ThemeModel3DStyleInput>;
}
```

```ts
type DefaultModel3DStyleName =
  | "plain"
  | "technical"
  | "clay"
  | "xray"
  | "hero";

interface ThemeModel3DStyleInput {
  base?: string | Model3DStyleRef;
  color?: Model3DColorMode;
  surface?: Model3DSurfaceMode;
  edges?: Model3DEdgeMode;
  lighting?: Model3DLightingPreset;
  shadow?: Model3DShadowPreset;
  atmosphere?: Model3DAtmospherePreset;
  palette?: readonly ThemeColorValue[];
  advanced?: Partial<ResolvedModel3DRenderSettings>;
}
```

`advanced` is optional and intended for theme authors who need fine-grained control. Ordinary slides never need it.

### 5.2 Theme handles

```ts
interface Theme {
  // existing handles...
  modelStyles: Readonly<Record<string, Model3DStyleRef>>;
}
```

Usage:

```ts
style: theme.modelStyles.technical;
```

Patch usage:

```ts
style: {
  base: theme.modelStyles.technical,
  color: "mono",
  shadow: "none",
};
```

### 5.3 Built-in default styles

The theme resolver provides built-in roles when the user does not define them:

- `plain`: solid, source color, studio lighting, no edges, no shadow.
- `technical`: theme color, solid, feature edges, hidden-line enabled, studio lighting, soft shadow.
- `clay`: mono/clay surface, studio lighting, no edges, soft shadow.
- `xray`: mono/xray surface, all edges, flat lighting, no shadow, mist.
- `hero`: theme color, solid, feature/silhouette edges, dramatic lighting, ground shadow, mist.

Built-ins are defaults, not a preset dump. User themes override them by name.

### 5.4 Style resolution rules

- `base` selects a named same-theme style.
- Explicit fields patch the base.
- Nested advanced defaults merge deeply; a partial `shadow` patch never erases unrelated shadow defaults.
- Colors use `ColorValue`; edge strokes reuse `StrokeValue`; shadows reuse `ShadowValue` where applicable.
- Foreign theme references produce `THEME_REFERENCE_FOREIGN`.
- Unknown roles produce `THEME_UNKNOWN_ROLE`.
- Unknown options produce `UNKNOWN_OPTION`.

## 6. Package Boundaries

### 6.1 `@faslide/3d-core`

Responsibilities:

- Canonical 3D scene types.
- Vector math and camera projection.
- GLB / OBJ / STL importers.
- Scene graph flattening and transform composition.
- Metadata application.
- Degenerate-face cleanup.
- Coplanar merging.
- Face budgets and validation.
- Deterministic IDs.

No FaSlide authoring nodes and no PPTX writing.

### 6.2 `@faslide/3d-vector`

Responsibilities:

- Resolve high-level style presets into full render settings.
- Project meshes into 2D.
- Depth sorting and optional backface culling.
- Depth-buffer visibility culling for opaque faces; transparent/x-ray passes retain hidden faces.
- Multi-light shading and quantization.
- Feature/silhouette edge extraction.
- Approximate hidden-line removal.
- Screen-space and ground shadows.
- Depth fog.
- Convert rendered geometry into FaSlide `path`, `line`, and `group` authoring nodes.

This package is the low-level escape hatch and may expose advanced controls that the public SDK does not.

### 6.3 Future `@faslide/3d-native`

Not implemented in the first phase. It will consume the same canonical scene graph and emit PowerPoint native 3D model parts.

### 6.4 SDK

The SDK only contains:

- `Model3D` authoring types.
- `model3D()` builder.
- `Model3DStyleRef` and theme handles.
- Public enums and input types.

The SDK must not import `@faslide/3d-core` or `@faslide/3d-vector` runtime code.

### 6.5 Dependency rules

```text
sdk ◄──────── compiler ──────► 3d-core
 ▲             │                ▲
 │             └──────► 3d-vector
 │                            │
 └────────────────────────────┘
```

- `3d-core` has no SDK dependency.
- `3d-vector` depends on `3d-core` and SDK authoring builders.
- Compiler depends on `3d-core` and `3d-vector`.
- PPTX writer consumes resolved Scene only.
- Scene-web consumes resolved Scene only.
- CLI packaging includes the new runtime packages.

## 7. Canonical 3D Scene

`Vec3` is the internal structural equivalent of the public `Point3D` type.

```ts
interface Scene3D {
  units?: string;
  parts: Part3D[];
  bounds?: Bounds3D;
}

interface Part3D {
  id: string;
  name: string;
  label?: string;
  faces: Face3D[];
  explode?: Vec3;
  color?: HexColor;
  opacity?: number;
  anchor?: Vec3;
}

interface Face3D {
  points: Vec3[];
  normal: Vec3;
  color: [number, number, number];
  opacity: number;
}
```

Rules:

- All transforms are flattened into world-space vertices.
- Units are normalized or explicitly reported.
- IDs are stable and derived from source node names or indices.
- Metadata is applied without mutating the parsed source.
- Invalid geometry is rejected or removed with deterministic diagnostics.

## 8. Import Pipeline

```text
src asset
  → format detection
  → parser
  → canonical Scene3D
  → metadata sidecar
  → optimization
  → style resolution
  → view resolution
  → vector rendering
  → authoring Group / Scene node
```

### 8.1 Supported formats

Phase 1:

- GLB 2.0 static meshes.
- OBJ geometry, normals, groups, negative indices.
- Binary STL.
- ASCII STL.

Format detection must use extension and content validation. Unsupported formats produce `MODEL_FORMAT_UNSUPPORTED`.

### 8.2 GLB scope

- POSITION, NORMAL, COLOR_0.
- Triangle primitives.
- Node hierarchy, TRS and matrix transforms.
- Base color factors and alpha.
- No textures, skins, morph targets, animation clips, or extensions in phase 1.

### 8.3 Metadata sidecar

A model may have a sidecar file such as `reactor.meta.json`:

```json
{
  "units": "meter",
  "parts": {
    "shell": {
      "label": "Shell",
      "explode": [1, 0, 0],
      "color": "#2563EB"
    },
    "core": {
      "label": "Core",
      "explode": [0, 1, 0],
      "color": "#E11D48"
    }
  }
}
```

Rules:

- Sidecar path is derived from the model path or explicitly configured.
- Missing sidecar is valid.
- Unknown part IDs produce a warning or diagnostic, not a crash.
- Metadata never changes mesh topology.
- `preserveTriangles: true` disables coplanar merging for mesh/topology showcases.

## 9. Compiler Integration

### 9.1 Normalize

Add `normalizeModel3D()` to the authoring normalizer.

Validation includes:

- `src` is a non-empty project-relative path.
- `box / frame / size` context is valid.
- `view.angle`, `projection`, `explode`, and `parts` are valid.
- `style` is a same-theme reference or valid patch.
- `alt` is a string when present.
- `animation` targets are eligible.
- Unknown options produce `UNKNOWN_OPTION`.

### 9.2 Resolve assets

Extend asset collection to include model resources:

- Model files are loaded only from inside the project directory.
- Missing files produce `MODEL_ASSET_MISSING`.
- Invalid content produces `MODEL_FORMAT_UNSUPPORTED` or `MODEL_INVALID_GEOMETRY`.
- Assets are content-hashed and stored in the asset manifest.
- Gallery bundles include model assets when native mode is enabled; vector mode may only need the expanded Scene.

### 9.3 Resolve model

```ts
resolveModel3D(node, ctx): SceneNode | SceneGroupNode
```

Vector mode:

1. Parse and optimize the model.
2. Resolve style and view.
3. Render to FaSlide shapes.
4. Return a `SceneGroupNode` with stable child IDs.

Future native mode:

1. Parse and optimize the model.
2. Resolve style and view.
3. Return a `SceneModelNode` referencing the model asset.

### 9.4 Scene contract

Add a future-ready node:

```ts
interface SceneModelNode extends SceneNodeBase {
  kind: "model3D";
  asset: string;
  view: ResolvedModel3DView;
  style: ResolvedModel3DStyle;
}
```

Vector mode does not need to serialize this node; it expands to groups. Native mode uses it later.

### 9.5 Web and PPTX exporters

- Vector mode expands to ordinary Scene groups, so `scene-web` and the PPTX writer need no 3D-specific rendering path.
- Native mode will require a new Scene node, a PPTX 3D-model writer, and a browser renderer or static fallback.
- Gallery bundles must include model assets only when a Scene node references them.

## 10. View Resolution

### 10.1 Layout to camera

`box + objectFit` determines the available viewport. The renderer computes:

- Camera target from model bounds unless explicitly overridden by metadata.
- Scale from `contain` or `cover`.
- Screen center from the box.
- Padding from a theme or default constant.

Public callers never set `centerX`, `centerY`, `scale`, or `autoFrame`.

### 10.2 Angle presets

| Preset | Yaw | Pitch | Roll |
|---|---:|---:|---:|
| `iso` | -0.55 | 0.32 | 0 |
| `front` | 0 | 0 | 0 |
| `top` | 0 | 1.5708 | 0 |
| `side` | 1.5708 | 0 | 0 |

Custom angles use radians.

### 10.3 Projection

- `orthographic` is the default for technical diagrams.
- `perspective` uses a fixed, documented distance or a theme-level advanced setting.
- Projection changes do not affect layout or style.

### 10.4 Explode

- Scalar `explode` multiplies metadata vectors.
- Record form overrides individual parts.
- `explode` is a view state, not a separate model or node.
- The same API supports static exploded diagrams and future animated explode timelines.

## 11. Style Resolution Details

### 11.1 Public presets to internal settings

The resolver expands high-level values into full internal settings:

```ts
ResolvedModel3DStyle {
  color: ResolvedColorStyle;
  surface: ResolvedSurfaceStyle;
  edges: ResolvedEdgeStyle;
  lighting: ResolvedLightingStyle;
  shadow: ResolvedShadowStyle;
  atmosphere: ResolvedAtmosphereStyle;
}
```

The advanced settings referenced by theme styles have this shape:

```ts
interface ResolvedModel3DRenderSettings {
  material: {
    shadeSteps: number;
    backfaceCull: boolean;
    opacity: number;
  };
  lighting: {
    key: Point3D;
    fill: Point3D;
    rim: Point3D;
    ambient: number;
    keyIntensity: number;
    fillIntensity: number;
    rimIntensity: number;
    specular: number;
    shininess: number;
  };
  edges: {
    color: ColorValue;
    width: number;
    opacity: number;
    featureAngle: number;
    hiddenLines: boolean;
    silhouette: boolean;
    depthWeight: number;
  };
  shadow: {
    color: ColorValue;
    opacity: number;
    offsetX: number;
    offsetY: number;
    layers: number;
    spread: number;
    ground: {
      enabled: boolean;
      opacity: number;
      layers: number;
      scale: number;
    };
  };
  atmosphere: {
    color: ColorValue;
    density: number;
  };
}
```

Example:

```ts
{
  color: "theme",
  surface: "solid",
  edges: "feature",
  lighting: "studio",
  shadow: "ground",
  atmosphere: "none",
}
```

resolves to internal values for:

- Base color source.
- Shade steps.
- Key/fill/rim directions and intensities.
- Specular and shininess.
- Edge width, opacity, feature angle, silhouette and hidden-line flags.
- Shadow type, opacity, offset, layers and ground flag.
- Fog color and density.

### 11.2 Advanced controls

Advanced controls remain available in `@faslide/3d-vector` and in theme style definitions, but are not required in ordinary page code.

Examples of advanced-only controls:

- `shadeSteps`
- `backfaceCull`
- `specular`
- `shininess`
- `featureAngle`
- `depthWeight`
- shadow `layers`, `spread`, `offsetX`, `offsetY`
- atmosphere `density`
- optimizer settings

### 11.3 Color and token rules

- Public style colors use `ColorValue`.
- Theme definitions use bare token names or hex values.
- Edge strokes use `StrokeValue` semantics.
- Shadows use `ShadowValue` semantics where possible.
- Raw hex values are allowed as explicit overrides, not as the default styling mechanism.

## 12. Diagnostics

New diagnostic codes:

| Code | Meaning |
|---|---|
| `MODEL_ASSET_MISSING` | Model file does not exist or escapes project root |
| `MODEL_FORMAT_UNSUPPORTED` | Unsupported model format |
| `MODEL_INVALID_GEOMETRY` | Non-finite, degenerate, or invalid mesh data |
| `MODEL_FACE_BUDGET_EXCEEDED` | Optimized mesh exceeds configured budget |
| `MODEL_PART_UNKNOWN` | View or metadata references an unknown part |
| `MODEL_STYLE_INVALID` | Invalid 3D style value |
| `MODEL_VIEW_INVALID` | Invalid camera, projection, explode, or part filter |
| `MODEL_NATIVE_UNSUPPORTED` | Native mode requested before implementation |

Existing codes remain in use:

- `UNKNOWN_OPTION`
- `VALUE_INVALID`
- `THEME_REFERENCE_FOREIGN`
- `THEME_UNKNOWN_ROLE`
- `DOC_MISSING_FRAME`
- `GROUP_COORDINATE_INVALID`
- `MOTION_TARGET_UNSUPPORTED`

Severity rules:

- Missing assets, invalid geometry, unsupported formats and exceeded budgets are errors.
- Unknown part IDs in optional metadata are warnings.
- Invalid style/view values are errors.
- Native mode requests before implementation produce `MODEL_NATIVE_UNSUPPORTED`.

## 12.1 Resource Budgets

Default compiler budgets:

- Maximum optimized faces per model instance: 5000.
- Maximum parts per model: 256.
- Maximum vector shapes per slide: 20000.

Budgets are deterministic and fail closed. The compiler never silently drops faces to meet a budget. High-poly sources must be decimated externally or optimized with coplanar merging before authoring.

## 13. Animation

Phase 1 uses existing FaSlide animation semantics:

```ts
animation: { effect: "fadeIn", duration: 600 }
```

The `Model3D` node may be animated as a whole group in vector mode. Individual mesh children are not public animation targets.

Future extension:

- `explode` can become a timeline track.
- Camera orbit can become a timeline track.
- Part visibility can become a timeline track.
- Native 3D animations can map to PowerPoint 3D effects.

## 14. Migration Plan

### Phase 1: Contracts and core package

- Add public types to SDK.
- Add `Theme.modelStyles`.
- Create `@faslide/3d-core`.
- Port GLB/OBJ/STL parsers and optimizer from the experiment.
- Add contract tests for canonical scene and diagnostics.

### Phase 2: Vector renderer package

- Create `@faslide/3d-vector`.
- Port projection, shading, edges, shadows, fog, and style resolution.
- Remove experiment-specific compatibility fields from the new package API.
- Add deterministic rendering tests.

### Phase 3: Compiler integration

- Add `model3D` builder export.
- Add authoring normalization.
- Add model asset collection.
- Add vector-mode resolution to Scene groups.
- Add diagnostics and asset manifest support.

### Phase 4: Gallery example

- Add a small fixture project using `model3D({ src, box, view, style })`.
- Add the independent 12-page `examples/gallery/3d-modeling` example.
- Use only `model3D({ src, box, view, style })` in page code.
- Verify output in desktop PowerPoint.

### Phase 5: Cleanup

- Delete legacy fields from the public API:
  - `edges`
  - `colorMode`
  - `palette`
  - `partColors`
  - `light`
  - `opacity`
  - `featureAngle`
  - `edgeColor`
  - `edgeOpacity`
  - `hiddenLines`
  - `backfaceCull`
- Delete `styleFromOptions()` compatibility translation.
- Keep low-level equivalents only in `@faslide/3d-vector`.

## 15. File-level Implementation Map

### SDK

- `packages/sdk/src/authoring.ts`
  - Add `Model3D`, `Model3DInput`, `Model3DView`, style types.
  - Add `model3D()` builder.
- `packages/sdk/src/theme.ts`
  - Add `Model3DStyleRef`, theme input and handles.
  - Add `modelStyles` to `ThemeDefinition` and `Theme`.
- `packages/sdk/src/index.ts`
  - Export builder and public types.

### Core

- `packages/core/src/types.ts`
  - Add future `SceneModelNode`.
  - Extend `SceneNode` union when native mode lands.

### Compiler

- `packages/compiler/src/authoring/normalize.ts`
  - Add `normalizeModel3D`.
- `packages/compiler/src/authoring/theme.ts`
  - Add model style resolution and same-theme validation.
- `packages/compiler/src/project/assets.ts`
  - Collect and load model assets.
- `packages/compiler/src/compile.ts`
  - Resolve vector mode to Scene groups.
  - Resolve native mode later.

### PPTX and Web

- `packages/pptx`
  - No change for vector mode beyond existing Group support.
  - Add native 3D model writer in a later phase.
- `packages/scene-web`
  - No change for vector mode.
  - Add native 3D rendering or static fallback in a later phase.
- `packages/gallery`
  - Bundle model assets when native mode references them.

### New packages

- `packages/3d-core/src/*`
- `packages/3d-vector/src/*`

### Tests

- `tests/unit/3d-*`
- `tests/integration/model3d.test.ts`
- `tests/fixtures/projects/model3d-deck/**`

### Gallery example

- `examples/gallery/3d-modeling`
  - Independent white-background, English, 12-page showcase.
  - Procedurally generated assets live in `assets/` and `scripts/`.
  - No experimental renderer or legacy camera fields are used by page code.

## 16. Testing Strategy

### Unit tests

- GLB/OBJ/STL parsing.
- Transform composition.
- Degenerate-face cleanup.
- Coplanar merge.
- Face budgets.
- Style preset expansion.
- Deep style patch merging.
- Angle presets and projection.
- Deterministic IDs.

### Integration tests

- `model3D()` schema roundtrip.
- Theme reference validation.
- Asset resolution and missing asset diagnostics.
- Vector expansion to Scene groups.
- Unknown option diagnostics.
- Container geometry context.
- Animation eligibility.
- Deterministic PPTX output.

### PPTX assertions

- Native Freeform / Line / Group nodes exist.
- No picture or native 3D model part is emitted in vector mode.
- Group IDs are stable.
- Shape count stays within budget.
- XML parts are valid.

### Manual verification

- Build a fixture deck with assembled, exploded, x-ray, hidden-line and perspective views.
- Export all slides through desktop PowerPoint.
- Inspect clipping, overlap, line weight, shadow, color and font behavior.

## 17. Acceptance Criteria

The refactor is complete when:

1. `model3D()` is exported from `@faslide/sdk`.
2. `Theme.modelStyles` works with `base` patch semantics.
3. GLB, OBJ and STL assets resolve through the Compiler.
4. Vector mode emits native editable PowerPoint shapes.
5. Public page code no longer needs `scene`, `camera.scale`, `centerX`, `centerY`, `autoFrame`, or manual ID prefixes.
6. Legacy fields are removed from the public API.
7. Advanced controls remain available only in the low-level package or theme definitions.
8. Diagnostics are structured and stable.
9. The 12-page gallery example builds through the new API.
10. Desktop PowerPoint rendering is manually verified.
11. `npm run typecheck`, `npm test`, and gallery checks pass.

## 18. Example Migration

Before:

```ts
vectorizeScene({
  id: "hero",
  scene,
  camera: { yaw: -0.45, pitch: 0.35, perspective: true, distance: 900 },
  style: renderPresets.cinematic,
  edges: "feature",
});
```

After:

```ts
model3D({
  src: "./assets/sculpture.glb",
  box: [376, 218, 528, 386],
  objectFit: "contain",
  view: {
    angle: { yaw: -0.45, pitch: 0.35 },
    projection: "perspective",
  },
  style: theme.modelStyles.hero,
  animation: { effect: "fadeIn", duration: 700 },
});
```

## 19. Deliberate Decisions

- Public API uses six orthogonal style dimensions.
- `model3D` is a new authoring node, not only a `group()` helper.
- Theme styles are the primary reuse mechanism.
- Built-in presets are defaults, not the only styling system.
- Explode is a view state, not a separate node.
- Annotations will be a separate future `label3D()` concept.
- Vector mode is the default and first implementation target.
- Native PowerPoint 3D export is future work.

## 20. Implementation Order

1. Public types and builder.
2. Theme model styles and resolver.
3. `@faslide/3d-core`.
4. `@faslide/3d-vector`.
5. Compiler asset and node integration.
6. Fixture deck.
7. Showcase migration.
8. Legacy cleanup.
9. Full validation and PowerPoint inspection.

## 21. Context Reset Handoff

When resuming implementation after a context reset:

1. Read this spec completely.
2. Inspect the reference implementation listed in section 15.
3. Confirm the current branch is `explore/static-vector-3d`.
4. Implement phases in the order listed in section 20.
5. Keep the public API limited to the shapes defined in section 4.
6. Do not commit or push unless explicitly requested.
7. Run `npm run typecheck`, focused tests, full tests, and PowerPoint rendering checks before reporting completion.
