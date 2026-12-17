# W2–W5 lead handoff

## A. 自动事实

- 基线 specs 提交：`54536b3`；W1 Studio worker 合并：commit `a4a8a182`（分支 `refactor/w1-studio-code-only` 合并后 main merge commit）。
- 主要实现提交：`ef13f69 refactor(sdk): introduce authoring model, explicit themes, compiler normalization and clean project loading`；之后测试/文档/收尾提交见 `git log --oneline -8`。
- 新 SDK：`packages/sdk/src/{theme,authoring,presets,icons-api}.ts`；旧单文件旧 API 已移除。运行时导出白名单见 `skill/faslide/references/api.md` §2。
- compiler：`packages/compiler/src/authoring/{theme,normalize}.ts` + `src/index.ts` 新 `compileDeck(DeckSpec)` wrapper / internal `compileNormalizedDeck`；`src/project/{index,load}.ts` 只接受 code entry，esbuild fresh bundle；`document.ts` 已删除。
- pptx：`src/charts/*`（chartml/frame/internal/parts/workbook/xml 自 compiler 移入）、`src/formula/*`（mathml2omml/xml-parser/escape + index）；`package.json` 不再依赖 compiler。
- components：新 `packages/components`（metricCard/footer，显式样式）；根 package/runtime 打包包含 components。runtime 打包需 `esbuild`，已移到 root dependencies，lockfile 更新。
- themes：`defineTheme` 返回逻辑句柄；compiler materialize core Theme；未引用定义不生效；无 style 的 text/table/chart 使用 neutral baseline；模板/Teams 等旧 managed 文档路径不存在。
- 测试：删除旧 API/托管编辑器测试和旧 fixtures；新 `tests/integration/redesign-contract.test.ts` 覆盖公开面、主题显式性、优先级、组件、忽略策略、内容错误、全图表/示意图/公式/表格/富文本/嵌套组合布局、多文件热重载。`cli.test.ts` 与 `studio-server/server.test.ts` 改新 fixture。保留 fonts5 + formula + assets 单元测试。
- 实际结果（收尾前已跑）：`npm run typecheck` 通过；contract 8 tests 通过；pruned vitest 全量 10 files / 72 tests 通过；`npm run build:cli`（约 979KB）与 `build:studio` 通过；CLI 从 redesign-multifile 生成 2 页原生 PPTX 约 133KB。
- 仍待最终验证：收尾文档后的 `npm test`/`npm run check`，更新后的 e2e Chrome smoke，可能 runtime package smoke。

## B. 偏差/坑/后续注意

- 原计划的次坐标轴真正双轴实现**未补齐**：现在接受 `axis:"secondary"`，不报错，作为可选修饰在 Scene 前按主轴绘制。符合“不补全则默认忽略”，但 docs/specs 必须继续如实说明，勿改写成已完成双轴。
- 原生 chart/table 整体透明度、含 native table/chart/formula 的组合透明度、公式/组内子节点/布局容器 motion、path `evenodd`、span size/tracking 均按默认忽略；测试已覆盖部分。PPTX writer 能力错误已移除（frame 忽略 opacity、table/group compiler 归一）。
- 自定义 theme 键目前通过字符串索引的 type 记录（`theme.textStyles.cover` 可用），没有字面量 key 拼错检查；运行时 materialize 验证未知/外主题/非法颜色。原 spec 的更复杂泛型目标未实现，interfaces 已更新偏差。
- Surface/Table/Chart style 支持范围：surface fill/stroke/shadow/radius/padding 已用；chart style palette/text size/color 基本映射；table style default fills/border/padding/text roles 映射，部分高级字段如逐部分图例/表格局部可能未完全消费。文档写当前支持字段，不宜夸大。
- 当前默认 theme `colors.chartPalettes` 可通过句柄用于本地 chartStyle；未直接自动作用。raw theme `chartStyles` 输入支持同主题颜色名或 hex。
- Root `Theme` 类型简化为非泛型后，fixtures/consumers 全通过；如果后续恢复泛型，基于 `Theme` 的默认参数要保证 `Theme<Exact>` assignable 到 `Theme`，建议用交叉/索引签名或 phantom 不要破坏赋值。
- `SpanProps` 已去掉 size/tracking。paragraph/text 才支持 size/tracking。
- esbuild loader 每次 compile 打 fresh temp ESM bundle；in-repo tests/project path需在 workspace 内以解析 @faslide/sdk（tmp 系统目录直接 source 测试可能找不到包，e2e 用 repo-local `tmp/`，contract 用 repo-local tests/.tmp-hot）。Packaged runtime uses external SDK via registerHooks；组件 hook 已加 bin.ts 与 package-runtime。
- Studio worker已删编辑器，旧 styles.css 仍保留部分未引用托管样式；可清理但不影响行为。
- 旧 e2e smoke 已由 lead 改指向 redesign-multifile（2页、cover title node id `title`、图 `revenue-chart`、表 `figures`、热更新 `pages/cover.ts`），还没最终实跑；fixture 中 cover title 文本被替换依赖，该文件可写（复制到 tmp）。
- docs/VERIFICATION 中 e2e 曾由 worker 对旧 fixture 跑过，重构后需重跑并更新真实结果。
- Vitest 清理后大量旧引擎细粒度测试被删除（用户允许精简冗余），保留的 engine 回归较粗：仅字体、formula、assets 和新的综合 contract。最终报告应诚实说明覆盖从旧 39 files/400+ tests 精简为 focused suite，不宣称旧测试仍在。

## C. 指针

- 设计真相：`specs/2026-12-17-1120-faslide-redesign/ref/interfaces.md`（LIVE 已更新）、`01-author-api.md`、`03-projects-compiler.md`。
- 新 SDK：`packages/sdk/src/theme.ts`、`authoring.ts`。
- 归一化：`packages/compiler/src/authoring/theme.ts`、`normalize.ts`、`packages/compiler/src/index.ts`（compileDeck wrapper, resolveGroup, motion filter）。
- Loader：`packages/compiler/src/project/load.ts`。
- OOXML 归属：`packages/pptx/src/charts/`、`packages/pptx/src/formula/`。
- 文档：README、docs、skill/faslide/{SKILL.md,references/api.md,references/design.md}。
- 新测试：`tests/integration/redesign-contract.test.ts`、`tests/integration/cli.test.ts`、`tests/unit/studio-server/server.test.ts`。
