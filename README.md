# FaSlide

Describe presentations in TypeScript and generate native, editable PowerPoint slides.

`deck.ts` is the only source of truth. One file or a project of page modules produces one resolved Scene and one `.pptx`.

## Install CLI

Requires Node.js 22 or newer. The installer sets up the `faslide` CLI runtime; no npm install is needed.

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
```

Linux / macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
```

## Install the authoring skill

```powershell
faslide skill install                          # ~/.agents/skills/faslide
faslide skill install --dir ~/.claude/skills    # ~/.claude/skills/faslide
```

## Usage

```powershell
faslide build deck.ts -o deck.pptx                 # validate and write one native PPTX
faslide build project-dir -o deck.pptx             # directory resolves deck.ts
faslide fonts list                                 # one canonical family name per line
faslide fonts fetch "Source Han Serif CN" MiSans   # explicitly populate the local cache
faslide icons list                                 # one canonical icon name per line
faslide icons fetch lightbulb                      # current icons are bundled; future resources use this form
faslide shapes list                                # native preset shape names; no fetch needed
```

`build` uses the directory named by the entry (or directory argument). Without `-o`, output is `deck.pptx` beside the entry. Errors block writing and leave any previous output untouched. Builds never download fonts: fetch the chosen library families explicitly first.

### Fonts in authored decks

Assign each theme role a plain value: an exact registered family name from `faslide fonts list`, or `{ file: "assets/fonts/Name.ttf" }` for a project-local font.

```ts
const theme = defineTheme({
  colors,
  fonts: {
    heading: "Source Han Serif CN",                     // canonical library family string
    body: "MiSans",
    brand: { file: "assets/fonts/Brand-Regular.ttf" }, // local file; metadata is read from the font
  },
  textStyles: {
    title: { font: "heading", size: 48, lineHeight: 1.2, color: "text" },
  },
});

text({ id: "title", box: [80, 80, 900, 100], text: "Title", style: theme.textStyles.title });
text({ id: "brand", box: [80, 200, 900, 70], text: "Brand", font: theme.fonts.brand, size: 28 });
```

Theme role keys are semantic names. Node and local-style `font` properties take theme handles such as `theme.fonts.body`. Library family strings are matched exactly.

### Minimal single-file deck

```ts
import { defineDeck, defineTheme, rect, section, slide, text } from "@faslide/sdk";

const theme = defineTheme({
  colors: {
    background: "#F7F3EA", surface: "#FFFFFF", text: "#1B2726", muted: "#5C6A65",
    primary: "#1D5C63", onPrimary: "#FFFFFF", accent: "#B4532A", onAccent: "#FFFFFF",
    border: "#D9D3C5", positive: "#176149", warning: "#8A5A00", danger: "#A12832",
    info: "#1D587A",
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans", emphasis: "Source Han Serif CN", mono: "MiSans" },
  textStyles: {
    title: { font: "heading", size: 64, lineHeight: 1.12, color: "text" },
    lead: { font: "body", size: 24, lineHeight: 1.5, color: "muted" },
  },
  surfaceStyles: {
    rule: { fill: "accent", radius: "sm" },
  },
});

export default defineDeck({
  title: "Launch Review",
  theme,
  sections: [section({
    id: "opening",
    slides: [slide({
      id: "cover",
      children: [
        text({ id: "title", box: [88, 176, 900, 180], text: "Launch Review", style: theme.textStyles.title }),
        text({ id: "lead", box: [88, 360, 900, 80], text: "What we learned, and what comes next.", style: theme.textStyles.lead }),
        rect({ id: "rule", box: [88, 470, 120, 12], appearance: theme.surfaceStyles.rule }),
      ],
    })],
  })],
});
```

Colors, fonts and styles are explicit values. `theme.colors.primary` / `theme.textStyles.title` are typed references; an untinted `#RRGGBB` is a deliberate local exception. Defining a theme value does not apply it to anything until referenced.

### Multi-file project

```text
project/
  deck.ts             # imports pages and defines deck metadata + section order
  theme.ts            # optional shared theme
  pages/
    cover.ts          # default export slide({...})
    findings.ts
  components/         # optional shared page fragments
  assets/             # images / custom fonts, paths relative to project root
```

Main files compose pages with normal TypeScript imports. Each build re-evaluates page modules and components as a fresh module graph.

### Optional components

```ts
import { footer, metricCard } from "@faslide/components";
import theme from "./theme";

const card = metricCard({
  box: [80, 180, 320, 150], label: "Gross margin", value: "42.6%",
  appearance: theme.surfaceStyles.card,
  labelStyle: theme.textStyles.caption,
  valueStyle: theme.textStyles.metric,
});
```

Components never read the deck theme implicitly. Pass token handles/styles explicitly or use their neutral baseline.

## Features

- Native text with structured paragraphs/spans, inline math, shapes, lines, preset shapes, groups and Stack/Row/Grid layout.
- Editable images, tables with merges/formulas, block and inline OMML formulas.
- Native editable data charts: classic ChartML for column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, waterfall (stacked-bar approximation) and combo; native ChartEx for treemap and sunburst (hierarchy nodes, Office 2016+ PowerPoint).
- Theme `fonts` values are plain exact family strings from `faslide fonts list` or plain `{ file }` local font descriptors.
- Font embedding is authored per deck with `fontEmbedding: "none" | "subset" | "full"`. It defaults to `"subset"`, which embeds a glyph subset (MTX-compressed EOT for TTF) of only the faces actually used by the compiled Scene. Set `"none"` explicitly to disable embedding, or `"full"` to embed complete used faces.
- Native slide transitions and object animations. Unsupported optional refinements are ignored before Scene; content errors still fail.
- Themes support palette/custom colors, registered or project-local fonts, text styles, surface styles, table/chart styles, spacing, radii, stroke widths, shadows and chart palettes.

## Documentation

- [Authoring skill](skill/faslide/SKILL.md) · [API reference](skill/faslide/references/api.md) · [Design guidance](skill/faslide/references/design.md)
- [Architecture](docs/ARCHITECTURE.md) · [Development](docs/DEVELOPMENT.md) · [Verification](docs/VERIFICATION.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
