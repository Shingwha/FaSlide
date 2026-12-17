---
name: faslide
description: Create or revise native editable PowerPoint (.pptx) decks from TypeScript projects with FaSlide. Use when the user requests a presentation, slide deck, slides, or changes to an existing FaSlide deck, including design, build, rendered inspection, and delivery.
---

# FaSlide

FaSlide turns a self-contained TypeScript project into a native, editable PowerPoint presentation. The authored files are the source of truth; the deliverable is the deck folder plus its generated `.pptx`.

## Step 1 — Check the CLI

Run `faslide --help`. When usage prints, the CLI is available. Otherwise tell the user that installation downloads a script and writes the FaSlide runtime, then use the official installer:

- Windows PowerShell: `irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex`
- Linux or macOS: `curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh`

Run `faslide --help` again after installation. `faslide skill install` installs this guide into the agent skills directory; use the command names shown by the installed CLI.

## Step 2 — One round of consultation

For a new deck or a substantial redesign, ask one round of questions. Give every topic a concrete default or recommended choice, and say that unanswered topics follow those defaults. Use the language of the presentation subject, not SDK jargon.

1. **Audience and outcome.** Who will see the deck, in what setting, and what should they understand, believe, or decide afterward? Default: an attentive working audience and one clear decision or takeaway per page.
2. **Visual direction.** Offer two or three complete directions: intended impression, light or dark tone, palette direction, density, and a font pairing by role. Recommend one. Run `faslide fonts list` first so every proposed family uses its canonical name; a useful default is one heading family and one body family. Default recommendation: a light, editorial, restrained layout with generous whitespace and a two-family pairing.
3. **Scope and page count.** A user-specified count wins; an existing outline matches itself. Otherwise recommend a concrete range such as 8–12 pages and say whether missing material should be expanded only when evidence supports it, kept as an explicit placeholder, or requested from the user.
4. **Evidence and sources.** Ask what facts, numbers, dates, quotations, or results are supplied and whether external research is authorized. Ask whether source lines and a references page are required. Never treat data or citations as visual style.
5. **Brand and supplied material.** Ask for any mandatory logo, palette, fonts, images, template, or source documents. FaSlide has no stock image library. Missing real evidence or approved brand assets stay explicit placeholders or are requested; never invent them.
6. **Optional content.** Speaker notes default to none. Motion, charts, tables, formulas, or other features are included when the topic needs them; ask only about options that could materially change scope.

For a small revision, cover only choices the revision changes. When nothing material is missing, state the intended change and its defaults. Never ask the user to choose SDK constructors, token names, or internal API shapes.

## Step 3 — State the design contract

After the user replies, restate a short contract before writing code:

- audience, purpose, page count, and content coverage;
- visual direction, palette direction, density, and fonts by role;
- how supplied evidence, assumptions, missing material, and citations are handled;
- whether notes, images, charts, formulas, tables, or motion are in scope;
- which deck is created or changed and its exact location;
- defaults applied to topics left open.

The user's reply to this interview authorizes the work under that contract. Do not ask for a second mechanical confirmation. Pause only for a material new choice, missing information that cannot be represented honestly as a placeholder, or an additional cost such as a network fetch not authorized by the agreed direction.

## Step 4 — Choose the deck folder

`.faslide` can hold several independent decks. It is a workspace, not the root of a single deck. The default layout is:

```text
<project-directory>/.faslide/
  <deck-name>/
    deck.ts
    theme.ts              optional
    pages/                optional
    components/           optional project-local functions
    assets/               optional images and local fonts for this deck only
    <deck-name>.pptx      generated deliverable
```

- If the current project directory is the parent, use `<project-directory>/.faslide`.
- If the user specifies an output directory, treat that directory as the parent and create `.faslide/<deck-name>` beneath it.
- If the user explicitly designates an existing directory as the FaSlide project directory itself, use it directly without adding another `.faslide` layer.
- If already inside an existing FaSlide project directory, continue there instead of nesting `.faslide/.faslide`.
- Always create a named folder, even for one deck. Derive the name from the purpose or title and confirm it in the design contract. Never silently overwrite an existing name or rename a deck without being asked.
- A deck folder is self-contained. Image and font paths such as `assets/fonts/Brand.ttf` are relative to that deck's entry directory. Do not reference another deck's folder or create a shared assets layer.

When a workspace has several decks, operate only on the deck named or clearly indicated by the context. Do not default to the newest or first folder. Separate versions, such as an executive brief and an engineering appendix, are separate deck folders; chapters of one presentation stay in one deck.

## Step 5 — Discover resources through the CLI

These are the resource commands:

```text
faslide fonts list
faslide fonts fetch <family...>

faslide icons list
faslide icons fetch <name...>

faslide shapes list
```

`list` is read-only and prints one canonical name per line. Use those names exactly in authored code.

- **Fonts:** library roles use a canonical family string printed by `faslide fonts list`. Project-local fonts use the single-field object `{ file: "assets/fonts/Name.ttf" }`; the family is read from the font bytes. In node properties and local text styles, use a theme handle such as `theme.fonts.body`. Once the font direction is agreed, run `faslide fonts fetch` for the exact selected library families that are not available yet. The command is idempotent. Report a failed fetch and choose an agreed alternative or ask the user; do not claim the family is ready. `build` is offline and never downloads fonts.
- **Icons:** `faslide icons list` prints the outline names accepted by `libraryIcon`. They ship with the CLI and need no fetch. If a chosen icon is offered for explicit acquisition, use `faslide icons fetch <name...>` for the exact names.
- **Shapes:** `faslide shapes list` prints the 177 official non-connector preset names accepted by `presetShape`. They ship with the CLI, need no fetch, and export directly as native `a:prstGeom`. Use `adjustments` with official keys such as `adj1`/`adj2` to control native adjustment handles; TypeScript suggests valid keys per shape. Connector presets are excluded; use `line()` for straight connectors.

