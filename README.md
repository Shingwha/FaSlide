# FaSlide

[中文](README.zh-CN.md) | [English](README.md)

**[Online Gallery](https://shingwha.github.io/FaSlide/)**

FaSlide turns a self-contained TypeScript project into a native, editable PowerPoint presentation. Authored modules are the source of truth; the deliverable is the deck folder plus its generated `.pptx`.

## Features

- Native editable text, lists, shapes, paths, tables, charts, and equations.
- Native picture clips (ellipse, rounded rect, preset shapes, custom paths) over PNG, JPEG, GIF, and SVG artwork.
- Boolean shapes, radial gradients, 54 preset pattern fills, glow, and shape-bound connectors.
- Deterministic Flex/Grid layout with reusable TypeScript functions.
- Embedded fonts, slide transitions, and object animations.
- Cross-platform CLI with offline builds, explicit font fetching, and per-page web previews.
- Typed design-token themes (colors, fonts, named text/shape/table/chart styles) with structured diagnostics and authoring-path locations.
- Bundled authoring Skill for AI agents.

## Install

Node.js 22 or newer on PATH is required to run the CLI, including packaged runtimes. npm is not required.

### CLI

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
```

Linux or macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
```

### Skill

```powershell
faslide skill install
```

## Quick start

```powershell
faslide check my-deck
faslide build my-deck
faslide render my-deck
```

`check` validates the deck, `build` writes `my-deck/my-deck.pptx`, and `render` writes one PNG per page. Start with [Getting Started](docs/getting-started.md) for setup, the first deck, and the full CLI reference; agents should follow [SKILL](skill/faslide/SKILL.md) for the authoring workflow.

## Documentation

| I want to... | Read |
|---|---|
| Install, run my first deck, and look up CLI commands | [Getting Started](docs/getting-started.md) |
| Author or revise a deck (workflow, layout, delivery) | [Authoring Skill](skill/faslide/SKILL.md) |
| Look up types, defaults, diagnostics, and preview fidelity | [API Reference](skill/faslide/references/api.md) |
| Copy a working pattern | [Recipes](skill/faslide/references/recipes.md) |
| Make visual design decisions | [Design Guide](skill/faslide/references/design.md) |
| Understand internals | [Architecture](docs/architecture.md) |
| Contribute, test, or release | [Development](docs/development.md) |
