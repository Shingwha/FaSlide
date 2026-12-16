# @faslide/formula

LaTeX → MathML（KaTeX 0.18.2，MIT License）与 MathML → OMML（Office Math Markup）。

- `src/vendor/katex.mjs` 沿用旧 open-pptd v3.0.2 的 MIT 单文件 MathML 构建（617 KB），不在 npm 依赖中再引入 KaTeX；浏览器与 PPTX 使用同一份公式结果。
- `src/mathml2omml.js`、`src/xml-parser.js`、`src/escape.js` 移植自旧 open-pptd v3.0.2（MIT）的零依赖自研公式解析器；保留原文件头说明。
- 输出供 `@faslide/compiler` 生成 MathML Scene、`@faslide/pptx` 写入原生可编辑公式；渲染/写出时需补齐 OMML 样式及 `mc:AlternateContent` 包装。
