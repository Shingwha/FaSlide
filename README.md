# FaSlide

Describe presentations in TypeScript and generate native, editable PowerPoint slides.

## Install CLI

Requires Node.js 22 or newer. The installer only sets up the `faslide` CLI runtime; no npm install is needed.

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
```

Linux / macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
```

## Install the SKILL

Install or update the bundled authoring guide for coding agents:

```powershell
faslide skill install                          # ~/.agents/skills/faslide
faslide skill install --dir ~/.claude/skills    # ~/.claude/skills/faslide
```

The default target is `~/.agents/skills/faslide`. `--dir` names the parent skills directory.

## Usage

```powershell
faslide build deck.ts -o deck.pptx     # validate and write a native PPTX
faslide studio .                       # preview and edit locally
faslide fonts                          # show cached and available fonts
faslide fonts "Source Han Serif CN"    # preload a font into the local cache
```

`build` lists errors and blocks writing when validation fails; a successful build writes the PPTX atomically. Without `-o`, the output is `deck.pptx` next to the entry file.

A minimal `deck.ts`:

```ts
import { atelierTheme, defineDeck, rect, section, slide, text } from "@faslide/sdk";

export default defineDeck({ title: "Launch Review", theme: atelierTheme, language: "en-US" }, [
  section("opening", {}, [
    slide({ id: "cover" }, [
      text("Launch Review", { id: "title", box: [88, 180, 900, 120], role: "display" }),
      text("What we learned, and what comes next.", { id: "lead", box: [88, 320, 900, 56], role: "lead" }),
      rect({ id: "rule", box: [88, 420, 120, 6], fill: "accent.base" }),
    ]),
  ]),
]);
```

## Source Development

```powershell
npm install
npm run build:cli        # bundle the CLI
npm run build:studio     # build the Studio frontend
npm run package:runtime  # build a self-contained runtime archive for this platform
npm run check            # typecheck, build, and test
npm run test:e2e         # real-Chrome smoke test
```

## Features

- Native text, preset shapes, lines and arrows, groups, and Stack/Row/Grid layout.
- Lucide outline icons drawn as native shapes.
- Native tables with merges, borders, padding, striping, and cell formulas.
- Images with cropping, fit modes, shape masks, borders, shadows, and transparency.
- Block and inline formulas as native OMML.
- Native column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, and combo charts; waterfall via stacked bars; heatmap, treemap, sunburst, and sankey as editable schematic shapes.
- Slide transitions and object animations as native PowerPoint effects.
- Semantic theme roles for color; fonts download on demand into a local cache.
- Studio: local preview, live reload for code projects, visual editing for managed decks, and PPTX export.

## Documentation

- [FaSlide SKILL](skill/faslide/SKILL.md)
- [SDK API reference](skill/faslide/references/api.md) / [Design guide](skill/faslide/references/design.md)
- [Architecture](docs/ARCHITECTURE.md) / [Development](docs/DEVELOPMENT.md) / [Verification](docs/VERIFICATION.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
