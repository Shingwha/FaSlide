# W1 Studio 交接

- 树引用：`tree-850828a55f4f9b76`（未提供具体 task id）。
- 分支：`refactor/w1-studio-code-only`；worktree：`C:\Users\shifu\.worktrees\slideforge\w1-studio-code-only`；基线 `54536b3`。
- 范围：studio-server、Studio 前端、相关 Studio/CLI/e2e 测试、archived 托管文档专用测试；未改其他包与 package.json。

## 已完成

- `studio-server` 现为 code-only：只打开显式目录/入口（`.ts/.js/.mjs`，目录查找 `deck.ts/deck.js/deck.mjs`）；无项目时 `/api/projects` 返回空列表。移除 managed 发现、创建、保存、上传、hash、document 字段与 `ProjectKind/ProjectMode`。
- 保留路由：`GET /api/health`、`GET /api/font-library`、`POST /api/font-library/ensure`、`GET /api/fonts/*`、`GET /api/projects`、`GET /api/projects/:id`、`GET .../events` SSE、`POST .../recompile`、`POST .../export`、`GET .../export/latest`、`GET .../image`、`GET .../font/*`、静态资源。
- 移除路由：`POST /api/projects`、`PUT /api/projects/:id/document`、`POST /api/projects/:id/assets`；无对应替代或兼容别名。
- 删除 `compileDocument/createManagedDocument/normalizeDeckDocument/serializeDeckDocument` 等服务端 import，导出仍走代码项目 `compileProject` 与 `out/current.pptx`。
- CLI `studio` 帮助改为只读代码项目预览；无参数时：cwd 有 `deck.ts/js/mjs` 打开 cwd，否则服务空 Home（不再承诺/创建托管工程）。
- 前端：Home 仅保留代码项目浏览、只读标签、空态指引；ProjectView 重写为只读预览，保留 Scene/故事板/放映/动画、诊断、SSE、字体库列表与预热、PPTX 导出下载。
- 新增 `FontLibraryPanel.tsx`；删除托管编辑模块 `editor.ts/editor.css/rich-text.ts/*EditDialog/DesignPanel/NodeInspector/EditorOverlay/InsertPickerDialog`；api/types 移除 create/save/upload/document 类型与函数。
- 测试：删除 `managed.test.ts`、`editor-pure.test.ts`、`font-library-editor.test.ts`、`rich-text.test.ts`；server.test 增加 removed API / 空项目 / 非法入口断言；e2e 重写为只读预览+字体列表+放映+热更新+导出。

## 验证（本 worktree 真实执行）

- `npm ci`（worktree 无 node_modules；仅生成未跟踪依赖目录，无 package 变更）。
- `npm run typecheck` → 通过（exit 0）。
- `npm run build:studio` → 通过（main.js 303.3kb / main.css 48.7kb）。
- `npm run build:cli` → 通过（dist/cli/faslide.mjs 1.1mb）。
- `npx vitest run tests/unit/studio-server tests/integration/cli.test.ts` → 2 files / 24 tests passed。
- `npm run test:e2e` → 真实 Chrome 6 项 smoke 全过（只读模板、字体库 27、放映、热更新、PPTX 6 页、removed routes）。
- `npx vitest run` → 35 files / 384 tests passed。

## 偏差 / 注意

- `apps/studio/src/styles.css` 保留原有通用样式表（含未再引用的托管编辑选择器）以避免破坏预览布局；已移除 `editor.css` 引用并删除所有编辑模块与 API。
- 保留 `theme` 名称字段以支撑预览 rail 与导出 title/creator；`Snapshot.doc` 仍是当前旧编译产物，W2/W3 改新 Author Deck 时需同步 Studio server 类型。
- 未改 compiler/sdk/core/pptx；旧 starter 等由 lead/W2 其他波次处理。当前全量旧测试绿。
- 多文件模块图重载/新 loader 不在 W1；目前入口仍由旧 `compileProject` 加载，仅保留旧入口的缓存失效逻辑。
