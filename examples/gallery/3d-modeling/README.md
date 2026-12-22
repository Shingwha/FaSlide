# 3D Modeling / Native Shapes

A 12-page gallery example built only with the public FaSlide `model3D()` API. It combines
CC0 models from Poly Haven with small procedural primitive, lattice, and terrain assets, and does
not import code from any experiment.

## Pages

1. Cover: adjustable wrench, medical box, and vintage oil lamp.
2. Adjustable wrench in solid and x-ray treatments.
3. Seven primitive forms.
4. Medical box structure and component callouts.
5. Adjustable wrench detail.
6. Source, theme, mono, clay, and x-ray material studies.
7. None, feature, all, and hidden-line edge treatments.
8. Exploded medical box.
9. X-ray ammo box and vintage oil lamp.
10. Camera and lighting studies on the vintage oil lamp.
11. Landscape, lattice, and terrain topology.
12. Final tool, storage, and field-case composition.

## Regenerate assets

```sh
node examples/gallery/3d-modeling/scripts/generate-models.mjs
npx tsx examples/gallery/3d-modeling/scripts/import-polyhaven.mjs
```

The first script writes procedural primitive, lattice, and terrain assets. The second downloads
the CC0 Poly Haven models, strips unsupported textures/extensions, applies explicit colors, and
writes budget-safe GLB files. See `assets/ATTRIBUTION.md` for sources and authors.

## Build

```sh
npm run build:cli
node dist/cli/faslide.mjs build examples/gallery/3d-modeling/deck.ts \
  -o examples/gallery/3d-modeling/3d-modeling.pptx
```

The deck is discovered automatically by the gallery build through `gallery.json`.
