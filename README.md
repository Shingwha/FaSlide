# FaSlide

[中文](README.zh-CN.md) | [English](README.md)

**[Online Gallery](https://shingwha.github.io/FaSlide/)**

FaSlide turns a self-contained TypeScript project into a native, editable PowerPoint presentation. Authored modules are the source of truth; the deliverable is the deck folder plus its generated `.pptx`.

## Features

- Native editable text, lists, shapes, paths, tables, charts, and equations.
- Native picture clips (ellipse, rounded rect, preset shapes, custom paths) over PNG, JPEG, GIF, and SVG artwork.
- Boolean shape helpers, radial gradients, 54 preset pattern fills, glow, and shape-bound connectors.
- Deterministic Flex/Grid layout with reusable TypeScript functions.
- Embedded fonts, slide transitions, and object animations.
- Cross-platform CLI with offline builds, explicit font fetching, and per-page web previews.
- Bundled authoring Skill for AI agents.

## Install

Requires **Node.js 22 or newer**. npm is not required.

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

### Verify

```powershell
faslide --version
faslide update check
faslide skill status
```

## Basic usage

```powershell
faslide build deck.ts -o deck.pptx
faslide render deck.ts
```

`build` accepts a file or a directory containing `deck.ts`. Validation errors block writing and leave an existing output untouched. Builds are offline; fetch chosen library fonts explicitly first. `render` writes one PNG per page to `<deck>/render/`.

## Documentation

- [Getting Started](docs/getting-started.md)
- [Authoring Skill](skill/faslide/SKILL.md)
- [API Reference](skill/faslide/references/api.md)
- [Recipes](skill/faslide/references/recipes.md)
- [Design Guide](skill/faslide/references/design.md)
- [Architecture](docs/architecture.md)
- [Development](docs/development.md)
