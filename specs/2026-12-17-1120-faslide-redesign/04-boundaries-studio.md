# 04 · 包边界、Studio 收缩与托管文档删除

## 1. 目标依赖

```text
@faslide/core        内部共享 types/units/diagnostics + Scene 契约（不公开作者入口）
@faslide/sdk         公开作者 API -> core（仅纯工具/类型）或几乎无依赖
@faslide/fonts       字体库 -> core 类型
@faslide/compiler    sdk 公开作者类型 + core + fonts -> Scene
@faslide/scene-web   core Scene 类型
@faslide/pptx        core Scene 类型 + fonts；不依赖 compiler/sdk
@faslide/components  sdk 公开 API
@faslide/studio-server compiler + pptx + fonts；不依赖 sdk 产品 helper
apps/studio          scene-web + core（预览类型）；不编辑托管文档
```

允许 compiler 依赖 SDK 公共作者类型（契约方向是 SDK→compiler），但禁止为了 starter/模板/Studio UI 依赖。核心要求是移除 pptx→compiler、compiler→sdk 的 starter/产品反向耦合。

## 2. 删除清单

### compiler
- `src/project/document.ts` 全文件删除：`DeckDocumentValidationError`, `normalizeDeckDocument`, `serializeDeckDocument`, `createManagedDocument`。
- `src/project/load.ts`：移除 `.json` 识别/解析和 managed fallback；只识别代码入口（目录 `deck.ts`）。
- `src/project/index.ts`：删除 `compileDocument`、文档相关字段/导出；`loadDeckEntry` 返回 author DeckSpec；`compileProject` 做新 normalize+compile；不写文件。
- 删除 `@faslide/sdk` 产品 starter 依赖（SDK 类型依赖除外）；starter 函数从 SDK 删除。

### sdk / core
- `createStarterDeck`、`normalizeNodes`、`tone`、所有旧构造器/别名从公开入口移除。
- 旧 `Theme/DeckDoc/NodeDef` 等不作为 SDK 公开类型导出；core 内部 normalized 类型可保留但包不对外宣传、文档不指导作者引用。
- 图标入口不通过根 index 取 path/stroke：
  - 把图标 path 转换所需纯 helper 独立到 icons 模块，或直接生成 SDK 接受的 ShapeSpec；
  - 根 index 不再 re-export `libraryIcon/LIBRARY_ICON_NAMES`。检查无循环 import。

### studio-server
- 删除：`ProjectKind`/ProjectMode 的 managed 分支（或一并简化为 code-only）、`discoverManagedProjects`、JSON 参数、managed state、documentHash、document payload、document record。
- 删除 HTTP：
  - `POST /api/projects`（新建托管）→ 移除/不注册；
  - `PUT /api/projects/:id/document` → 移除；
  - `POST /api/projects/:id/assets`（托管上传）→ 移除；
  - 相应 managed 403 READ_ONLY/DOCUMENT_CONFLICT 等处理删除。
- 保留：`GET /api/projects` 仅发现/读取代码项目（根据 repo 示例/配置；无托管目录创建）、`GET /api/projects/:id` payload{scene,diagnostics,resources...}、SSE events、POST recompile、POST export（代码导出到 out/ 或返回结果按现有行为）、GET export/latest（若仅托管依赖且代码路径不适用则移除）、font-library/fonts、image resource。
- `/api/projects/:id/assets` 等仅托管上传功能不要换名留兼容；作者直接改项目 assets，Studio 只读。
- 无 `document/documentHash` 响应字段；项目 payload 只要 code 需要的 metadata。
- CLI `faslide studio [dir]`：只打开代码目录/入口；无参数时可显示可选代码项目/当前目录有 deck.ts 则打开，否则空态，不能创建托管工程。`faslide build` 输出目录解析支持。
- 测试删除 managed.test.ts 及其专用 fixtures；保留/新增 code-project preview/export/hot reload 回归。

### apps/studio
- 删除托管可视化编辑：
  - HomeView 的“新建演示”/创建 API/托管标签/editable 文案；
  - ProjectView 中 `document` state、自动保存、document PUT、assets 上传、managedScheme、DesignPanel 主题编辑、NodeInspector、EditorOverlay、TableEditDialog、ChartEditDialog、TextEditDialog、InsertPickerDialog 及其编辑辅助文件（rich-text/editor.ts 等），仅保留预览/动画、页面导航、导出需要的逻辑；
  - `api.ts` 的 createProject/saveProjectDocument/uploadProjectAsset 等；
  - types.ts 的 managed/document/editable 类型。
- 保留 Preview：SceneRenderer/SceneFrame、页面切换/演示预览、基础动画预览、加载/错误/诊断展示、字体库缓存预热/列表、导出按钮（调用 code project export）、热更新 SSE。
- Studio UI 文案不再声称编辑/自动保存。可保留选择项目浏览首页，但只列出 code 项目/空态指导用户创建 `deck.ts`。
- 能删即删优先于保留死代码；旧 UI 组件若不再引用删文件，避免残留 compiler 依赖。

## 3. CLI / 运行时

- `faslide build <entry-or-dir> [-o out.pptx]`：单/多文件同一入口；默认输出位于入口目录 `<stem>.pptx`（目录入口 `deck.pptx` 或不覆盖同名源，实现固定）；成功/失败行为保持。
- `fonts`、`skill install` 保持；`studio` 收缩如 §2。
- 运行时 archive 收录所需源与字体注册表/技能；不包含托管文档；若新增图标独立模块、components 包需同步打包。
- 脚本 bundling（esbuild alias/registerHooks）要能解析新 SDK 内部模块与可选 components；移除指向已删文件引用。
- 字体下载/缓存/嵌入与资源路径继续有效。

## 4. 文档/示例

- README 改为新 API 最小可运行示例（含 theme handles，不再把 chart 当单色）。
- `docs/ARCHITECTURE.md` 更新为作者层→compiler→Scene；无 managed docs，多文件说明。
- Skill `SKILL.md` + references/api.md 重写为新 API；设计 guidance 可保留设计原则但删除旧 role/mark/color 字面量/旧组件调用。目录/图标尽量从生成数据/链接，不再手抄超长列表。
- 示例/fixtures 迁移到新 API 和多文件；禁止旧 API 示例。
- 不在第一版重构中恢复可视化编辑；若要另立 RFC。
