# Repo Map（重构基线 2026-12-17 11:20 UTC+8）

## 1. 目录职责

- `packages/sdk`：当前唯一作者面，`src/index.ts` 约 1467 行，含旧主题 re-export、样式/文字/形状/图片/表格/图表/公式/布局/组/动画/文档/旧组件/preset 路径。`src/icons-api.ts` 回引 `./index`，`icon-library.ts` 为 Lucide 原生 path 目录。
- `packages/core/src`：单位/诊断、作者与 Scene 类型都在 `types.ts`（约 1000 行）；`theme/*` 含旧公开 defineTheme（实际物化完整 Theme）、颜色/字体 registry 派生；`zip.ts` 内置 ZIP。
- `packages/compiler/src`：`index.ts` 入口 compileDeck/loadThemeFonts + charts 解析/输出 + layout + formula + motion；`project/*` 负责 TS/JSON 加载、资产、旧托管文档 validation/serialization、starter。当前同时发出 ChartML/xlsx/MathML→OMML 输出。
- `packages/pptx/src`：原生 OOXML 写出，当前 import compiler 的 buildChartParts/chartFrameXml/mathmlToOmml。
- `packages/scene-web/src`：消费 core Scene，DOM/SVG/MathML 预览，Studio 使用。
- `packages/fonts/src`：解析/度量/子集/嵌入/缓存/下载；不随包附字体二进制。
- `packages/studio-server/src`：CLI / localhost HTTP+SSE / managed doc 编辑与存储 / 字体库 / PPTX 导出。`bin.ts` 打包 CLI 帮助和 registerHooks；`cli.ts` build；`index.ts` server。
- `apps/studio/src`：React 前端。`ProjectView.tsx`/DesignPanel/NodeInspector/相关 dialog/editor/overlay 等承担托管编辑；SceneFrame/motion-preview 可复用作只读预览。
- `skill/faslide`：面向 agent 的作者 Skill（144 行）+ api.md（641 行）+ design.md（143 行）。
- `docs`：ARCHITECTURE/DEVELOPMENT/VERIFICATION；README 为安装/示例。
- `tests`：39 个 `*.test.ts`/unit+integration，fixtures/decks/projects 用旧 SDK/托管项目。`tests/e2e/smoke.ts` Chrome CDP 可选。

## 2. 入口与真实命令

- Node >=22，npm workspaces，ESM + `.ts` exports 由 tsx 加载。根 `npm run typecheck` 已实测通过。
- `npm test` = build:studio + build:cli + vitest run。
- `npm run check` = typecheck + build:cli + test（注意 test 又 build studio/cli）。
- `npm run build:cli`（esbuild 单文件 `dist/cli/faslide.mjs`）；`npm run build:studio`；`npm run test:e2e`（Chrome，环境可能不可用）。
- `npm run package:runtime` 打包 CLI/官网资源；保留更新脚本引用清单。

## 3. 当前数据流（旧）

```text
deck.ts (default defineDeck -> DeckDoc，已物化 Theme)
  -> loadDeckEntry (tsx import 入口加 #t=; 也解析 JSON)
  -> compileProject -> compileDocument -> compileDeck(DeckDoc,{assets,fonts})
  -> Scene
  -> scene-web 或 pptx.writePptx
managed: projects/*/deck.doc.json -> normalizeDeckDocument (validate+defineDeck 重归一)
  -> compileDocument -> Studio PUT /document -> serializeDeckDocument/atomic rename/hash
```

## 4. 关键问题（实现时勿重新引入）

- DeckDoc 既是 SDK 输出、compiler 输入，又是 Studio 持久化文档；Theme 是展开后的内部结构。
- 52 个 root runtime 符号；别名/多参数/覆盖优先级/role+marks/color string/`chart(spec,opts)` 两处合并；Chart 16 type 共享宽接口只运行时校验。
- 能力错误分三层：SDK throw、compiler diagnostic、PPTX write 抛 `PptxUnsupportedError`（table/group opacity 等）。
- compiler→sdk 仅 `project/document.ts` 用 createStarterDeck；pptx→compiler 因图表/公式输出。SDK root↔icons-api 循环 import。
- README 示例 `colors.chart` 单字符串实际抛错；无文档示例编译门禁。

## 5. 约定

- 源码注释/文档中文或英文混用历史；新规范中文，公开 CLI 文案英文，用户可见错误可沿用中/英按现有测试与设计；不强行重写与本次无关注释。
- TS strict/noUncheckedIndexedAccess；使用单引号/无分号混合？原代码双引号+semicolon，格式随邻；新增文件用双引号+semicolon。
- Commit 小步描述性（`refactor(sdk): ...` 或现有 `feat/docs/test` 风格）。不 push/tag/发版。

## 6. 环境陷阱

- Windows Git Bash；Node/npm 可直接用。原生程序参数以 `/` 需注意 MSYS（通常 node/npm 无此问题）。
- `tsx` 被 CLI 使用；工作区包 exports 指 `.ts`，Vitest forks。修改 package exports 后可能需重新 build CLI。
- Studio 测试用随机端口/loopback；避免同时跑两个长驻 studio。
- 字体测试夹具 tiny-font 自建，不依赖下载网络；不要为可用性引入网络字体下载测试。
- 多文件动态 import 缓存：仅入口 query 不足以使依赖刷新（实现/测试注意）。
- `Read` tool 用于文本；修改已有文件先读；apply_patch 对共享文件避免并行。

## 7. 找 X 去哪

- 作者调用/导出：`packages/sdk/src/index.ts`、`icons-api.ts`。
- Theme materialization：`packages/core/src/theme/{define,tokens,validate,color}.ts`。
- compiler 主流程：`packages/compiler/src/index.ts`（compileDeck/validate/normalize nodes、chart/formula/motion helpers）。
- 图表解析/输出：`packages/compiler/src/charts/{resolve,schematic,chartml,frame,parts,workbook}.ts`。
- 文字布局：`packages/compiler/src/layout/text.ts`，表 `layout/table.ts`，组合/布局 `layout/compose.ts`。
- OOXML：`packages/pptx/src/{index,slide,text,draw,table,motion,parts}.ts`。
- Studio 编辑写回：`packages/studio-server/src/index.ts`（register/payload/document PUT/export），前端 `ProjectView.tsx`、`editor.ts` 等。
- API 文档：`skill/faslide/references/api.md`；设计指南：`design.md`。
