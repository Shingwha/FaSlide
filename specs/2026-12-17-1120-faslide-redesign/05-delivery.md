# 05 · 实施波次、门禁与测试精简

## W0 规范与基线
- 写入本组 specs，记录当前调用链/依赖/删除面/真实基线（typecheck 绿；已有 39 个 test 文件）。
- 实施中只以本组为契约；完成波次后更新 `ref/interfaces.md` 与 handoff。

## W1 移除托管文档与编辑（先减风险）
- 先删除依赖托管格式且不依赖新 SDK 的代码：Studio 编辑 UI/服务端接口/测试；compiler document.ts。
- 此时 SDK 旧 API 可暂时仍供代码项目构建，但托管 starter 必须删除并在 compiler 内部替换/删除 `createManagedDocument` 调用。
- 门禁：`npm run typecheck` 可逐步过渡；波末通过相关 tests/build:studio。
- 绝不保留 `deck.doc.json` 后门或只改名兼容。

## W2 新作者 SDK + 主题/样式
- 在 `packages/sdk/src` 模块化实现公开类型、句柄和纯构造器；`index.ts` 只导出新契约。
- 主题句柄/materialize 放合适内部模块：公开 `defineTheme` 只产出 Authoring Theme；compiler 物化 ResolvedTheme。
- 实现 Theme/Style precedence、自定义 token/fonts、图表/表格/示意样式、组件包迁移。
- 新 SDK 不 import compiler/pptx/scene-web；icons 独立。
- 删除旧 SDK 实现/别名/测试。

## W3 编译器规范化 + 能力收敛
- compiler 新入口只接受 Author DeckSpec；完成 normalize→materialize theme→layout→lower→capability pass→Scene。
- 复用稳定排版/图表/公式内核；DOM/PPTX 不重写，除非接口调整必要。
- 新节点映射到内部 normalized 结构；消除旧 DeckDoc 作为作者输入。
- 报错归内容错误；合法但无法保真的可选属性在 Scene 前移除；支持 ignoredCapabilities debug report（可只内部函数）。
- 已实现组合布局/自动 bounds；combo 次坐标轴/透明度/路径 fillRule 按默认忽略处理并保持两端一致；公式/组内子对象/布局动画忽略。
- 消除 SVG/场景/导出暂未覆盖的语义错位，确保 Scene 一致。

## W4 后端解耦与多文件加载
- OOXML/ChartML/OMML 输出归属 pp tx，pptx 不再运行时 import compiler。
- 新 CLI/project 加载只接受 TS 入口；单/多文件项目根资源；Studio 每次重建干净模块图；SSE 热更新。
- Studio 只读代码项目；server API/UI 编译、预览、字体、导出。
- 检查 build-cli、package-runtime、registerHooks 对新依赖 resolved。

## W5 文档、精简与终验
- 重写 README/SKILL/API/ARCHITECTURE；示例真实可构建；Skill 中尽量少而准。
- 删除过时测试，简化重复测试；新增少量高价值契约测试（见下）。
- 全量 `npm run check`、真实 Chrome e2e（若环境支持）、PPTX 生成检查；提供最终结果/未验证项。

## 测试原则（用户要求：不要冗余）
- 保留/新增：
  1. 新 API 类型/编译 happy path（主题句柄、文本/形状/布局/表/公式/所有图表+示意图关键路径）能产出 Scene/PPTX。
  2. 规范核心：优先级、主题未引用不改变输出、多文件等价、复用根资源；`ignored` 属性不改变 Scene/不阻断、内容错误阻断。
  3. 各后端共享 Scene 的结构/关键渲染验证（既有测试能复用且不绑定旧 API 的保留）。
  4. Studio/server 仅保留真实用户路径：项目列表/热编译预览/错误保留/字体/导出。
  5. CLI 基本 build 成功/失败原子写（已有可精简）。
- 可删：针对已删除 API/托管文档/旧角色/case-by-case 内部文案/高度重复的 mocks；同一行为多层重复断言合并。
- 不为覆盖率补细小单元；测试服务于契约和风险。
- 测试文件尽量用新 SDK 构造；不要为了保旧测试偷偷导出旧作者 API。

## 完成定义（DoD）
- `package.json` 无旧 managed 文档脚本/路径；`rg "deck\.doc\.json|normalizeDeckDocument|serializeDeckDocument|createManagedDocument|READ_ONLY_PROJECT"` 代码区为空（规范中可提及）。
- SDK 根导出白名单仅新契约，无 `tone/normalizeNodes/createStarterDeck/defineSlide/paragraph` 等旧名。
- `@faslide/sdk/icons` 不反向依赖根；pptx 不依赖 compiler；compiler 不因产品 starter 依赖 sdk。
- 单文件 `faslide build` 与多文件项目都生成本地 PPTX；Studio 只读代码项目可预览/导出。
- 主题色/字体/文字样式/表面样式/表格/图表样式可显式使用；未引用不生效；局部覆盖/组件不隐式取主题。
- Scene 前 capability pass 生效；PPTX writer 不因作者透明度/公式动画等抛错；ignore 有测试。
- 文档与新 SDK 一致，README 示例可实际编译；旧托管文档不读取。

## 风险与诚实出口
- 完整公开 API/主题/编译器重构体量大：优先完成契约主链与新 API 端到端构建；若时间不足，能力补齐（次坐标轴 alpha 验证）可按 spec 明确记入未完成/忽略，不留下半旧半新公开入口。
- 若完整重写 UI 成本高，可先确保代码项目只读路径和类型/构建可用，删除不可达编辑模块；不得保留危险写接口。
- 不宣称真实 PowerPoint 自动验证（需人工桌面验收）；e2e 可验证浏览器预览/CLI 输出结构。
