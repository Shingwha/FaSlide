# FaSlide 开发与维护指南

> 面向修改 FaSlide 源码、测试与构建系统的贡献者。**使用 FaSlide 制作 PPT 请只读 [SKILL.md](../skill/faslide/SKILL.md)，按打包后的 `faslide` CLI 操作；本文的 TypeScript 源码入口、Node API 与测试脚本不是使用者接口。**

## 1. 环境与常用命令

要求 Node ≥ 22（当前开发验证 Node 24）。真实 Chrome CDP 冒烟需本机 Chrome，可用 `CHROME_PATH` 指定。

```powershell
npm install --no-audit --no-fund
npm run build:cli      # esbuild 打包 CLI → dist/cli/faslide.mjs
npm run build:studio   # 构建 Studio 前端 → apps/studio/dist
npm run typecheck      # tsc 检查源码与全部测试
npm test               # build:studio + build:cli + vitest run
npm run check          # typecheck + build:cli + npm test
npm run test:e2e       # build:studio + 零第三方 Node CDP 真实 Chrome 冒烟
npm run package:runtime # 自包含运行时 zip（当前 OS/arch）
npm run package:release
```

`dist/`、`apps/studio/dist/`、`projects/`、`.faslide/`、`tmp/`、`node_modules/` 都被忽略，不属于源码。整理或交付源码时不要把这些生成物/运行状态混入版本控制。

## 2. 打包 CLI（使用者入口）

- 构建脚本：`scripts/build-cli.mjs`，入口 `packages/studio-server/src/bin.ts`。
- 输出：`dist/cli/faslide.mjs`（单文件 ESM，首行 `#!/usr/bin/env node`），`package.json` 的 `bin.faslide` 指向它。
- esbuild 打包第一方 `@faslide/*`；`fontkit`、`harfbuzzjs`、`tsx` 保持 external，从安装的 `node_modules` 加载。
- 打包模式由 `define: { __FASLIDE_BUNDLE__: "true" }` 标记；`bin.ts` 仅在打包模式注册 `tsx/esm/api.register()` 加载用户 `deck.ts`，并用 Node `registerHooks` 把 `@faslide/sdk`、`@faslide/sdk/icons`、`@faslide/core` 映射到随 CLI 分发的 `packages/{sdk,core}/src`，因此用户项目可在任意 cwd 使用 SDK，无需项目自带 node_modules。运行时依赖 `tsx` 已移入 dependencies。
- 动态加载入口使用 `file:///.../deck.ts#t=<时间戳>` fragment 做缓存破坏；在外部 Windows 路径上兼容 tsx，Studio 热重载仍有效。
- 打包后 `import.meta.url` 位于 `dist/cli/`，因此：
  - `packages/fonts/src/library.ts` 依次尝试 `FASLIDE_REGISTRY_PATH`、源码相对路径、打包相对路径、cwd 下 `assets/fonts/registry.json`；
  - `packages/studio-server/src/index.ts` 从模块目录向上识别含 `package.json` 与 `apps/studio` 的包根，也支持 `FASLIDE_ROOT` 覆盖。
- 本地使用：

```powershell
node dist/cli/faslide.mjs build tests/fixtures/projects/smoke/deck.ts -o tmp/smoke.pptx
node dist/cli/faslide.mjs fonts
node dist/cli/faslide.mjs fonts SourceHanSerifCN.ttf
node dist/cli/faslide.mjs skill install --dir tmp/skills
node dist/cli/faslide.mjs studio tests/fixtures/projects/smoke --port 0 --no-open
```

发布归档内同位置包含 `dist/cli/faslide.mjs`，解压并 `npm ci` 后可 `npm exec -- faslide <命令>`。根 `npm run faslide -- ...` 仅是本仓库便捷脚本，内部同样执行打包产物。

### 源码运行 vs 打包运行

| 场景 | 入口 |
|---|---|
| 使用者 / SKILL / 发布包 | `faslide ...`（打包后的 `dist/cli/faslide.mjs`） |
| 调试 CLI 源码 | `npx tsx packages/studio-server/src/bin.ts ...` |
| 测试内部模块 | `packages/studio-server/src/cli.ts` 导出的 `checkDeck/buildDeck/sceneDeck/runFontsCli` 等 Node API |

`packages/studio-server/src/cli.ts` 的 Node API 供测试与内部调用，不是制作 PPT 的对外接口，也不写入 SKILL 主流程。

## 3. 代码地图

