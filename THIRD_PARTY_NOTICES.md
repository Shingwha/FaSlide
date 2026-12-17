# Third-Party Notices

FaSlide's own code is an independent TypeScript implementation. The components and materials below are used by the source, build, or runtime; exact versions are pinned in `package.json` and `package-lock.json`. Each component remains under its own license.

## Runtime and Studio dependencies

- **fontkit 3.1.1** (MIT): TTF/OTF parsing and font metrics. Its transitive dependencies `brotli`, `dfa`, `fflate`, `restructure`, `unicode-properties`, and `unicode-trie` are permissively licensed. `fflate` remains installed through fontkit even though FaSlide no longer imports it directly.
- **harfbuzzjs 1.6.4** (MIT): HarfBuzz WebAssembly shaping.
- **tsx 4.23.16** (MIT): runtime TypeScript loader for user `deck.ts` entry files.
- **react / react-dom 19.3.1** (MIT): Studio UI, bundled by esbuild. `scheduler` is a React transitive dependency.

## Build and test dependencies

- **typescript 5.9.3** (Apache-2.0): type checking.
- **esbuild 0.28.2** (MIT): CLI and Studio bundling, and a dependency of tsx.
- **vitest 5.1.2** (MIT): unit and integration test runner. Vitest's transitive development dependencies are not included in the runtime archive.
- **@types/node**, **@types/react**, **@types/react-dom**: type declarations only.
- Real-browser smoke tests use Node.js >= 22 built-in `WebSocket` and `fetch` with the local Chrome DevTools Protocol, with no third-party browser automation package.

## Lucide icons

`packages/sdk/src/icon-library.ts` is generated from Lucide icon path data (`lucide-static` v0.468.0) into FaSlide's native path format. Lucide is not a runtime dependency; only the generated source is included. Its license notice follows.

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

## Formula and font material derived from open-pptd

- **KaTeX 0.18.2** (MIT): `packages/compiler/src/formula/vendor/katex.mjs` is a vendored single-file build producing MathML, with no CSS or font assets. It was carried over through open-pptd; copyright belongs to the KaTeX Authors.
- **open-pptd MathML-to-OMML parser** (MIT): `packages/compiler/src/formula/mathml2omml.js`, `xml-parser.js`, and `escape.js` are ported from open-pptd v3.0.2 `packages/model/` and retain their original file headers. open-pptd declares them MIT; the parser reproduces the behavior of Microsoft's official MML2OMML.XSL.
- **open-pptd ChartEx style templates** (MIT): `packages/pptx/src/charts/chartex-style.ts` ports the default `cs:chartStyle id="395"` and `cs:colorStyle id="10"` templates from open-pptd v3.0.2 `packages/writer/chartex-style.js`. FaSlide's ChartEx XML builder, hierarchy model, workbook layout and deterministic IDs are implemented independently in TypeScript; stale/duplicate parts from the reference are not copied.
- **sfntly MTX encoder reference** (Apache License 2.0): `packages/fonts/src/mtx.ts` is a TypeScript port of the MicroType Express compression approach in sfntly's Java `MtxWriter`, `MtxFontBuilder`, `GlyfEncoder`, `CvtEncoder`, `HdmxEncoder`, `LzcompCompress`, `HuffmanEncoder`, `BitIOWriter` and `MagnitudeDependentWriter` (Copyright 2011 Google Inc., https://github.com/googlefonts/sfntly). It is compiled/executed as pure TypeScript with no sfntly runtime; the port adds typed structures, deterministic integration with FaSlide subsets and host compatibility fixes. Apache-2.0 license text: https://www.apache.org/licenses/LICENSE-2.0 .
- **Font registry**: `assets/fonts/registry.json` follows the open-pptd catalog of 27 registered library fonts and 12 system reference fonts, including license fields. Fonts have their own upstream terms (SIL OFL 1.1, vendor free-commercial licenses such as Alimama, IPA Font License 1.0, and others); each entry's `license` field is authoritative. The repository, source archives, and runtime archives do not contain or distribute library font binaries. Registered library fonts are downloaded on demand into the user's cache; see `assets/fonts/LICENSES.md` for sources and license notes.
- **Test font fixture**: `tests/unit/fonts/fixtures/Extra.otf` is a miniature OTF from KaTeX 0.16.22 (MIT) used only as a unit-test input; it is not a font-library asset and is not included in runtime archives.

Microsoft PowerPoint is used only for local acceptance checks and is not a runtime or installation dependency. Earlier sample decks and reference screenshots are not part of the current repository.
