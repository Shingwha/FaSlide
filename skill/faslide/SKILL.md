---
name: faslide
description: Create or revise native editable PowerPoint (.pptx) decks from TypeScript projects with FaSlide. Use when the user requests a presentation, slide deck, slides, or changes to an existing FaSlide deck, including design, build, rendered inspection, and delivery.
version: 0.2.1
---

# FaSlide

FaSlide turns a self-contained TypeScript project into a native, editable PowerPoint presentation. Authored files are the source of truth; the deliverable is the deck folder plus its generated `.pptx`.

## Documentation route

Start with the lightest document that answers the task:

| Task | Read |
|---|---|
| First Deck or minimal skeleton | [recipes.md](references/recipes.md#1-minimal-deck) |
| Text inside shapes, mixed spans, lists | [recipes.md](references/recipes.md#2-text--shape) |
| Inline emphasis and typography | [recipes.md](references/recipes.md#3-inline-text-styles) |
| Pictures, clipping, photo windows | [recipes.md](references/recipes.md#4-pictures) |
| Tables, merged cells, cell patches | [recipes.md](references/recipes.md#5-tables) |
| Charts, chart styles, and reusable chart cards | [recipes.md](references/recipes.md#6-charts) |
| Layout, reusable functions, parametric composition | [recipes.md](references/recipes.md#7-layout--functions) |
| Connectors, bound flow lines, process diagrams | [recipes.md](references/recipes.md#8-connectors) |
| Animation, timing, transitions, Morph | [recipes.md](references/recipes.md#9-animation-and-transitions) |
| Exact type, default, or semantic | [api.md](references/api.md) |
| Build error | [api.md](references/api.md#15-diagnostics) |
| Visual direction, style, composition, imagery, checklist | [design.md](references/design.md) |

Do not read implementation files under `packages/**` to author a deck. If the recipes and API reference do not answer a question, a single source read is allowed to unblock the work, but report the missing documentation in the final delivery.

## Step 1 — Check the CLI and Skill versions

Run `faslide --help`. If usage prints, the CLI is available. Otherwise use the official installer, then run `faslide --help` again.

- Windows PowerShell: `irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex`
- Linux/macOS: `curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh`

Run `faslide update check`. If a newer CLI or Skill is available, tell the user and ask before updating. Never silently install, overwrite, or uninstall global files.

- `faslide skill status` shows the installed Skill version and status.
- `faslide skill install` installs or updates this guide.
- `faslide skill uninstall` removes this guide after confirmation.

## Step 2 — One round of consultation

For a new deck or a substantial redesign, ask one round of concrete questions with recommended defaults; the reply is the design contract — then author without a second confirmation.

1. Audience, setting, and the takeaway or decision.
2. Visual direction: 2–3 named candidates (from the design.md catalog or invented for the material), each with a one-line impression and why it fits; mark one recommended.
3. Palette and fonts: 2–3 concrete hex palettes (ground/text/primary/accent) and a heading/body pairing from `faslide fonts list` (or brand assets).
4. Scope and objects: page count and page roster, plus the native objects to use (shapes, connectors, charts, tables, pictures, equations, icons, animation) and the material each needs.
5. Evidence and output: supplied assets/sources, missing items as explicit placeholders, research or generated-imagery permission, deck language and output path.

If the user says "you decide", proceed with your recommended defaults and state them in delivery. Skip the full round for small edits.

## Step 3 — Choose the deck folder

Default layout:

```text
<project-directory>/.faslide/
  <deck-name>/
    deck.ts
    theme.ts
    data/
    lib/
    ui/
    pages/
    assets/
    <deck-name>.pptx
```

Rules:

- Always create a named folder, even for one deck.
- Treat `.faslide` as a workspace that can contain several independent decks.
- Operate only on the named or clearly indicated deck.
- Keep each deck self-contained; assets are relative to that deck's entry directory.
- Do not silently overwrite or rename an existing deck.

## Step 4 — Discover resources

```text
faslide fonts list
faslide fonts fetch <family...>
faslide icons list
faslide shapes list
```

Use exact canonical names. Library fonts are fetched explicitly; `build` is offline. Icons and preset shapes ship with the CLI. `faslide shapes list` prints grouped English descriptions with adjustment hints — prefer fitting preset shapes over hand-built rectangles.

## Step 5 — Read the design guide, then author the deck

Read [design.md](references/design.md) before writing pages: it defines the design stance, style reference, composition patterns, rhythm, imagery, preset-shape guidance, baselines, and the pre-delivery checklist. Read only the recipes you need.

Core rules:

- Use `Theme(...)`, `Presentation(...)`, `Section(...)`, and `Slide(...)`.
- Theme references are explicit: `theme.colors.primary`, `theme.fonts.body`, `theme.textStyles.title`.
- Styles are patches. Use `base` to inherit a named style:
  ```ts
  style: { base: theme.textStyles.title, fontSize: 60 }
  ```
- Use `style` for shape/table/chart styling and `textFrame.style` for text.
- Use `padding` for content insets.
- Use `Container` for flow layout. It supports a deterministic Flex/Grid subset — do not let it dictate the page; compose deliberately.
- Use `frame` on Slides and inside Groups. Use `size` only for direct `Container` children; the Container computes their positions.
- `Group` children always use non-negative group-local `frame` coordinates.
- Build nodes with SDK builders. Reusable UI helpers should compose built nodes such as `Chart` or `Shape`, not re-declare authoring input unions.
- Use native objects for structured, editable, or parametric graphics; use picture assets for supplied or composed artwork.
- Use `picture(...).style.clip` to shape photos; `boolean(...)` for merged/cut-out shapes; `connector({ from: { node, side }, to: { node, side }, routing })` for bound flow lines (all preset shapes expose native connection sites; see api.md §8); `radialGradient` / `pattern` / `glow` sparingly for focal depth.
- Use chart-type-safe data label positions. Invalid combinations produce capability diagnostics and fall back to the chart default.
- Use ordinary synchronous TypeScript functions as the authoring layer: `lib/` for pure data transforms, `ui/` for reusable visuals, and `pages/` for slide factories. Returned arrays inline nodes; `false`, `null`, and `undefined` omit items.
- Keep functions deterministic. Use a seeded PRNG for variation; do not use network requests, `Date.now()`, `Math.random()`, hidden global state, or async authoring functions. Generate IDs from stable data keys or indices.
- Use `"none"` to clear paint, stroke, shadow, or borders.
- Fix structured diagnostics; invalid options are never silently dropped.
- If your environment provides image generation or image search tools, you may use them for backgrounds, atmosphere, illustrations, and textures; keep real subjects as real photographs. Save generated or sourced files under the deck's `assets/`.

## Step 6 — Build, render, inspect, and deliver

Finish the whole deck (theme, helpers, all pages) before building and rendering. Use `--pages` only to re-check pages after a fix.

```text
faslide build <deck-folder>/deck.ts -o <deck-folder>/<deck-name>.pptx
faslide render <deck-folder>/deck.ts
```

`build` errors block output and leave an existing file untouched. Warnings such as `LAYOUT_OVERFLOW` do not block generation; review them before delivery.

`render` compiles the same Scene through the web renderer in headless Chrome/Edge/Chromium and writes one PNG per page: `<deck-folder>/render/<pptx-name>-01.png`, `-02.png`, …. It prints the file paths. Use `--pages 1,3` to re-render only changed pages, `--name <stem>` to override the filename prefix, `--scale <n>` for higher-resolution output, and `-o <dir>` for another output directory. No PowerPoint or LibreOffice is needed. Pages with preview-approximated features (charts, ChartEx, equations, glow, patterns, off-center radial gradients) report one aggregated `PREVIEW_APPROXIMATION` line; see `references/api.md` Preview fidelity. `build` never reports it.

After rendering, **inspect the PNGs page by page, in order** (read each image file) against the pre-delivery checklist in `design.md` §8: subject and reading path, variety, identity, imagery, native quality, truth, legibility. Fix the page code and re-render only the changed pages until clean. Do not deliver a deck whose pages you have not looked at.

Deliver absolute paths to the deck folder, the PPTX, and the rendered page PNGs. State which pages were inspected and any documented approximations (`references/api.md` Preview fidelity, connector routing). Revise the same named deck folder for follow-up changes.

## Hard rules

- No invented facts, figures, dates, citations, logos, results, or sources.
- Design the material, not a template dump: every page has a visual subject and a reading path; no default split layouts or card grids.
- CLI resource names are canonical.
- One entry, one self-contained deck, one PPTX.
- Authoring functions must return plain data and must not perform network or write operations.
- Automated compilation does not prove desktop PowerPoint rendering or playback; the web renderer is the visual verification path.
- Do not read `packages/**` implementation sources during normal authoring.
