# Project Test Fixtures

- `multifile-deck/` is a self-contained FaSlide project with a theme module, imported page modules, a local image asset, and project-local ordinary function components (`StatCard` in `pages/results.ts`). Tests copy it to temporary directories, build it through the CLI and compiler, and modify imported pages to prove each compile evaluates a fresh module graph.
- `overflow-deck/` is an intentionally invalid project whose text exceeds its fixed box. Tests use it to confirm `LAYOUT_OVERFLOW` diagnostics block output and leave no file behind.

Fixtures use canonical library family names from the font registry. Tests supply tiny in-memory font bytes so they stay deterministic and offline.
