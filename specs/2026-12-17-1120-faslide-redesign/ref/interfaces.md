# 接口契约（实施中同步；最终以代码签名为准）

状态标记：`DRAFT` 设计定稿待实现 / `LIVE` 已实现并验证。不得在没有更新本文件的情况下让后续波次猜测接口。

## SDK 顶层（DRAFT）

运行时导出白名单：

```ts
defineTheme, defineTextStyle, defineSurfaceStyle, defineTableStyle, defineChartStyle
solid, linearGradient, stroke, shadow
shape, rect, roundRect, ellipse, path, presetShape, line, text, paragraph, span, inlineMath
image, table, cell, formula, chart, diagram
stack, row, grid, group
defineDeck, section, slide
```

`@faslide/sdk/icons`: `libraryIcon`, `LIBRARY_ICON_NAMES` (+ type `LibraryIconName`)。不导出其他旧名字。

### 作者数据

```ts
type HexColor = `#${string}`;
type ColorValue = HexColor | ColorRef;
type BoxInput = [number, number, number, number] | { x:number; y:number; width:number; height:number };

interface DeckSpec { kind:"deck"; title; theme; size?; language?; author?; subject?; defaults?; sections: SectionSpec[] }
interface SectionSpec { kind:"section"; id?; title?; background?; slides: SlideSpec[] }
interface SlideSpec { kind:"slide"; id?; background?; notes?; transition?; children: AuthorNode[] }

interface AuthorNodeBase { id?: string; motion?: MotionSpec | MotionSpec[]; opacity?: number }
```

所有公开节点/样式输入只含作者字段，无 `kind:"shape"` 之类内部 normalized kind 泄漏（可以有不对外解释的判别标记，但类型面向 Shape/Text/Table/Chart/Diagram/Image/Formula/Group/Layout）。

### Theme 与引用

```ts
interface Theme<C extends string = string, ...> {
  readonly name: string;
  readonly colors: { readonly [K in C]: ColorRef<C> };
  readonly fonts: Record<string, FontRef>;
  readonly spacing: Record<string, NumberRef<"spacing">>;
  readonly radii: Record<string, NumberRef<"radius">>;
  readonly strokeWidths: Record<string, NumberRef<"strokeWidth">>;
  readonly shadows: Record<string, ShadowRef>;
  readonly chartPalettes: { categorical?: ColorRef[]; sequential?: ColorRef[]; diverging?: ColorRef[] };
  readonly textStyles: Record<string, TextStyleRef>;
  readonly surfaceStyles: Record<string, SurfaceStyleRef>;
  readonly tableStyles: Record<string, TableStyleRef>;
  readonly chartStyles: Record<string, ChartStyleRef>;
}
defineTheme<const Input extends DefineThemeInput>(input: Input): Theme<ColorKeys<Input>>
```

- Refs 为运行时对象 `{kind,theme,name}`；compiler 检验 `ref.theme === deck.theme`。
- `defineTextStyle(input): TextStyle` 等本地样式值同 theme style 解析；input 属性可接 refs 或 raw。
- 内部 compiler 能用现有 `@faslide/core` normalized Theme/Node 结构，但 SDK 不导入/导出它们作为作者契约。

## Compiler 入口（DRAFT）

```ts
compileDeck(source: DeckSpec, context: CompileContext): Promise<CompileResult> // 内部接受作者声明
compileProject(entry: string, opts?): Promise<CompiledProject> // load -> normalize -> compile
loadDeckEntry(entry: string): Promise<{ source: DeckSpec; entryPath: string; rootDir: string }>
```

- 删除 compileDocument/normalizeDeckDocument/serializeDeckDocument/createManagedDocument/DeckDocumentValidationError。
- `CompileResult` 至少 `{ scene, diagnostics }`（现有 fields pageHashes 可保留）。
- `CompileOptions` 可加 `explainCapabilities?: boolean` 或单独 report；不得改变默认行为。
- Compiler 不写 OOXML/ChartML/workbook；PPTX 输出函数独立。

## PPTX（DRAFT）

- `writePptx(scene, resources, options)` 是公开导出；不再 import compiler。
- 原 chart build parts/frame xml、mathmlToOmml 放 `@faslide/pptx` 内部模块/导出（或共享包由 lead 决定）；保留对现有测试/调用者的兼容由内部导出可调整，最终接口记录在 LIVE 时。

## Studio/CLI（DRAFT）

- `faslide build <entry|dir> [-o out]`: 代码项目单/多文件；写一份 pptx。
- `faslide studio [dir]`: 只读代码项目预览/导出；无 managed。
- 无 `POST /api/projects`、`PUT .../document`、`POST .../assets`；无 document/documentHash、managed mode fields。
- 保留 `GET /api/projects` 列表/`GET /api/projects/:id` 快照/`GET .../events` SSE/`POST .../recompile`/`POST .../export`/`GET .../export/latest` 若 code 流程仍使用/字体/image resources。

## 更新规则

每个波次完成时，lead/worker 必须将已变更的公开签名/错误码/命令/路径更新到本文件，并在 handoff 中记录偏差。后续实现仅以本契约与源类型为准。