| 路径 | 职责 |
|---|---|
| `packages/core/src` | DeckDoc/Scene 类型、单位、诊断、主题预设/颜色/校验、Node zlib ZIP；`./zip` 子入口 |
| `packages/fonts/src` | 字体库注册表/缓存/按需下载、fontkit/HarfBuzz 解析整形、TTF 子集、EOT/OTF 嵌入 |
| `packages/compiler/src` | 项目加载与资源边界、Theme/排版、16类图表（ChartML/xlsx/schematic）、LaTeX→MathML→OMML、motion 编译、Scene 生成 |
| `packages/pptx/src` | Scene → 原生 OOXML writer（形状/线/组/表格/图片/图表/公式/切换与 timing/字体/备注） |
| `packages/sdk/src` | 作者 SDK：节点、样式 helper、布局/group、motion、81 预置形状、Lucide 394 图标导出 |
| `packages/scene-web/src` | 浏览器 DOM/SVG/MathML 只读 Scene 投影 |
| `packages/studio-server/src` | 本地 HTTP/SSE、托管文档事务、字体库接口、PPTX 导出、CLI |
| `apps/studio/src` | React 19 + esbuild Studio 工作台；无 `examples/` 内置项目，打开 `projects/` 托管项目或 `faslide studio <dir>` 指定的外部代码项目 |
| `assets/fonts` | 只有 `registry.json` 与许可说明，**不含字体二进制** |
| `scripts` | `build-cli.mjs`、`build-studio.mjs`、`package-release.ts`、`verify-pptx.ps1`（真实桌面 PowerPoint 验收辅助，不是运行依赖） |
| `docs` | 本开发指南、`ARCHITECTURE.md`、`VERIFICATION.md`；面向制作的手册全部在 `skill/faslide/` |
| `tests` | 全部自动/人工测试与夹具（见下节） |

不变量：编译期唯一排版；浏览器不重排；PPTX 只消费 Scene；不支持能力显式诊断；同输入确定性输出；旧 open-pptd 不被运行时导入。

## 4. 测试结构

`npm test` 只运行 `tests/unit/**/*.test.ts` 与 `tests/integration/**/*.test.ts`。E2E 与 manual 不计入 Vitest。

```text
tests/
  unit/
    fonts/          字体子集/EOT/OTF/注册表/缓存下载/整形 + 微型 TTF/OTF 夹具
    compiler/       compiler、elements、layout、project/assets、theme、formula、charts（含 xml/helpers）
    pptx/           writer、elements、formula
    scene-web/      浏览器投影测试 + DOM stub
    sdk/            SDK、elements、icons、presets
    studio-server/  本地 HTTP/SSE、托管文档、只读/冲突/导出
  integration/
    cli.test.ts             CLI 功能 + **打包后的 dist/cli/faslide.mjs** 真实子进程检查/构建/字体列表
    api-ergonomics.test.ts  样式 helper 早校验、显式 null 语义
    motion.test.ts          MotionSpec 解析、校验、原生 timing XML/边界
    motion-safety.test.ts   组合动画目标、含公式对象/组合的拒绝
    editor-pure/rich-text/font-library-editor  Studio 纯函数与前端逻辑
  e2e/
    smoke.ts, cdp.ts         Node 内置 WebSocket 驱动真实 Chrome；服务器用夹具代码项目 current + 临时托管项目；
                             覆盖 Home 项目卡片、只读预览、托管编辑自动保存、仅PPTX导出、81形状394图标插入、切换、多选批量、扩展图表编辑器
  helpers/
    motion-fixtures.ts       动效测试与手工 PowerPoint 验收共用的 Deck fixture
  fixtures/
    decks/broken.ts          预期编译错误夹具
    projects/smoke/          最小 4 页夹具（CLI/compiler/pptx/scene-web 共用，含 PNG 资产）
    projects/signal-review/  Studio 服务端/浏览器验收用富内容代码项目（不再作为源码示例）
    projects/atelier-proposal/ 图片资产/跨主题服务端验收夹具
    projects/formula/        公式生成测试夹具
  manual/
    motion-powerpoint.ts     生成真实 PowerPoint 动效验证 deck 到 tmp 或指定目录
    fonts/verify.ts          字体嵌入人工核验；tools/ 为其 PowerShell/PPTF 注入辅助
```

约定：