Read [references/api.md](references/api.md) for exact signatures and validation, [references/design.md](references/design.md) for visual judgment, and [references/components.md](references/components.md) for project-local function components.

## Step 6 — Author the deck

Keep one source of truth in the deck folder. Define the theme once, reuse semantic handles, and import pages or project-local functions normally.

- **Theme:** `defineTheme({...})` returns opaque handles. `theme.colors.primary`, `theme.fonts.heading`, `theme.spacing.md`, `theme.radii.card`, `theme.shadows.soft`, `theme.textStyles.title`, `theme.surfaceStyles.card`, `theme.tableStyles.report`, and `theme.chartStyles.brand` are explicit references. Defining a value never applies it automatically.
- **Plain values:** fills, strokes, shadows, geometry, radii, padding, lists, and tables are ordinary objects or primitives. For example, a color is `#RRGGBB` or a same-theme handle, a gradient is `{ kind: "linearGradient", angle, stops }`, and a detailed outline is `stroke: { color: theme.colors.border, width: 1, dash: "dash" }`. `null` clears fill/stroke/shadow where supported; `undefined` inherits. Bare token names such as `"primary"` belong only inside `defineTheme`; use handles outside it.
- **Text styles and layers:** a plain local text style is a patch containing only the properties written. A theme text-style handle is a complete role. Node, paragraph, and inline span layers override property by property, with spans limited to `font`, `color`, `italic`, and `underline`. Theme style handles replace the role beneath them; plain patches adjust it. Use `paragraph({ parts, style?, ... })` for paragraph-level styling and native lists.
- **Native lists:** set `list: { kind: "bullet" | "number", level?, start? }` on `paragraph`. Parts contain only real content. Use `start` to choose a new numbered run's first value or restart a run; bullets take no `start`. Level is an integer 0–8. FaSlide writes native DrawingML bullets and numbering and keeps one logical paragraph as one native paragraph so PowerPoint wraps it.
- **Surfaces and media:** shapes use `style: SurfaceStyleLike` plus explicit `fill`, `stroke`, `shadow`, and `radius`; embedded shape text uses `textStyle`, `textColor`, `textAlign`, `verticalAlign`, `inset`, and `fit`. Images use `stroke` for an outline. Lines carry `startArrow`/`endArrow`; icons accept `stroke`. Tables use grouped table styles and cell text patches. Charts use plain chart styles or theme chart-style handles.
- **Reusable UI:** write project-local functions that return `AuthorNode` values or nested `AuthorChildren`. Returned arrays inline their nodes in order; `false`, `null`, and `undefined` omit items. Use `group(...)` only when a native PowerPoint group is intended. Pass styles explicitly or close over the imported theme; there is no hidden theme context.
- **Strict validation:** misspelled or unsupported options, raw token strings outside the theme, foreign or handwritten handles, invalid ranges, unsupported opacity or motion targets, and malformed list metadata produce structured diagnostics. Fix the cause; do not rely on fields being dropped or coerced. Build errors block writing.

The type definitions and [API reference](references/api.md) are the signature authority. Keep context small by reading only the sections the deck needs.

## Step 7 — Build, deliver, and revise

Run:

```text
faslide build <deck-folder>/deck.ts -o <deck-folder>/<deck-name>.pptx
```

Errors block output and leave an existing file untouched. Fix the source and rebuild. Resolve real warnings or report the limitation honestly.

A successful export can be delivered immediately. Open the generated PPTX in local PowerPoint only when the user asks for rendered inspection or a concrete risk makes the file itself necessary to judge, such as wrapping, native list appearance, formulas, native charts, embedded fonts, or motion. When inspecting, check the affected pages or effects in the real exported file, fix defects, rebuild, and state what software and effects were actually observed. When actual inspection is not performed, say the file was not visually inspected in PowerPoint. Never claim playback or rendering that did not happen.

Deliver absolute paths to the deck folder and generated PPTX. Summarize the design direction, fonts chosen, material limitations, and whether actual PowerPoint inspection happened. Revise the same named deck folder when the user requests changes.

## Hard rules

- **No invented material.** Never fabricate facts, figures, dates, citations, logos, results, or sources. Keep missing evidence explicit.
- **Design the material, not a template dump.** Author a theme from the agreed direction. Use reusable project functions for repetition.
- **CLI is the resource contract.** Take exact names from `list`; use explicit `fetch` for downloads. Do not inspect implementation sources to work around unavailable resources.
- **One entry, one self-contained deck, one PPTX.** Each `<deck-name>/deck.ts` builds its own `<deck-name>.pptx`. Do not edit another deck as a side effect.
- **Verification honesty.** Automated compilation or export does not prove how a particular desktop PowerPoint renders or plays the file. Report exactly what was checked.

## Reference map

| File | Read when |
|---|---|
| [references/api.md](references/api.md) | Writing or revising themes, styles, text, lists, tables, charts, shapes, formulas, motion, or diagnostics |
| [references/design.md](references/design.md) | Choosing visual direction, proposing fonts, judging layout and data graphics, or planning rendered inspection |
| [references/components.md](references/components.md) | Extracting repeated cards, headers, footers, or other UI into ordinary functions and nested children |

CLI summary: `faslide build`, `faslide fonts list|fetch`, `faslide icons list|fetch`, `faslide shapes list`, `faslide skill install`, `faslide --help`.
