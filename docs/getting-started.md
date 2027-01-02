# Getting Started

## Requirements

- Node.js 22 or newer on `PATH` — required to run the CLI, including packaged runtimes. npm is not required.
- A local Chrome, Edge, or Chromium for `faslide render`.
- No PowerPoint or LibreOffice installation is required to build or preview.

Runtime packages bundle the JS dependencies, not Node; font binaries are downloaded explicitly with `faslide fonts fetch` and cached under `~/.faslide/assets/fonts`.

## Install the CLI

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
```

Linux or macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
```

Verify with `faslide --version`. `faslide update check` reports whether a newer CLI or Skill is available.

## Install the Skill

```powershell
faslide skill install
```

The default destination is `~/.agents/skills/faslide`; use `--dir` to target another agents skills directory. The Skill is self-contained: it carries `SKILL.md` plus the API, recipes and design references.

## Create your first deck

Create a project folder and add the starter files from [recipes §1](../skill/faslide/references/recipes.md#1-minimal-deck): `theme.ts` (palette, fonts and named styles) and `deck.ts` (metadata, sections and pages). The compiler entry is `deck.ts`; the standard authoring workflow keeps visual variables and styles in `theme.ts`. See the [project layout](../skill/faslide/SKILL.md#project-layout) for the full convention.

Fetch the starter fonts, then check, build and preview:

```powershell
faslide fonts fetch "Source Han Serif CN" MiSans
faslide check my-deck
faslide build my-deck
faslide render my-deck
```

`check` runs the same validation as `build` without writing a PPTX. `build` writes `my-deck/my-deck.pptx` by default, writes atomically, and leaves an existing output untouched when validation fails. Builds are offline: fonts must already be cached or supplied as local `{ file }` fonts. `render` compiles the same Scene through the web renderer and writes one PNG per page to `my-deck/render/my-deck-01.png`, `-02.png`, …; open every page image before delivery. The complete workflow (brief, scaffold, author, build, render, inspect, deliver) is in [SKILL.md](../skill/faslide/SKILL.md).

## CLI reference

### Build, check, render

| Command | What it does |
|---|---|
| `faslide build <deck-folder\|deck.ts> [-o <out.pptx>] [--json]` | Validate and write a native PPTX. Default output: `<deck-folder>/<deck-folder-name>.pptx`. |
| `faslide check <deck-folder\|deck.ts> [--json]` | Validate without writing a PPTX. |
| `faslide render <deck-folder\|deck.ts> [-o <dir>] [--name <stem>] [--pages 1,3] [--scale <n>] [--browser <path>] [--json]` | Render preview PNGs through headless Chrome/Edge/Chromium. |

Options:

| Option | Meaning |
|---|---|
| `-o`, `--out` | Build: output `.pptx` path. Render: output directory (default `<deck>/render`). |
| `--name <stem>` | Render filename prefix (default: deck stem). |
| `--pages 1,3` | Render only the listed one-based pages. |
| `--scale <n>` | Screenshot scale factor (default: 1). |
| `--browser <path>` | Chrome/Edge/Chromium executable (or set `FASLIDE_BROWSER`). |
| `--json` | Print a machine-readable result instead of human-readable output. |

Output rules:

- `build` derives the default output name from the deck folder: a `deck.ts` or `index.ts` entry uses the containing folder name, another entry uses its file stem. Validation errors do not overwrite an existing output.
- `render` uses the same deck stem as its default prefix; `--name` overrides it. The prefix is independent of `build -o`.
- A full render removes stale PNGs for that prefix. A partial render removes only PNGs past the current page count.
- `--json` returns machine-readable diagnostics and results for build, check and render. Reported validation or render failures use `{ ok: false, diagnostics }` and a non-zero exit code. See [API Reference §12](../skill/faslide/references/api.md#12-build-diagnostics-and-preview-fidelity) for JSON shapes, diagnostics and preview fidelity.

### Resources, Skill and updates

| Command | What it does |
|---|---|
| `faslide fonts list` / `faslide fonts fetch <family...>` | List built-in font families / fetch named fonts into the local cache. |
| `faslide icons list` | List built-in icon names. |
| `faslide shapes list` | List built-in preset shape names with descriptions and adjustment hints. |
| `faslide skill status [--dir <skills-dir>]` | Show whether the installed Skill is current, outdated or locally modified. |
| `faslide skill install [--dir <skills-dir>] [--force]` | Install or update the bundled Skill. |
| `faslide skill uninstall [--dir <skills-dir>] [--yes]` | Uninstall the Skill after a preview; `--yes` performs the removal. |
| `faslide update check [--dir <skills-dir>] [--force] [--json]` | Check for newer CLI and Skill versions. |

## Update and uninstall

Check versions and update the CLI with the same installer used for the first install, then update the Skill:

```powershell
faslide --version
faslide update check
faslide skill status
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
faslide skill install
```

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
faslide skill install
```

The uninstall scripts live in the repository, not in the CLI installation. First uninstall the Skill, then download and run the CLI uninstaller (from a checkout, run the script directly):

```powershell
faslide skill uninstall --yes
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/uninstall.ps1 -OutFile uninstall.ps1
powershell -ExecutionPolicy Bypass -File .\uninstall.ps1 -Yes
```

```bash
faslide skill uninstall --yes
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/uninstall.sh -o uninstall.sh
sh uninstall.sh --yes
```

Both uninstallers preview their actions unless `--yes` / `-Yes` is supplied. Downloaded fonts are preserved by default; use `--purge-font-cache` / `-PurgeFontCache` to remove them too.

## Next steps

- Authoring workflow and project layout: [SKILL.md](../skill/faslide/SKILL.md)
- Copyable patterns: [Recipes](../skill/faslide/references/recipes.md)
- Exact types, defaults and diagnostics: [API Reference](../skill/faslide/references/api.md)
- Visual direction and page design: [Design Guide](../skill/faslide/references/design.md)
