# FaSlide

Describe presentations in TypeScript and generate native, editable PowerPoint slides. Authored modules are the source of truth: one `deck.ts` or a project of page modules produces one native `.pptx`.

## Install the CLI

Requires Node.js 22 or newer. The installer sets up the `faslide` CLI runtime; no global npm install is needed.

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
```

Linux or macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
```

Install the authoring skill into an agent skills directory:

```powershell
faslide skill install                          # ~/.agents/skills/faslide
faslide skill install --dir ~/.claude/skills    # ~/.claude/skills/faslide
```

## CLI

```powershell
faslide build deck.ts -o deck.pptx                 # validate and write one native PPTX
faslide build project-dir -o deck.pptx             # a directory resolves to its deck.ts
faslide fonts list                                 # canonical library family names, one per line
faslide fonts fetch "Source Han Serif CN" MiSans   # explicitly populate the local font cache
faslide icons list                                 # canonical outline icon names, one per line
faslide icons fetch lightbulb                      # idempotent; bundled icons are already available
faslide shapes list                                # native preset shape names, no fetch required
```

`build` accepts a file or a directory containing `deck.ts`. Without `-o`, output goes beside the entry with a `.pptx` extension. Validation errors block writing and leave an existing output untouched. Builds are offline; fetch chosen library fonts explicitly first.

## Authoring model

FaSlide has one plain-data authoring surface:

- `defineTheme({...})` returns opaque handles. Theme values are opt-in and apply only where referenced, for example `theme.colors.primary`, `theme.fonts.heading`, `theme.textStyles.title`, `theme.surfaceStyles.card`, `theme.tableStyles.report`, and `theme.chartStyles.brand`.
- Drawing values are ordinary data: colors are strict `#RRGGBB` strings or same-theme handles; fills accept a color, `{color, opacity}`, `{kind:"linearGradient", angle, stops}`, or `null`; strokes accept a color, `{color, width?, dash?, opacity?}`, or `null`; shadows accept a descriptor, a shadow handle, or `null`.
- A plain local text style is a patch containing only written fields. A theme text-style handle is a complete role. Node, paragraph, and inline-span overrides merge property by property, so `{italic:true}` changes italic without resetting inherited font, size, or color.
- Tables use grouped header/body/border/padding styles and cell text patches. Charts use plain chart styles or theme chart-style handles. Native bullets and numbering use `paragraph({ parts, list })`.
- Reusable UI is a normal project function returning author nodes or nested `AuthorChildren`. See the [component guide](skill/faslide/references/components.md).
- Invalid options, raw token strings outside theme definitions, foreign or handwritten handles, negative sizes, and unsupported opacity or motion targets produce structured diagnostics instead of being coerced.

## Quick start

### Theme and fonts

```ts
import { defineDeck, defineTheme, section, slide, text, paragraph, roundRect, rect } from "@faslide/sdk";

const theme = defineTheme({
  colors: {
    background: "#F6F2EA", surface: "#FFFDF8", text: "#1C2A2E", muted: "#52646A",
    primary: "#0C615F", onPrimary: "#FFFFFF", accent: "#D05B3D", onAccent: "#FFFFFF",
    border: "#D9D2C4", positive: "#127052", warning: "#9A6100", danger: "#A82D3C", info: "#245C8C",
  },
  fonts: {
    heading: "Source Han Serif CN",                       // exact name from `faslide fonts list`
    body: "MiSans",
    brand: { file: "assets/fonts/Brand-Regular.ttf" },    // project-local TTF/OTF, single field
  },
  spacing: { sm: 8, md: 16, lg: 24 },
  radii: { card: 20 },
  strokeWidths: { hairline: 1 },
  shadows: { soft: { color: "#000000", blur: 22, offsetY: 8, opacity: 0.08 } },
  textStyles: {
    title: { font: "heading", size: 64, lineHeight: 1.12, color: "text", italic: false },
    lead: { font: "body", size: 24, lineHeight: 1.5, color: "muted" },
    label: { font: "brand", size: 18, lineHeight: 1.4, color: "onPrimary" },
  },
  surfaceStyles: {
    card: { fill: "surface", stroke: { color: "border", width: "hairline" }, shadow: "soft", radius: "card", padding: "lg" },
    accentRule: { fill: "accent", radius: "sm" },
  },
});

const deck = defineDeck({
  title: "Launch Review",
  author: "Product Strategy",
  language: "en-US",
  theme,
  fontEmbedding: "subset",
  sections: [section({
    id: "opening",
    slides: [slide({
      id: "cover",
      notes: "Opening framing for the review.",
      transition: "fade",
      children: [
        text({ id: "title", box: [88, 148, 1000, 170], text: "Launch Review", style: theme.textStyles.title }),
        text({ id: "lead", box: [88, 326, 940, 80], text: "What we learned, and what comes next.", style: theme.textStyles.lead }),
        rect({ id: "rule", box: [88, 434, 132, 10], style: theme.surfaceStyles.accentRule }),
        roundRect({ id: "badge", box: [88, 492, 280, 76], style: theme.surfaceStyles.card, text: "Q2 2026", textStyle: theme.textStyles.label, inset: 20 }),
        text({
          id: "agenda", box: [88, 604, 940, 80], style: theme.textStyles.lead,
          text: [
            paragraph({ parts: ["Confirm the launch date."], list: { kind: "number" } }),
            paragraph({ parts: ["Review open risks."], list: { kind: "number" } }),
          ],
        }),
      ],
    })] })],
});

export default deck;
```

