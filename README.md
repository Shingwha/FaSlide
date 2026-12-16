# FaSlide

用 TypeScript 描述演示稿，通过 `faslide` CLI 生成原生可编辑 PPTX；内置 Studio 本地预览与编辑。项目文档见 [FaSlide SKILL](skill/faslide/SKILL.md)。

## 安装 CLI

需要 Node.js ≥ 22。不依赖 npm。

```powershell
# Windows PowerShell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
```

```bash
# Linux / macOS
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
```

> 安装脚本只安装 CLI runtime 与 `faslide` 启动器。

安装 SKILL 到 Agent 目录：

```powershell
faslide skill install                      # ~/.agents/skills/faslide
faslide skill install --dir ~/.claude/skills
```

## 使用

```powershell
faslide build deck.ts -o deck.pptx         # 校验并生成原生 PPTX
faslide studio .                           # 本地预览与编辑
faslide fonts                              # 查看字体缓存
faslide fonts 思源宋体                      # 按需预热字体
```

`build` 成功退出 0；任何错误都会打印诊断并阻止写出，失败退出 1。省略 `-o` 时输出到入口同目录 `deck.pptx`。

## 源码开发

```powershell
npm install --no-audit --no-fund
npm run build:cli       # dist/cli/faslide.mjs
npm run build:studio    # apps/studio/dist
npm run package:runtime # 无 npm 运行时 zip + SHA256SUMS
npm run check           # 类型检查、构建与全部测试
npm run test:e2e        # 真实 Chrome 冒烟
```

开发、测试与发布说明见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

## 能力

- 原生文字、81 个预置形状、直线/箭头、组合、Stack/Row/Grid
- Lucide 394 个原生描边图标
- 原生表格：合并、边框、内边距、斑马纹、单元格公式
- 图片：裁剪、适配、形状蒙版、边框、阴影、透明度
- 块级与行内公式，原生 OMML
- 16 类图表：column、bar、line、area、pie、doughnut、scatter、bubble、radar、candlestick、combo、waterfall、heatmap、treemap、sunburst、sankey
- 6 种整页切换、14 种对象动画，原生 `p:transition` / `p:timing`
- 字体按需下载至本机缓存，不随仓库分发
- Studio：预览、代码项目热更新、托管文档编辑、PPTX 导出

## 文档

- [SKILL 制作手册](skill/faslide/SKILL.md)
- [CLI](skill/faslide/references/cli.md) · [API](skill/faslide/references/api.md) · [图表](skill/faslide/references/charts.md)
- [设计](skill/faslide/references/design.md) · [形状](skill/faslide/references/shapes.md) · [图标](skill/faslide/references/icons.md) · [排障](skill/faslide/references/troubleshooting.md)
- [架构](docs/ARCHITECTURE.md) · [验证](docs/VERIFICATION.md) · [开发](docs/DEVELOPMENT.md)
- [第三方许可](THIRD_PARTY_NOTICES.md)
