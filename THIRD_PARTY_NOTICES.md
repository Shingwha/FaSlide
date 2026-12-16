# Third-Party Notices

FaSlide 第一方代码为独立 TypeScript 实现。以下为当前随源码/构建产物或运行时使用的第三方组件与素材说明；精确版本以 `package.json` / `package-lock.json` 为准。

## 运行时直接依赖

- **fontkit 3.1.1**（MIT）：TTF/OTF 解析与字体度量。其自身传递依赖 `brotli`、`dfa`、`fflate`、`restructure`、`unicode-properties`、`unicode-trie`（均为宽松许可证），因此虽然 FaSlide 代码不再直接 import fflate，锁文件仍会安装它。
- **harfbuzzjs 1.6.4**（MIT）：HarfBuzz WASM 整形。
- **react / react-dom 19.3.1**（MIT）：Studio UI，由 esbuild 打包；`scheduler` 为 React 传递依赖。

## 开发、测试与构建依赖

- **typescript 5.9.3**（Apache-2.0）、**tsx 4.23.16**（MIT）、**esbuild 0.28.2**（MIT，Studio 打包与 tsx 依赖）、**vitest 5.1.2**（MIT）。Vitest 传递引入的开发期组件不进入运行时或发布归档的 node_modules。
- **@types/node**、**@types/react**、**@types/react-dom**：仅类型。
- 真实浏览器冒烟使用 Node ≥22 内置 `WebSocket` / `fetch` + 本机 Chrome DevTools Protocol，无 `playwright-core` 或其它浏览器自动化 npm 包。
- 已移除直接依赖：`fflate`（改自研 ZIP）、`playwright-core`、`lucide-static`、`pdf-lib`、npm `katex`、Vite 应用构建、LGPL `mathml2omml` 与旧 `@faslide/production`。`lucide-static` 及生成的 icon-library 数据已删除，不再包含 Lucide/Feather 图标代码。

## 公式与字体（沿用旧 open-pptd 的宽松许可部分）

- **KaTeX 0.18.2**：`packages/compiler/src/formula/vendor/katex.mjs` 沿用旧 open-pptd 的 vendored 单文件 MIT 构建（MathML 输出，617KB，无 CSS/字体资产）。上游版权归 KaTeX Authors；版本号由导出对象 `version` 实测。
- **open-pptd 自研 MathML→OMML 解析器（MIT）**：`packages/compiler/src/formula/{mathml2omml.js,xml-parser.js,escape.js}` 移植自旧 open-pptd v3.0.2 `packages/model/`，保留原文件头；旧项目声明 MIT，其按 Microsoft 官方 MML2OMML.XSL 行为重写。
- **字体注册表**：`assets/fonts/registry.json` 沿用旧版 27 款内置 + 12 系统参考清单与许可字段。字体文件许可各异（SIL OFL 1.1、阿里妈妈/站酷/小米等免费商用条款、IPA 1.0 等），以每项 `license` 为准。**仓库不再包含或分发任何真实字体二进制**；27 款全部由使用者按需下载到自己的缓存，`assets/fonts/LICENSES.md` 仅保留来源/许可说明。

## 素材

- `examples/` 的品牌、指标与文案为虚构演示内容；随包图片为示例素材。
- 旧参考 PPTX 语料及预览截图已从仓库删除。Microsoft PowerPoint 仅用于本机真实验收，不是运行/安装依赖。
