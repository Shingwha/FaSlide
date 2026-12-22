# Third-party model assets

The following models are from [Poly Haven](https://polyhaven.com/) and are released under
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

- **Adjustable Wrench** — Mateusz Sadek
  - Source: https://polyhaven.com/a/adjustable_wrench
  - Imported from the 1K glTF asset; textures and extensions were removed for the static vector renderer.
  - Geometry was clustered to stay below the Compiler's 5,000-face budget.
- **Medical Box** — Mateusz Sadek
  - Source: https://polyhaven.com/a/medical_box
  - Imported from the 1K glTF asset; textures were replaced with explicit material colors.
- **Ammo Box** — Mateusz Sadek
  - Source: https://polyhaven.com/a/ammo_box
  - Imported from the 1K glTF asset; textures were replaced with explicit material colors.
- **Vintage Oil Lamp** — Mateusz Sadek
  - Source: https://polyhaven.com/a/vintage_oil_lamp
  - Imported from the 1K glTF asset; textures and material extensions were removed for the static vector renderer.
  - Geometry was clustered to stay below the Compiler's 5,000-face budget.

The local `scripts/import-polyhaven.mjs` script reproduces the converted GLB files and metadata sidecars.
