# Formula pipeline

- `vendor/katex.mjs` is a vendored MIT single-file KaTeX build (0.18.2) that produces MathML for `latexToMathml`; it adds no npm KaTeX dependency and no CSS or font payload.
- `measure.ts` computes deterministic inline formula metrics from Presentation MathML using the shared XML parser in `@faslide/core/mathml`.
- `@faslide/pptx` lowers the same MathML to native editable OMML with `packages/pptx/src/formula/mathml2omml.js`, a zero-dependency port of the open-pptd v3.0.2 converter (MIT).
- Shared entity escaping and MathML XML parsing live in `packages/core/src/mathml/`. The exporter adds OMML styling and `mc:AlternateContent` wrapping.
