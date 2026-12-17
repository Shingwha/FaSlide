# Font Test Fixtures

`Extra.otf` (1332 bytes, sfnt tag `OTTO`, `CFF ` outlines, fontkit `unitsPerEm=1000`, family `Extra`) comes from KaTeX 0.16.22 at `src/fonts/lib/Extra.otf`. It is a static OpenType/CFF input for `@faslide/fonts` unit tests, not a product font-library asset. KaTeX is distributed under the MIT License; this fixture is not shipped in the runtime font package.

The larger generated tiny fonts used by shaping, embedding, and integration tests are built in memory by `tests/support/tiny-font.ts` and `tests/support/fonts.ts`. They provide deterministic ASCII metrics without depending on developer-installed fonts or the network.
