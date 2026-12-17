# FaSlide 重构总纲

> 启动：2026-12-17 11:20（UTC+8）
> 状态：✅ 2026-12-17 已按本组重构落地；已知偏差与实测见 `ref/interfaces.md`、`handoff/W2-W5-lead.md`、`docs/VERIFICATION.md`。后续变更仍先更新契约再实现。

## 1. 目标

把 FaSlide 从“SDK、编译器输入、Studio 文档和导出约束混在一起的一套节点”改成清晰单向管线：

```text
作者源码（deck.ts / pages/*.ts / theme.ts）
  -> @faslide/sdk        纯作者声明
  -> @faslide/compiler   规范化、校验、排版、能力收敛
  -> Scene               唯一最终渲染契约
  -> @faslide/scene-web  浏览器预览
  -> @faslide/pptx       原生可编辑 PPTX
```

必须同时做到：

1. `deck.ts` 是唯一作者事实来源；彻底删除 `deck.doc.json` 格式、解析、序列化、HTTP API 和 Studio 托管编辑。
2. 支持单文件与多文件项目；主文件显式导入并组合页面模块，两者共用同一作者 API，最终仍生成一份 PPTX。
3. 主题成为完整且显式的设计工具箱：颜色/字体等 token、文字/表面/表格/图表样式；组件不隐式读取主题。
4. 保留全部现有 PPT 能力；能原生补齐的补齐；不能无损保真的可选修饰在规范化阶段默认忽略，禁止拖到导出阶段报错。
5. 公开 API 无旧别名、无兼容 shim、无文档漂移；规范、实现、测试、README、Skill 同步。

## 2. 非目标

- 不保留 `@faslide/sdk` 旧导出和旧签名；不发布双 API。
- 不提供 `deck.doc.json` 迁移或读取兼容。
- 不恢复可视化编辑；未来编辑器要另设为“修改 TypeScript 源码”。
- 不增加音视频、3D、Morph 等新演示能力；只整理现有能力和补全已暴露但未实现的语义。
- 不新增远程资源 URL 支持；图片/字体仍限制在项目目录内。
- 不保留 `metricCard`、`footer`、`createStarterDeck` 作为核心 SDK 契约；`metricCard`/`footer` 如保留须在可选组件层。

## 3. 全局不变量

1. Scene 是最终结果。所有作者可见的语义决定（默认值、主题解析、不支持属性忽略、数据图降级）在 Scene 冻结前完成。
2. PPTX 写入器不因作者能力不足失败。`PptxUnsupportedError` 只能表示内部不变量被违反，不得用于合法的可选修饰。
3. 预览与导出消费同一份 Scene，不允许只在一个后端生效的“半支持”。
4. 内容/数据错误必须报错：缺资源、非法 LaTeX、无效数值/长度、越界合并、未知显式 token 等。
5. “定义主题 ≠ 应用主题”：未被引用的主题 token/style 不改变结果；组件不接收也不读取整份主题。
6. 作者构造器只构造纯数据，不做隐式归一化或部分语义抛错。语义校验统一在编译器。
7. 只有固定字段名/单对象参数/唯一入口；不保留同名别名或“第二个配置位置”。
8. 多文件不进入 Scene：组合完是一个 Deck；section/slide id 全 Deck 唯一，节点 id 仅页内唯一。
9. 资产和字体路径相对项目根（主入口目录）；不允许越出项目根。
10. 不新增无必要的依赖；优先复用现有字体、排版、图表和 OOXML 内核。

## 4. 文档权威顺序

- `00-overview.md`：目标、边界、全局不变量、波次与红线。
- `01-author-api.md`：作者类型、构造器、主题引用、样式解析、组件与动画。
- `02-projects.md`：单/多文件项目、入口、模块、资产、CLI/Studio 热更新。
- `03-compiler-capabilities.md`：规范化模型、编译阶段、错误和忽略规则。
- `04-boundaries-studio.md`：包归属、依赖方向、托管文档删除清单、Studio 收缩。
- `05-delivery.md`：实施波次、各波门禁、验收与删减测试原则。
- `ref/interfaces.md`：公开接口契约（实施后更新为真实签名）。
- `ref/repo-map.md`：代码地图与现状基线。

代码/测试是最终事实；若发现契约不可行，先在本组修改决策记录，不得悄悄用兼容补丁绕过。

## 5. 实施波次（概览）

| 波次 | 结果 | 主要写入范围 |
|---|---|---|
| W0 规范 | 本组 spec + repo-map + interfaces 初稿 | `specs/`、`docs/specs` 链接 |
| W1 清理 Studio/托管文档 | 删除 managed JSON 纵切片，Studio 只读代码项目 | compiler project、sdk starter、studio-server、apps/studio、相关 tests/docs |
| W2 作者 API 与主题 | 新 SDK 类型/构造器/主题句柄；统一样式和组件边界 | packages/sdk、packages/compiler/theme、components |
| W3 规范化与编译 | compiler 消费 AuthorDeck，生成最终 Scene；错误/忽略分流 | packages/compiler、core 共享类型 |
| W4 后端与多文件 | PPTX 拥有公式/图表序列化；多文件入口/热更新 | packages/pptx、studio-server loader、CLI/Studio |
| W5 文档/收尾 | 文档、Skill、示例、测试精简与全量验收 | README/docs/skill/tests/scripts |

波次是内部工程拆分，不在产品上保留旧接口。每组完成后必须 `npm run typecheck` 与相关测试绿。

## 6. 共享写入所有权

- Lead 拥有：`specs/**`、`packages/core/src/types.ts`、跨包公共契约、最终集成。
- SDK/theme/compiler 链紧密耦合，由同一实施链连续完成，避免并行改类型。
- Studio/删除托管文档与后端可相对独立，但合并前必须与 lead 的类型改动对齐。
- 不并行修改 `package.json`、`tsconfig.json`、根 `package.json`；需要依赖变更由 lead 一次完成。

## 7. 回归红线

- 原生可编辑对象仍是输出主体：文本/形状/线/组合/图片/表格/公式/图表均保持原生，不改为截图。
- `faslide build` 失败不写/不破坏既有输出；成功写单份 `.pptx`；CLI 输出英文。
- 字体不随包分发，缓存/下载/嵌入机制保持；无效 LaTeX 与缺失图片仍阻断。
- 预览与导出运行在浏览器/桌面端的能力差异不得变成 Scene 差异。
- 删除托管文档后，代码项目预览、字体列表、热编译、导出仍可用。

## 8. 决策记录

- D1：多文件用 TS 原生 import，主文件显式组合；不做字符串清单或自动目录扫描。
- D2：主题返回带类型的值/样式句柄；基础值可直接写十六进制或数字；对象外不再写 `"primary"` 魔法字符串。
- D3：主题不隐式注入组件；组件通过具体 props/样式部位接收样式，默认用中性基线。
- D4：能力关闭 `忽略` 必须发生在 Scene 前，且不阻断构建；调试可请求忽略报告，但默认不产生噪音。
- D5：`waterfall` 保留为明确的堆叠柱降级；热力/树图/旭日/桑基归入 `diagram`，仍是原生可编辑图形。
- D6：Studio 删除可视化编辑及托管文档，保留只读代码预览、字体与导出。
