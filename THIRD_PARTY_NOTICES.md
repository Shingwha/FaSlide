# Third-Party Notices

FaSlide's own code is an independent TypeScript implementation. The components and materials below are used by the source, build, or runtime; exact versions are pinned in `package.json` and `package-lock.json`. Each component remains under its own license.

## Runtime dependencies

- **fontkit 3.1.1** (MIT): TTF/OTF parsing and font metrics. Its transitive dependencies `brotli`, `dfa`, `fflate`, `restructure`, `unicode-properties`, and `unicode-trie` are permissively licensed; `fflate` arrives through fontkit.
- **harfbuzzjs 1.6.4** (MIT): HarfBuzz WebAssembly shaping.
- **tsx 4.23.16** (MIT): runtime TypeScript loader for user `deck.ts` entry files and packaging scripts.

## Build and test dependencies

- **typescript 5.9.3** (Apache-2.0): type checking.
- **esbuild 0.28.2** (MIT): CLI bundling and a dependency of tsx.
- **vitest 5.1.2** (MIT): unit and integration test runner. Vitest's transitive development dependencies are not included in the runtime archive.
- **@types/node**: type declarations only.

## Lucide icons

`packages/sdk/src/icon-library.ts` contains generated native path data derived from Lucide (`lucide-static` v0.468.0). Lucide is not a runtime dependency; only the generated source is included. Its license notice follows.

```text
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT).
All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

## Formula and font material

- **KaTeX 0.18.2** (MIT): `packages/compiler/src/formula/vendor/katex.mjs` is a vendored single-file build producing MathML, with no CSS or font assets. Copyright belongs to the KaTeX Authors.
- **open-pptd MathML-to-OMML parser** (MIT): `packages/pptx/src/formula/mathml2omml.js` is ported from open-pptd v3.0.2 `packages/model/` and reproduces the behavior of Microsoft's official MML2OMML.XSL. Its shared XML parser and entity helpers live in `packages/core/src/mathml/{escape.js,xml-parser.js}`. These files are MIT-licensed material from open-pptd.
- **open-pptd ChartEx style templates** (MIT): `packages/pptx/src/charts/chartex-style.ts` ports the default `cs:chartStyle id="395"` and `cs:colorStyle id="10"` templates from open-pptd v3.0.2 `packages/writer/chartex-style.js`. FaSlide's ChartEx XML builder, hierarchy model, workbook layout and deterministic IDs are implemented independently in TypeScript.
- **open-pptd preset shape metadata** (MIT): `packages/core/src/preset-shapes.generated.ts` derives official preset names, labels, categories, adjustment names/defaults, and guide formulas from open-pptd v3.0.2 `packages/model/preset-geometry.data.js`. FaSlide filters out the 10 connector presets and does not include open-pptd's renderer path data.
- **ECMA-376 preset text rectangles**: the generated `textRect` formulas are derived from `presetShapeDefinitions.xml` in ECMA-376 5th edition Part 1 (`OfficeOpenXML-DrawingMLGeometries.zip`). FaSlide evaluates them with effective adjustments for compiler layout and overflow diagnostics; PowerPoint remains the rendering authority.
- **sfntly MTX encoder reference** (Apache License 2.0): `packages/fonts/src/mtx.ts` is a TypeScript port of the MicroType Express compression approach in sfntly's Java `MtxWriter`, `MtxFontBuilder`, `GlyfEncoder`, `CvtEncoder`, `HdmxEncoder`, `LzcompCompress`, `HuffmanEncoder`, `BitIOWriter` and `MagnitudeDependentWriter` (Copyright 2011 Google Inc., https://github.com/googlefonts/sfntly). It runs as pure TypeScript with no sfntly runtime; the port adds typed structures, deterministic integration with FaSlide subsets and host compatibility fixes. Apache-2.0 license text: https://www.apache.org/licenses/LICENSE-2.0 .
- **Font registry**: `assets/fonts/registry.json` follows the open-pptd catalog of 27 registered library fonts and 12 system reference fonts, including license fields. Fonts have their own upstream terms (SIL OFL 1.1, vendor free-commercial licenses such as Alimama, IPA Font License 1.0, and others); each entry's `license` field is authoritative. The repository, source archives, and runtime archives contain metadata only. Registered fonts are read from the local cache or downloaded on demand; see `assets/fonts/LICENSES.md` for sources and license notes.
- **Test font fixture**: `tests/support/fixtures/Extra.otf` is a miniature OTF from KaTeX 0.16.22 (MIT) used only as a unit-test input; it is not a font-library asset and is not included in runtime archives.

Microsoft PowerPoint is used for local acceptance checks and is not a runtime or installation dependency.
