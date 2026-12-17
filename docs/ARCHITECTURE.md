# FaSlide Architecture

> Authoring contract: [SKILL.md](../skill/faslide/SKILL.md) and [API reference](../skill/faslide/references/api.md).

## 1. Pipeline

```text
project/deck.ts (+ pages/*.ts, theme.ts, components/*.ts) + project-root assets
  -> @faslide/sdk          pure Authoring values (DeckSpec, Theme handles, node specs)
  -> @faslide/compiler     normalize -> materialize theme -> validate -> layout
                           -> chart/diagram/formula lowering -> capability elision
  -> Scene                 single finalized render contract
       ├─ @faslide/scene-web  browser DOM/SVG/MathML projection
       └─ @faslide/pptx       native OOXML + OMML + ChartML + embedded workbook
```

- Layout is computed once at compile time; the browser never reflows and the PPTX writer consumes only Scene.
- `Source` -> Scene is deterministic for identical input/assets/fonts. Diagnostics are errors; unsupported optional refinements are ignored before Scene, never at export time.
- Scene-web and pptx receive the same normalized result, so unsupported refinements cannot apply in just one backend.
- `deck.ts` and its imported page modules are the authoring source.

## 2. Packages

| Package | Responsibility |
|---|---|
| `@faslide/sdk` | Public authoring API. Pure data builders and theme/style handles. No compiler/Scene/persistence types. `icons` subpath owns the Lucide catalog generator path and does not import root. |
| `@faslide/compiler` | Project module loading (fresh bundled graph per compile), author normalization/theme materialization, validation, layout, motion, chart/diagram resolution, final Scene. No OOXML/ChartML/OMML/workbook generation. |
| `@faslide/pptx` | Native OOXML writer + ChartML parts, formula MathML→OMML, embedded xlsx workbook, best-effort EOT font parts, slide timing. Does not import compiler or sdk. |
| `@faslide/scene-web` | DOM/SVG/MathML projection of Scene; Studio preview. |
| `@faslide/fonts` | Font parsing/shaping, registry/cache/download, TTF subsetting, EOT/OTF embedding. |
| `@faslide/components` | Optional higher-level helpers (`metricCard`, `footer`) built only on public SDK. No implicit deck theme reads. |
| `@faslide/studio-server` | CLI + localhost HTTP/SSE; code-project discovery/loading, font library, PPTX export. Read-only with respect to authoring sources. |
| `@faslide/core` | Internal shared units/diagnostics/Scene/internal-theme contracts. Not a public authoring API. |
| `@faslide/studio` (app) | React preview: storyboards, presentation mode, animation playback, font tools and export. |

## 3. Authoring model

- All builders take one options object and return tagged author values. Builders do not normalize or perform semantic validation. `defineDeck` returns the `DeckSpec` consumed by compiler.
- Theme references (`theme.colors.primary`, `theme.fonts.heading`, `theme.textStyles.display`, `theme.surfaceStyles.card`, `theme.spacing.md`, `theme.radii.card`, `theme.shadows.soft`, `theme.chartStyles.editorial`) are typed objects carrying theme identity. Direct `#RRGGBB` colors and numeric values are local exceptions. Compiler rejects foreign/invalid references.
- Theme inputs are merged with documented neutral defaults at materialization. `colors` requires the existing semantic keys and accepts custom names; `chartPalettes` is separate from colors. `fonts` accepts registered font references or project-local `{file}` TTF/OTF descriptors. Text/surface/table/chart styles may be named in the theme or locally defined with `defineTextStyle` etc.
- Text/style resolution: inline span/paragraph overrides → node explicit props → explicitly referenced style recipe → neutral baseline. `undefined` inherits; `null` clears paint/stroke/shadow where allowed. Unstyled text uses an internal neutral baseline, not the deck theme. Unstyled tables/charts use neutral baseline palettes/fonts, not author theme defaults.
- Theme handles are not automatically applied. Components accept explicit styles/values and use their own neutral baseline when omitted.
- Native groups and layouts use canvas coordinates. Compiler recursively expands nested layout containers inside a group, derives explicit/auto group bounds, then converts children to native group-local coordinates. Layout containers themselves dissolve from Scene.
- Motion is declared inline on nodes (`motion` or array). Playback order is document traversal order. Unsupported targets (formula-bearing objects, children inside native groups, layout containers) are ignored before Scene. Whole-group motion works for ordinary groups.

### Capability handling

- Content errors (missing/unsupported assets, malformed color/number/style references, invalid LaTeX, invalid chart data/merge structure, missing frames, layout overflow) produce compiler diagnostics and block writes.
- Fillable/lang-normalize cases: nested layouts/auto groups; source order/id normalization; text precedence; custom theme fonts/styles; chart style palette/typography; classic and ChartEx chart types.
- Default ignored optional modifiers (tests assert no blocking and consistent Scene):
  - native chart/table whole-object `opacity` (Scene opacity = 1);
  - group opacity when descendants include native table/chart/formula (whole group ignored; ordinary shape-only groups keep opacity);
  - motion on formula nodes, formula-bearing shapes/tables/groups or children inside native groups; layout-container motion;
  - `combo` secondary-axis request currently draws on the primary axis (retained semantics, no error);
  - path `fillRule: "evenodd"` (non-zero winding only);
  - span `size`/`tracking` overrides (use paragraph/text style); unsupported inline properties are ignored.
- All of the above decisions are applied before Scene is final; exporters do not reject these author capabilities.

## 4. Multi-file projects & loading

- Directory entry resolves `deck.ts`; file entries are TypeScript or JavaScript modules.
- Page modules are normal imports composed explicitly by the main file. Root is the entry directory; images/fonts paths are root-relative and confined to project root.
- Each compile bundles the entry module graph with esbuild into a fresh temporary ESM file and imports it, so edits to imported pages/components are visible on the next compile (Studio SSE hot reload). In packaged CLI builds SDK/components imports remain external and are resolved to runtime packages by Node register hooks.
- Studio watches and compiles code projects, serves previews and exports PPTX files.

## 5. Tooling and assets

- `scripts/build-cli.mjs` bundles the CLI; `scripts/build-studio.mjs` builds Studio; `scripts/package-runtime.ts` packages CLI, Studio, fonts registry, Skill and `packages/{core,sdk,components}` for the installed runtime.
- Fonts are not bundled; registry/cache/download remain as documented in DEVELOPMENT. Custom project fonts flow into the existing EOT pipeline. Decks choose `fontEmbedding: "none" | "subset" | "full"` in `defineDeck`; it defaults to `"subset"` (a used-glyph MTX subset of only the faces actually used by Scene), `"none"` must be explicit to disable embedding, and `"full"` embeds complete used faces. The compiler stores that policy in Scene and exporters follow it.
- Third-party runtime code remains limited to fontkit/HarfBuzz, tsx/esbuild tooling, vendored KaTeX/OMML converter and React in Studio; see [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
