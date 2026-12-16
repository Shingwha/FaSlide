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

`build` blocks only on errors and writes the PPTX atomically after validation. Without `-o`, the output is `deck.pptx` next to the entry file. CLI output is English.

A minimal `deck.ts`:

```ts
import { defineDeck, defineTheme, rect, section, slide, text } from "@faslide/sdk";

const theme = defineTheme({
  colors: {
    background: "#F7F3EA", surface: "#FFFFFF", text: "#1B2726", muted: "#5C6A65",
    primary: "#1D5C63", onPrimary: "#FFFFFF", accent: "#B4532A", onAccent: "#FFFFFF",
    border: "#D9D3C5", positive: "#176149", warning: "#8A5A00", danger: "#A12832",
    info: "#1D587A", chart: "#2B6B78",
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans", emphasis: "Source Han Serif CN", mono: "MiSans" },
});

export default defineDeck({ title: "Launch Review", theme, language: "en-US" }, [
  section("opening", {}, [
    slide({ id: "cover" }, [
      text("Launch Review", { id: "title", box: [88, 180, 900, 120], role: "display" }),
      text("What we learned, and what comes next.", { id: "lead", box: [88, 320, 900, 56], role: "lead", color: "#4F5F5B" }),
      rect({ id: "rule", box: [88, 420, 120, 6], fill: "accent" }),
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
- Custom deck themes through `defineTheme`: a semantic color palette for theme tokens or direct `#RRGGBB` color overrides on nodes.
- Fonts default to MiSans, with per-role choices from the registered fonts; Alimama faces are opt-in display choices, and fonts download on demand into a local cache.
- Studio: local preview, live reload for code projects, visual editing for managed decks with a neutral default theme, local palette and font controls, and PPTX export.

## Documentation

- [FaSlide SKILL](skill/faslide/SKILL.md)
- [SDK API reference](skill/faslide/references/api.md) / [Design guide](skill/faslide/references/design.md)
- [Architecture](docs/ARCHITECTURE.md) / [Development](docs/DEVELOPMENT.md) / [Verification](docs/VERIFICATION.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
