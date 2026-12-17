# FaSlide Architecture

> Authoring contract: [SKILL.md](../skill/faslide/SKILL.md) and [API reference](../skill/faslide/references/api.md).

## 1. Pipeline

```text
project/deck.ts (+ pages/*.ts, theme.ts, components/*.ts) + project-root assets
  -> @faslide/sdk          pure Authoring values (DeckSpec, Theme handles, node specs)
  -> @faslide/compiler     normalize -> materialize theme -> layout
                           -> chart/formula resolution -> capability elision
  -> Scene                 single finalized render contract
       └─ @faslide/pptx    native OOXML + OMML + ChartML + ChartEx + embedded workbook
```

- Layout is computed once at compile time; the PPTX writer consumes only Scene.
- `Source` -> Scene is deterministic for identical input/assets/fonts. Diagnostics are errors; unsupported optional refinements are ignored before Scene, never at export time.
- `Scene` is the shared contract between the compiler and every current or future output backend.
- `deck.ts` and its imported page modules are the authoring source.

## 2. Packages

| Package | Responsibility |
|---|---|
| `@faslide/sdk` | Public authoring API. Pure data builders, theme/style handles and shared default definitions. No compiler/Scene/persistence types. The `icons` subpath owns the generated Lucide catalog and does not import the root. |
| `@faslide/compiler` | Project module loading (fresh bundled graph per compile), author normalization, theme materialization, validation, layout, motion, chart/formula resolution and final Scene. No OOXML/ChartML/OMML/workbook generation. |
| `@faslide/pptx` | Native OOXML writer + ChartML/ChartEx parts, formula MathML→OMML, embedded xlsx workbook, EOT font parts and slide timing. Does not import compiler or sdk. |
| `@faslide/fonts` | Font parsing/shaping, registry/cache/download, TrueType subsetting, EOT/OTF embedding. |
| `@faslide/components` | Optional higher-level helpers (`metricCard`, `footer`) built only on public SDK. No implicit deck theme reads. |
| `@faslide/core` | Internal shared contracts: units, diagnostics, resolved Theme/Scene types, color and chart helpers, and the shared MathML XML utility subpath. Not a public authoring API. |
| `@faslide/cli` | `faslide` executable: project build, read-only resource lists, explicit resource fetch, and authoring-skill installation. Resource names come from the same SDK definitions used by authors. |

## 3. Authoring model

- All builders take one options object and return tagged author values. Builders do not normalize or perform semantic validation. `defineDeck` returns the `DeckSpec` consumed by compiler.
- Theme references (`theme.colors.primary`, `theme.fonts.heading`, `theme.textStyles.display`, `theme.surfaceStyles.card`, `theme.spacing.md`, `theme.radii.card`, `theme.shadows.soft`, `theme.chartStyles.editorial`) are typed objects carrying theme identity. Direct `#RRGGBB` colors and numeric values are local exceptions. Compiler rejects foreign/invalid references.
- Theme inputs are merged with documented neutral defaults at materialization. `colors` requires the existing semantic keys and accepts custom names; `chartPalettes` is separate from colors. `fonts` accepts exact canonical library family strings or project-local `{file}` TTF/OTF descriptors only. Text/surface/table/chart styles may be named in the theme or locally defined with `defineTextStyle` etc. Node font properties accept only theme-bound handles.
- SDK construction is pure handle creation. The compiler owns the only theme materializer and reads the shared default definitions from the SDK's internal defaults module. `@faslide/core` holds only resolved theme contracts and shared color resolution.
- Text/style resolution: inline span/paragraph overrides → node explicit props → explicitly referenced style recipe → neutral baseline. `undefined` inherits; `null` clears paint/stroke/shadow where allowed. Unstyled text uses an internal neutral baseline, not the deck theme. Unstyled tables/charts use neutral baseline palettes/fonts, not author theme defaults.
- Theme handles are not automatically applied. Components accept explicit styles/values and use their own neutral baseline when omitted.
- Native groups and layouts use canvas coordinates. Compiler recursively expands nested layout containers inside a group, derives explicit/auto group bounds, then converts children to native group-local coordinates. Layout containers themselves dissolve from Scene.
- Motion is declared inline on nodes (`motion` or array). Playback order is document traversal order. Unsupported targets (formula-bearing objects, children inside native groups, layout containers) are ignored before Scene. Whole-group motion works for ordinary groups.

### Capability handling

- Content errors (missing/unsupported assets, malformed color/number/style references, invalid LaTeX, invalid chart data/merge structure, missing frames, layout overflow) produce compiler diagnostics and block writes.
- Fillable/normalize cases: nested layouts/auto groups; source order/id normalization; text precedence; custom theme fonts/styles; chart style palette/typography; classic and ChartEx chart types.
- Default ignored optional modifiers (tests assert no blocking and consistent Scene):
  - native chart/table whole-object `opacity` (Scene opacity = 1);
  - group opacity when descendants include native table/chart/formula (whole group ignored; ordinary shape-only groups keep opacity);
  - motion on formula nodes, formula-bearing shapes/tables/groups or children inside native groups; layout-container motion;
  - `combo` secondary-axis requests render on the primary axis;
  - path `fillRule: "evenodd"` (non-zero winding is used);
  - span `size`/`tracking` overrides (use paragraph/text style); other inline styling comes from the supported span properties.
- All of the above decisions are applied before Scene is final; exporters consume the finalized contract.

## 4. Multi-file projects & loading

- Directory entry resolves `deck.ts`; file entries are TypeScript or JavaScript modules.
- Page modules are normal imports composed explicitly by the main file. Root is the entry directory; images/fonts paths are root-relative and confined to project root.
- Each compile bundles the entry module graph with esbuild into a fresh temporary ESM file and imports it, so edits to imported pages/components are evaluated on the next build. In packaged CLI builds SDK/components imports remain external and are resolved to runtime packages by Node register hooks.
- `compileProject(entry)` is the single project pipeline: load code graph, normalize/materialize, load root assets, load fonts and compile Scene. Compilation is offline by default; library font downloads require an explicit opt-in and the CLI never enables it during `build`.

## 5. Tooling and assets

- `scripts/build-cli.mjs` bundles the CLI from `packages/cli/src/bin.ts`; `scripts/package-runtime.ts` packages the CLI, fonts registry, Skill and `packages/{core,sdk,components}` for the installed runtime.
- Fonts are registry-defined metadata plus local cache and explicit `faslide fonts fetch`; no font binaries ship. Library font strings match the canonical registered `family` exactly. Custom project fonts use `{ file }`, gain their family metadata from the font bytes, and flow into the same EOT pipeline. Decks choose `fontEmbedding: "none" | "subset" | "full"` in `defineDeck`; it defaults to `"subset"` (a used-glyph MTX subset of the faces actually used by Scene), `"none"` is explicit, and `"full"` embeds complete used faces.
- Third-party runtime code is limited to fontkit/HarfBuzz, tsx/esbuild tooling, vendored KaTeX/OMML converter; see [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
