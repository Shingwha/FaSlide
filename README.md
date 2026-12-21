# FaSlide

FaSlide turns a self-contained TypeScript project into a native, editable PowerPoint presentation. Authored modules are the source of truth; the deliverable is the deck folder plus its generated `.pptx`.

The public authoring model is a serializable plain schema. Builders such as `Theme`, `Presentation`, `Slide`, `text`, and `roundRect` are thin helpers that create that schema.

## Install the CLI

Requires Node.js 22 or newer.

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
```

Linux or macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
```

Install the authoring skill:

```powershell
faslide skill install
```

Check the installed CLI and Skill versions:

```powershell
faslide --version
faslide update check
faslide skill status
```

## CLI

```powershell
faslide build deck.ts -o deck.pptx
faslide build project-dir -o deck.pptx
faslide fonts list
faslide fonts fetch "Source Han Serif CN" MiSans
faslide icons list
faslide shapes list
faslide --version
faslide update check
faslide skill status
faslide skill install
faslide skill uninstall --yes
```

`build` accepts a file or a directory containing `deck.ts`. Validation errors block writing and leave an existing output untouched. Builds are offline; fetch chosen library fonts explicitly first.

## Update

The CLI and Skill share one release version. The installer always downloads the
latest GitHub Release runtime, so updating the CLI uses the same command as the
first install. Then update the Skill from the newly installed runtime:

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
faslide skill install
```

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
faslide skill install
```

`faslide update check` is explicit, cached for 24 hours, and never runs during
`build`. It reports both CLI and Skill status without downloading or changing
files.

## Uninstall

Remove the Skill first, then uninstall the CLI:

```powershell
faslide skill uninstall --yes
powershell -ExecutionPolicy Bypass -File uninstall.ps1 -Yes
```

```bash
faslide skill uninstall --yes
sh uninstall.sh --yes
```

Both uninstallers preview their actions unless `--yes` / `-Yes` is supplied.
Downloaded fonts are preserved by default; use `--purge-font-cache` /
`-PurgeFontCache` to remove them too.

## Quick start

```ts
import {
  Theme, Presentation, Section, Slide,
  text, roundRect, container, chart, table, cell,
} from "@faslide/sdk";

const theme = Theme({
  id: "brand",
  colors: {
    background: "#F6F2EA",
    surface: "#FFFDF8",
    text: "#1C2A2E",
    muted: "#52646A",
    primary: "#0C615F",
    onPrimary: "#FFFFFF",
    accent: "#D05B3D",
    border: "#D9D2C4",
  },
  fonts: {
    heading: "Source Han Serif CN",
    body: "MiSans",
  },
  textStyles: {
    title: { fontFamily: "heading", fontSize: 64, lineHeight: 1.12, color: "text" },
    body: { fontFamily: "body", fontSize: 24, lineHeight: 1.5, color: "text" },
  },
  shapeStyles: {
    card: {
      fill: "surface",
      stroke: { color: "border", width: 1 },
      boxShadow: "soft",
      borderRadius: 20,
      padding: 24,
    },
  },
});

export default Presentation({
  title: "Launch Review",
  author: "Product Strategy",
  language: "en-US",
  theme,
  sections: [
    Section({
      id: "review",
      slides: [
        Slide({
          id: "cover",
          children: [
            text({
              box: [88, 148, 1000, 170],
              text: "Launch Review",
              style: theme.textStyles.title,
            }),
            roundRect({
              box: [88, 420, 420, 160],
              style: theme.shapeStyles.card,
              textFrame: {
                text: "Ready to ship",
                style: theme.textStyles.body,
                verticalAnchor: "middle",
              },
            }),
            container({
              frame: [88, 320, 1000, 80],
              display: "flex",
              flexDirection: "row",
              gap: 16,
              alignItems: "center",
              justifyContent: "space-between",
              children: [
                text({ size: { width: 480, height: 60 }, text: "Margin" }),
                text({ size: { width: 480, height: 60 }, text: "Activation" }),
              ],
            }),
          ],
        }),
      ],
    }),
  ],
});
```

## Authoring model

- `Theme(...)` creates a theme definition and typed theme references such as `theme.colors.primary` and `theme.textStyles.title`.
- Theme references are plain data: `{ $theme: "brand", $path: "colors.primary" }`.
- `Presentation(...)`, `Section(...)`, and `Slide(...)` create the document structure.
- Node builders create plain objects with an explicit `kind`.
- `style` patches compose with `base`:
  ```ts
  style: {
    base: theme.textStyles.title,
    fontSize: 60,
    color: theme.colors.accent,
  }
  ```
- `undefined` inherits. `"none"` clears fill, stroke, shadow, or borders where supported.
- `Container` is the only layout node. It supports a deterministic CSS Flex/Grid subset:
  ```ts
  container({
    frame: [0, 0, 800, 200],
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 16,
    children: [...],
  });
  ```
- `frame`/`box` is an absolute canvas rectangle on Slides and a local rectangle inside Groups. `size` is only a Container-child layout hint; Container computes the child position.
- `textFrame` groups shape text content, typography, padding, alignment, anchoring, and auto-size behavior.
- Ordinary TypeScript functions are the authoring layer. Use them for reusable visuals, data transforms, conditional content, and generated pages. Returned arrays inline nodes; `false`, `null`, and `undefined` omit items.

The full deck can be serialized and restored:

```ts
const json = JSON.stringify(presentation);
const restored = JSON.parse(json);
compileDeck(restored);
```

Authoring functions run while the entry module graph is loaded, before normalization. They must be synchronous and deterministic, and must return plain schema objects, arrays, or data. Functions never enter the serialized presentation or Scene. Use stable IDs for generated nodes and pass theme/data explicitly instead of relying on hidden context.

## Project layout

```text
project/
  deck.ts
  theme.ts
  data/
  lib/
  ui/
  pages/
  assets/
    images/
    fonts/
```

Use `lib/` for pure data and automation functions, `ui/` for reusable visual functions, and `pages/` for slide factories. Assets are project-root-relative. Each build evaluates the imported module graph fresh.

## Native output

FaSlide exports native editable text, lists, shapes, preset geometry, custom paths, pictures, tables, ChartML/ChartEx charts with workbooks, OMML equations, embedded fonts, transitions, and object animations.

Automated checks do not replace visual review in desktop PowerPoint.

## Documentation

- [Authoring skill](skill/faslide/SKILL.md)
- [API reference](skill/faslide/references/api.md)
- [Recipes](skill/faslide/references/recipes.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development](docs/DEVELOPMENT.md)
- [Verification](docs/VERIFICATION.md)
