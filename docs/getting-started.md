# Getting Started

## Requirements

- Node.js 22 or newer.
- npm is not required to install or run FaSlide.
- Windows: PowerShell.
- Linux/macOS: `curl` or `wget`, `unzip`, and a SHA-256 utility.

## Install the CLI

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
```

Linux or macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
```

The installer downloads a prebuilt runtime from the latest GitHub Release, verifies
`SHA256SUMS`, installs under `~/.faslide/cli`, and writes the `faslide` launcher.
It does not run npm or build from source.

## Install the Skill

```powershell
faslide skill install
```

The default destination is `~/.agents/skills/faslide`. Use `--dir` to install into
another agent skills directory.

## Create your first deck

Create a project folder:

```text
my-deck/
  deck.ts
  theme.ts
  assets/
```

`deck.ts`:

```ts
import {
  Theme, Presentation, Section, Slide,
  text, roundRect, container,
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
              frame: [88, 148, 1000, 170],
              text: "Launch Review",
              style: theme.textStyles.title,
            }),
            text({
              frame: [88, 250, 1000, 70],
              text: "Ready to ship",
              style: theme.textStyles.body,
            }),
            container({
              frame: [88, 420, 1000, 160],
              display: "flex",
              flexDirection: "row",
              gap: 24,
              children: [
                roundRect({
                  size: { width: 480, height: 160 },
                  style: theme.shapeStyles.card,
                  textFrame: {
                    text: "Margin",
                    style: theme.textStyles.body,
                    verticalAnchor: "middle",
                  },
                }),
                roundRect({
                  size: { width: 480, height: 160 },
                  style: theme.shapeStyles.card,
                  textFrame: {
                    text: "Activation",
                    style: theme.textStyles.body,
                    verticalAnchor: "middle",
                  },
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  ],
});
```

Fetch the fonts used by the example, then build and render:

```powershell
faslide fonts fetch "Source Han Serif CN" MiSans
faslide build my-deck/deck.ts -o my-deck/my-deck.pptx
faslide render my-deck/deck.ts
```

`build` is offline. Missing fonts produce a diagnostic instead of being downloaded
implicitly. Validation errors block writing and leave an existing output untouched.

`render` compiles the same deck through the web renderer and writes one PNG per page to
`my-deck/render/my-deck-01.png`, `-02.png`, …. It needs a local Chrome, Edge, or
Chromium and the deck fonts in the local cache; it does not need PowerPoint or
LibreOffice. Useful options:

```text
-o, --out <dir>     Output directory (default: <deck>/render)
    --name <stem>   Filename prefix (default: exported PPT name)
    --pages 1,3     Render only the listed one-based pages
    --scale <n>     Screenshot scale factor (default: 1)
    --browser <path>  Explicit Chrome/Edge/Chromium executable (or FASLIDE_BROWSER)
```

Author the whole deck before building and rendering. Inspect the rendered PNGs before
delivery. The browser preview approximates a few native effects (glow, pattern fills);
`render` reports `PREVIEW_APPROXIMATION` warnings for pages that use them.

## Project layout

A larger project can use:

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

Use `lib/` for pure data and automation functions, `ui/` for reusable visuals, and
`pages/` for slide factories. Assets are project-root-relative. Each build evaluates
the imported module graph fresh.

## CLI maintenance

Check versions:

```powershell
faslide --version
faslide update check
faslide skill status
```

Update the CLI with the same installer used for the first install, then update the
Skill:

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
faslide skill install
```

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
faslide skill install
```

Uninstall the Skill first, then the CLI:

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

## Runtime package contents

Each platform runtime ZIP contains:

- the prebuilt `bin/faslide.mjs` CLI and `bin/render-runtime.json` (prebundled scene-web app);
- production `node_modules`;
- the SDK and Core source files needed at runtime;
- the bundled Skill;
- font registry and licenses;
- `VERSION.json`, README, and third-party notices.

Font binaries are not included. They are downloaded explicitly with
`faslide fonts fetch` and cached under `~/.faslide/assets/fonts`.

## Next steps

- [Authoring Skill](../skill/faslide/SKILL.md)
- [API Reference](../skill/faslide/references/api.md)
- [Recipes](../skill/faslide/references/recipes.md)
- [Design Guide](../skill/faslide/references/design.md)
- [Architecture](architecture.md)
- [Development](development.md)
