# Project Test Fixtures

- `multifile-deck/` is a self-contained FaSlide project with a theme module, imported page modules, a local picture asset, and a project-local `StatCard` function. Tests copy it to temporary directories, build it through the CLI and compiler, and modify imported pages to prove each compile evaluates a fresh module graph.
- `function-deck/` is a data-driven project that uses pure functions in `lib/`, a reusable visual function in `ui/`, slide factories in `pages/`, and a deck factory in `deck.ts`. It covers nested returned arrays, falsy omissions, conditional pages, stable generated IDs, JSON roundtrips, and deterministic builds.
- `overflow-deck/` intentionally exceeds a fixed text frame. Tests use it to confirm `LAYOUT_OVERFLOW` is a warning and still writes output.
- `invalid-deck/` contains a negative frame height. Tests use it to confirm `VALUE_INVALID` blocks output and leaves no file behind.

Fixtures use the v3 `Theme`, `Presentation`, `Section`, `Slide`, `Container`, and node builders. Tests supply tiny in-memory font bytes so they remain deterministic and offline.