- 新增包级纯单测放 `tests/unit/<包>/`；跨包、公开 CLI/SDK 行为放 `tests/integration/`；不要新建 `packages/*/test/`。
- 测试内引用内部源码用相对路径指向 `packages/.../src`；引用公开包用 `@faslide/*`。公共 helper 放对应测试目录或 `tests/helpers`。
- 真实 Chrome/Office 手工验证放 `tests/e2e` / `tests/manual`，勿混进 unit。
- 字体/主题测试部分依赖 `~/.faslide/assets/fonts` 预热缓存或微型内存夹具；CI 冷缓存需先用 `faslide fonts` 预热主题字体或沿用现有测试夹具策略。
- 浏览器 E2E 的临时代码项目必须位于仓库内 ignored `tmp/`，否则外部目录无法解析 workspace 的 `@faslide/sdk`；结束时清理。
- 真实桌面 PowerPoint 验收示例（必须串行且确保没有残留 `POWERPNT` 进程）：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/verify-pptx.ps1 `
  -Src C:/absolute/path/deck.pptx -Out C:/absolute/path/rendered
```

## 5. 字体与缓存

- `assets/fonts/registry.json` 登记 27 款内置 + 12 系统参考；字体文件全部在首次使用时由缓存或 URL/mirror 下载到 `$FASLIDE_HOME/assets/fonts`（默认 `~/.faslide/assets/fonts`）。
- 公共 CLI `faslide fonts` 只查看 `cached/downloadable/missing`；`faslide fonts <名称...>` 预热缓存。测试/构建前若缓存未预热会联网，离线请提前预热。
- 不改回随包字体；不提交字体二进制。字体嵌入写出 ≠ 所有 PowerPoint 一定采用，详细限制见 VERIFICATION/SKILL。

## 6. 发布打包

```powershell
npm run check
npm run test:e2e
npm run build:studio
npm run build:cli
npm run package:release
```

`scripts/package-release.ts` 仅打包源码、配置、docs、skill、脚本、`apps/studio/dist` 与 `dist/cli/faslide.mjs`；**不含** `examples/`、`specs/`、`node_modules`、字体二进制、样张、历史 handoff 或证明截图。输出 `dist/release/faslide-<version>-release.zip`。发布注意事项：

- 源码发布归档解压后 `npm ci --ignore-scripts --no-audit --no-fund`；`npm exec -- faslide fonts`、`faslide build <deck.ts> -o <out.pptx>` 冒烟。
- **最终用户无需 npm**：`npm run build:cli && npm run build:studio && npm run package:runtime` 生成 `dist/release/faslide-runtime-<platform>-<arch>.zip` 与 `SHA256SUMS`（当前平台；约 7 MB）。zip 含 `bin/faslide.mjs`、仅生产的 `node_modules`（fontkit/harfbuzzjs/tsx 及传递依赖）、`apps/studio/dist`、`packages/{core,sdk}/src`、`skill/faslide`、`assets/fonts/registry.json`、许可。安装脚本 `install.ps1`/`install.sh` 只负责下载或本地 zip 校验、版本目录、启动器与用户 PATH，不调用 npm、不装 skill/fonts。运行时可在仓库外任意 cwd 构建用户 `deck.ts`。安装后使用 `faslide skill install [--dir <skills父目录>]` 安装/升级内置 skill（默认 `~/.agents/skills/faslide`）。
- 不 push、不打 tag、不发布 npm，除非用户明确要求。
- 根 `dist/` 是临时构建区；交付源码前可删除，重建只需 `npm run build:cli` / `npm run build:studio` / `npm run package:release`。

## 7. 常见开发陷阱

- 修改 `packages/fonts/src/library.ts` 或 `packages/studio-server/src/index.ts` 的 `import.meta.url` 路径逻辑后，务必重新跑打包 CLI 集成测试（dist 与源码路径不同）。
- `npm run faslide` 指向打包产物，修改 CLI/compiler 源码后要重新 `npm run build:cli`；`npm test`/`npm run check` 已自动先构建。
- 公共 CLI 保留 `build`/`studio`/`fonts` 业务命令与一次性的 `skill install`；`build` 只以 error 阻断写出，输出为可读文本；布局重叠/对比度/单行超宽等启发式 warning 已移除，视觉质量由预览图与真实 PowerPoint 验收。`--strict`、`--json`、`check`、`scene` 已从公共 CLI 移除；`checkDeck/sceneDeck` 等仅供内部测试或开发调试。
- 用 `npm ci` 校验 `package-lock.json` 与 `package.json` 一致（新增 bin/脚本/依赖后更新 lock）。
- 旧 `git` 历史里有 `examples/` 与参考语料；当前工作树故意不再包含它们，不要恢复进主链。
