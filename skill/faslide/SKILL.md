---
name: faslide
description: Create or revise native editable PowerPoint (.pptx) decks from TypeScript projects with FaSlide. Use when the user requests a presentation, slide deck, slides, or changes to an existing FaSlide deck, including design, build, rendered inspection, and delivery.
version: 0.1.4
---

# FaSlide

FaSlide turns a self-contained TypeScript project into a native, editable PowerPoint presentation. Authored files are the source of truth; the deliverable is the deck folder plus its generated `.pptx`.

## Documentation route

Start with the lightest document that answers the task:

| Task | Read |
|---|---|
| First Deck or minimal skeleton | [recipes.md](references/recipes.md#1-minimal-deck) |
| Text inside shapes, mixed spans, lists | [recipes.md](references/recipes.md#2-text--shape) |
| Tables, merged cells, cell patches | [recipes.md](references/recipes.md#4-tables) |
| Charts, chart styles, and reusable chart cards | [recipes.md](references/recipes.md#5-charts) |
| Layout, reusable functions, generative patterns | [recipes.md](references/recipes.md#6-layout--functions) |
| Animation | [recipes.md](references/recipes.md#7-animation) |
| Exact type, default, or semantic | [api.md](references/api.md) |
| Build error | [api.md](references/api.md#14-diagnostics) |
| Choose between native graphics and picture assets | [design.md](references/design.md#7-visual-representation) |
| Visual direction or delivery review | [design.md](references/design.md) |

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

For a new deck or substantial redesign, ask one round of concrete questions with recommended defaults:

1. Audience, setting, and intended decision or takeaway.
2. Visual direction, density, palette, and font pairing.
3. Scope and page count.
4. Evidence, sources, citations, and permission for external research.
5. Brand assets, templates, images, and supplied material.
6. Optional notes, charts, tables, equations, or animation.

Use the language of the presentation subject, not SDK jargon. Missing facts remain explicit placeholders or are requested; never invent them.

## Step 3 — State the design contract

Restate a short contract before writing code:

- audience, purpose, page count, and content coverage;
- visual direction, palette, density, and fonts by role;
- evidence, assumptions, missing material, and citations;
- optional notes, charts, tables, equations, or animation;
- exact deck folder and output path;
- defaults applied to unanswered topics.

The user's reply authorizes the work under that contract. Do not ask for a second mechanical confirmation.

## Step 4 — Choose the deck folder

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

## Step 5 — Discover resources

```text
faslide fonts list
faslide fonts fetch <family...>
faslide icons list
faslide shapes list
```

Use exact canonical names. Library fonts are fetched explicitly; `build` is offline. Icons and preset shapes ship with the CLI.

## Step 6 — Author the deck

Use a recipe as the starting point, then adapt content and visual values.

Core rules:

- Use `Theme(...)`, `Presentation(...)`, `Section(...)`, and `Slide(...)`.
- Theme references are explicit: `theme.colors.primary`, `theme.fonts.body`, `theme.textStyles.title`.
- Styles are patches. Use `base` to inherit a named style:
  ```ts
  style: { base: theme.textStyles.title, fontSize: 60 }
  ```
- Use `style` for shape/table/chart styling and `textFrame.style` for text.
- Use `padding` for content insets.
- Use `Container` for all flow layout. It supports a deterministic Flex/Grid subset.
- Use `frame` on Slides and inside Groups. Use `size` only for direct `Container` children; the Container computes their positions.
- `Group` children always use non-negative group-local `frame` coordinates.
- Build nodes with SDK builders. Reusable UI helpers should compose built nodes such as `Chart` or `Shape`, not re-declare authoring input unions.
- Use native objects for structured, editable, or parametric graphics; use picture assets for supplied or composed artwork.
- Use chart-type-safe data label positions. Invalid combinations produce capability diagnostics and fall back to the chart default.
- Use ordinary synchronous TypeScript functions as the authoring layer: `lib/` for pure data transforms, `ui/` for reusable visuals, and `pages/` for slide factories. Returned arrays inline nodes; `false`, `null`, and `undefined` omit items.
- Use functions for complex, repetitive, or parametric shapes. Generate native editable nodes with loops and math; prefer `path()` for curves and keep node counts intentional.
- Keep functions deterministic. Use a seeded PRNG for variation; do not use network requests, `Date.now()`, `Math.random()`, hidden global state, or async authoring functions. Generate IDs from stable data keys or indices.
- Pass theme and data explicitly. Do not add function registries, hidden context, or a special function runtime.
- Use `"none"` to clear paint, stroke, shadow, or borders.
- Fix structured diagnostics; invalid options are never silently dropped.

## Step 7 — Build, deliver, and revise

```text
faslide build <deck-folder>/deck.ts -o <deck-folder>/<deck-name>.pptx
```

Errors block output and leave an existing file untouched. Warnings such as `LAYOUT_OVERFLOW` do not block generation; review them before delivery. The CLI also prints font embedding and capability summaries.

Open the generated PPTX in local PowerPoint only when the user asks for rendered inspection or a concrete risk requires it, such as wrapping, native lists, equations, charts, embedded fonts, or animation. Report exactly what software and effects were observed. If no visual inspection was performed, say so.

Deliver absolute paths to the deck folder and PPTX. Revise the same named deck folder for follow-up changes.

## Hard rules

- No invented facts, figures, dates, citations, logos, results, or sources.
- Design the material, not a template dump.
- CLI resource names are canonical.
- One entry, one self-contained deck, one PPTX.
- Authoring functions must return plain data and must not perform network or write operations.
- Automated compilation does not prove desktop PowerPoint rendering or playback.
- Do not read `packages/**` implementation sources during normal authoring.
