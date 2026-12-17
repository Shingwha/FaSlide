# 接口契约 — LIVE（2026-12-17 重构实施后）

以代码导出签名为最终事实；本文件记录已交付边界和已知偏差。

## SDK `@faslide/sdk` 根导出（LIVE）

运行时白名单：

```text
defineTheme defineTextStyle defineSurfaceStyle defineTableStyle defineChartStyle
solid linearGradient stroke shadow
defineDeck section slide
paragraph span inlineMath text
shape rect roundRect ellipse path presetShape line
image cell table formula chart diagram
stack row grid group
```

- 内部文件：`theme.ts`（句柄/纯构造）、`authoring.ts`（作者节点/文档构造）、`presets.ts`（81 preset 原生路径）、`icon-library.ts`。
- 主题返回 `Theme` 的 `colors/fonts/spacing/radii/strokeWidths/shadows/chartPalettes/textStyles/surfaceStyles/tableStyles/chartStyles` 句柄记录；自定义 key 以字符串索引的类型化记录提供（运行时 compiler 校验收敛，非字面量键补全）。
- 作者节点统一单参数对象；`text`/`shape` 等构造器不做语义验证（`libraryIcon` 未知名称立即 TypeError；`presetShape` 未知名称立即 TypeError）。
- 所有节点可选 `id`/`motion`/`opacity`；文本节点和带文字形状支持结构化段落、span、inlineMath；无旧 role/marks 字符串 API。
- 样式解析：inline span/paragraph explicit > node explicit > referenced style > neutral baseline；`undefined` inherits；paint/shadow `null` clears。
- Theme 定义不生效直到显式传句柄给节点/组件；未引用主题值不改变 Scene。未指定 style 的 text/table/chart 采用中立基线。
- `span` 仅 font/color/italic/underline；paragraph/text 支持 font,size,lineHeight,tracking,italic,underline,color,style。span size/tracking 忽略且不在公开类型。
- Shapes：`appearance` 接受 surface style；`fill/stroke/shadow/radius` 等显式优先；`roundRect.radius` 接受数字/RadiusRef 默认 12。路径 `fillRule` 不进入 normalized/Scene（固定非零 winding）。
- Charts: discriminant union per type, single object. `combo` secondary axis accepted/no error but primary-axis lowering. Waterfall native stacked-bar approximation. Diagrams separate `diagram()` type union.
- Motion: inline per node, 14 effects, playback traversal order; no target id/slide.animations. Unsupported targets (formula, inner group children, layout containers) filtered before Scene without diagnostics.
- Group: children in canvas coordinates, nested layout expanded by compiler, bounds auto-derived if box omitted; children inside native group cannot animate individually; group opacity ignored if unsupported descendant.

## `@faslide/sdk/icons`（LIVE）

仅导出 `libraryIcon({name, box?, color?, strokeWidth?, opacity?, id?, motion?})`, `LIBRARY_ICON_NAMES`, `LibraryIconName`；实现不反向导入根 SDK。未知名立即 TypeError。默认中性描边 `#111827` 宽 2，fill null，box28×28。

## `@faslide/components`（LIVE）

- `metricCard(props)` → `ShapeSpec`（roundRect）；支持 label/value/detail、appearance、fill、radius、label/value/detailStyle、label/value/detailColor。无主题隐式读取；默认组件自身中性外观。
- `footer(props)` → `AuthorNode[]`；支持 box/text/page/total/style/color/ruleColor。无主题隐式读取。
- 不依赖 compiler/core 内部 normalized 类型（仅 @faslide/sdk 公共 API）。

## `@faslide/compiler`（LIVE）

```ts
compileDeck(source: DeckSpec, options?: {assets?, fonts?}): Promise<CompileResult>
compileOrThrow(source: DeckSpec, options?): Promise<CompileResult>
compileNormalizedDeck(doc: DeckDoc, options?): Promise<CompileResult> // INTERNAL phase entry for project pipeline
compileProject(entryOrDir: string, options?): Promise<CompiledProject>
loadDeckEntry(entryOrDir: string): Promise<{source: DeckSpec, entryPath, rootDir}>
loadThemeFonts(theme: Theme, assets?): Promise<FontRegistry>
```

- `compileDeck` normalizes author theme/nodes, merges normalization + Scene diagnostics, then compiles. `compileProject` loads fresh bundle → normalize → project-root assets → fonts → normalized compile; returns `{doc normalized, baseDir, assets, fonts, result, entryPath}`. `doc` is internal normalized only.
- Removed: `compileDocument`, all document normalize/serialize/create/validation exports, `buildChartParts`, `chartFrameXml`, `mathmlToOmml` from compiler. Chart runtime resolution/layout/motion/formulas remain.
- `compileNormalizedDeck` exported only for internal project orchestration; not public author API.

## `@faslide/pptx`（LIVE）

- `writePptx(scene, resources, options)`, `writePptx` helpers existing; owns `src/charts/{chartml,frame,parts,workbook,internal,xml}.ts` and `src/formula/{mathml2omml,...}`. `mathmlToOmml` re-exported from pptx root for tests/internal.
- package dependency: core + fonts only. No compiler or sdk dependency.

## Packages / Studio（LIVE）

- sdk→core only; compiler→sdk/core/fonts/esbuild; pptx→core/fonts; components→sdk; studio-server→compiler/core/fonts/pptx. `@faslide/core` remains internal shared types/theme/units/zip.
- Studio server code-only; no managed document model/routes (`POST /api/projects`, `PUT .../document`, `POST .../assets`, PNG/PDF export are 404). Keeps project list/read, SSE, recompile, export + latest, fonts, image resources.
- Studio app read-only: Home fonts/storyboard/present/export; editing files/dialogs/panels removed; no document/save state.
- CLI `build <entry|dir>` accepts TS/JS/MJS code only; JSON rejected. `studio` code-only. `fonts` and `skill install` retained.
- Loader bundles entry graph fresh on every load using esbuild; SDK/components external in bundled runtime via registerHooks, bundled in source/test mode. Runtime deps include esbuild; runtime archive ships SDK/core/components sources.

## Capability decisions（LIVE）

- Filled: nested layouts/auto groups & canvas coordinates; custom theme fonts/styles, neutral theme-independent baselines; rich text structured spans; unified error flow; multi-file hot reload.
- Ignored by default before Scene: native chart/table whole opacity; unsupported group opacity; formula-bearing/group-child/layout motion; combo secondary-axis request (primary-axis drawing); path evenodd; span size/tracking; optionally unsupported surface/table/chart fields fall back to supported defaults.
- Retained explicit lowerings: waterfall stacked-bar approximation; heatmap/treemap/sunburst/sankey native shape diagrams.
- Not implemented despite original target: true OOXML dual-axis rendering for combo secondary axis (explicit ignored fallback); alpha lowering for chart/table/group opacity (explicitly ignored); literal-union custom theme key completion (runtime/type-indexed handles only).
- Content/data errors still produce diagnostic errors and prevent output.