Assign library fonts by their exact canonical family name. A project-local font is the single-field object `{ file: "assets/fonts/Name.ttf" }`; its family is read from the font bytes. Inside `defineTheme`, text and table styles can name a font role by key such as `"heading"`. Node properties and local styles use handles such as `theme.fonts.body`. Run `faslide fonts fetch <family...>` for selected library families before building offline.

### Project layout

```text
project/
  deck.ts             # imports pages and defines deck metadata, theme, section order
  theme.ts            # optional shared theme
  pages/
    cover.ts          # default export slide({...})
    findings.ts
  components/
    stat-card.ts      # ordinary functions returning author nodes
  assets/
    images, fonts     # project-root-relative, self-contained in this folder
```

`deck.ts` and its imported modules are bundled fresh for each build, so edits to pages or local functions take effect next time.

### Local components

```ts
import { paragraph, roundRect, type AuthorNode, type SurfaceStyleLike, type Paragraph } from "@faslide/sdk";
import theme from "./theme";

interface SummaryProps { label: string; value: string; box: [number, number, number, number]; style?: SurfaceStyleLike }

function Summary({ label, value, box, style = theme.surfaceStyles.card }: SummaryProps): AuthorNode {
  const content: Paragraph[] = [
    paragraph({ parts: [label], style: theme.textStyles.lead }),
    paragraph({ parts: [value], size: 48, lineHeight: 1.1, color: theme.colors.text }),
  ];
  return roundRect({ box, style, text: content, inset: theme.spacing.lg });
}
```

The function returns a normal SDK node. Components can nest calls and return arrays with `false`, `null`, or `undefined` to omit optional items. IDs are assigned deterministically after flattening, so repeated calls without explicit IDs do not collide.

## Native output

- Editable text with structured paragraphs, spans, inline/display OMML formulas, native bullet/number lists, images, shapes, lines, 177 official non-connector preset shapes exported as native `a:prstGeom` with typed adjustment handles, custom paths as `a:custGeom`, and native groups.
- Compile-time `stack`, `row`, and `grid` layout; overflow and missing-frame diagnostics.
- Native tables with merged cells, grouped styles, cell patches, row growth, borders, and formula-bearing cells.
- Editable native data charts: classic ChartML for column, bar, line, area, pie, doughnut, scatter, bubble, radar, candlestick, waterfall (stacked-column approximation with derived signed labels), and combo; native ChartEx for treemap and sunburst on modern desktop PowerPoint.
- Theme colors, canonical library or project-local fonts, complete named text styles, surface styles, grouped table styles, chart styles, spacing, radii, stroke widths, and shadows.
- Native slide transitions and object motion on eligible nodes and groups; unsupported targets are diagnosed.
- `fontEmbedding: "none" | "subset" | "full"` per deck. The default `"subset"` embeds used-glyph subsets of faces used by the compiled Scene, `"full"` embeds complete used faces, and `"none"` disables embedding explicitly.

## Documentation

- [Authoring skill](skill/faslide/SKILL.md) · [API reference](skill/faslide/references/api.md) · [Visual design guide](skill/faslide/references/design.md) · [Function components](skill/faslide/references/components.md)
- [Architecture](docs/ARCHITECTURE.md) · [Development](docs/DEVELOPMENT.md) · [Verification](docs/VERIFICATION.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
