---
name: faslide
description: Create, revise, and export native editable PowerPoint presentations with the FaSlide TypeScript SDK and CLI. Use for slides, decks, charts, diagrams, tables, formulas, or data-driven presentations.
---

# FaSlide

FaSlide turns a TypeScript project into a native editable `.pptx`. This file is the operating procedure. Read the format, API, and design references only when the current step needs them.

## Step 1 — Check the CLI

Run `faslide --help`. If usage prints, the CLI is available. Otherwise tell the user that installation downloads a script and writes the FaSlide runtime, then use the official installer for the platform.

- Windows: `irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex`
- Linux or macOS: `curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh`

After installation, run `faslide --help` again. The optional `faslide skill install` command installs this guide into the agent's skills directory. Use the command names shown by the current `--help` output.

## Step 2 — One round of consultation

For a new deck or a substantial redesign, ask one round of questions. Give every topic a concrete default or recommended choice, and tell the user that unanswered topics will follow those defaults. Use plain language, not SDK terminology.

Cover what matters for this job:

1. **Audience and outcome.** Who will view the deck, in what setting, and what should they understand or decide afterward?
2. **Visual direction.** Offer two or three concrete combinations of style, light or dark tone, palette direction, density, and font pairing. Recommend one. Query the CLI first so every proposed font pairing uses real names. Usually select at most two font families.
3. **Scope and page count.** A user-specified count wins. An existing outline matches itself. Otherwise propose a count and say whether missing material should be expanded, left as a placeholder, or requested from the user.
4. **Evidence and sources.** Ask whether external facts need source lines and whether a references page is required. Never treat real numbers, units, dates, citations, or claimed results as style defaults.
5. **Brand and supplied material.** Ask for mandatory logo, colors, fonts, images, templates, or source documents when relevant. FaSlide has no stock image library. Request missing evidence or approved material instead of inventing it.
6. **Optional content.** Ask whether speaker notes are wanted; default to none. Ask about motion, formulas, or other only-when-relevant features only if the topic might use them, and state the default.

For a small revision, ask only about choices the revision actually changes. If nothing material is missing, state the intended change and defaults instead of inventing questions. Never ask the user which TypeScript constructor, layout primitive, or internal token to use.

## Step 3 — State the design contract

After the user replies, restate a short design contract before writing code:

- audience, purpose, page count, and content coverage;
- visual direction, palette direction, density, and font pairing by role;
- how missing material, assumptions, and citations will be handled;
- whether notes, images, charts, formulas, or motion are in scope;
- which deck will be created or changed and its exact location;
- defaults applied to any topics the user left open.

The user's reply to the interview authorizes work under that contract. Do not demand a second mechanical confirmation. Pause again only for a material new choice, missing information that cannot be replaced by a placeholder, or extra cost such as a network fetch the user has not approved.

## Step 4 — Choose the deck folder

`.faslide` is a workspace that can hold several independent FaSlide decks. It is not the root of a single deck.

By default create:

```text
<project-directory>/.faslide/
  <deck-name>/
    deck.ts
    theme.ts              optional
    pages/                optional
    components/           optional
    assets/               optional: local images and fonts for this deck only
    <deck-name>.pptx      generated deliverable
```

- If the current project directory is the parent, use `<project-directory>/.faslide`.
- If the user specifies an output directory, treat that directory as the parent and create `.faslide/<deck-name>` beneath it.
- If the user explicitly designates an existing directory as the FaSlide project directory itself, use it directly without adding another `.faslide` layer.
- If already inside an existing FaSlide project directory, continue there instead of nesting `.faslide/.faslide`.
- Create a named folder even for one deck. This avoids moving the first deck when a second is added.
- Derive the deck name from its purpose or title and confirm it in the design contract. Do not silently overwrite an existing name. Do not rename an existing deck without being asked.
- A deck folder is self-contained. Paths such as `assets/fonts/Brand.ttf` are relative to that deck's entry directory. Do not reference another deck's folder, and do not create a shared assets layer.

When a workspace contains several decks, act only on the named one. If the user's request does not identify which deck to edit, resolve it from clear conversation context or ask; never default to the newest or first folder. Two separately delivered versions, such as an executive short deck and a detailed engineering deck, are separate deck folders. Chapters of one presentation stay in one deck.

## Step 5 — Discover resources through the CLI, then author

Use only these resource commands:

```text
faslide fonts list
faslide fonts fetch <family...>

faslide icons list
faslide icons fetch <name...>

faslide shapes list
```

`list` is read-only and prints one canonical resource name per line. Those names are exactly what the SDK accepts. Discovery uses the CLI and the public guidance in these references. If the CLI does not answer something, report the gap rather than searching implementation files.

- **Fonts:** ask and discuss by human-friendly name or style, but write the canonical family name printed by `fonts list`. Assign a library font as that plain string, or a project-local TTF/OTF as the single-field object `{ file: "assets/fonts/Name.ttf" }`. In node properties and local style helpers, pass the theme role handle such as `theme.fonts.body`. See the API reference for the complete form.
- **Font downloads:** `build` never downloads fonts. Once the font direction is agreed, run `faslide fonts fetch` for the exact missing families. The command is idempotent for fonts already cached. Report failure and choose an alternative or ask the user; do not claim the font is ready.
- **Icons:** current icons are bundled and require no fetch. When optional icon resources are added later, request the chosen names with `faslide icons fetch <name...>`; keep using the same `libraryIcon({ name })` API. Only use names returned by the list.
- **Shapes:** all listed native preset shapes ship with the SDK and are ready to use directly.

Read [references/api.md](references/api.md) for exact public signatures and validation rules, and [references/design.md](references/design.md) for visual and interaction judgment. Keep one source of truth: the TypeScript modules and project-local assets in the chosen deck folder.

## Step 6 — Build and deliver

Run `faslide build <deck-folder>/deck.ts -o <deck-folder>/<deck-name>.pptx`. Errors block writing and leave any existing output untouched. Fix errors and rebuild. Warnings are signals; resolve the real ones or report the remaining limitation.

FaSlide exports directly with `faslide build`. A successful export can be delivered immediately; the workflow goes from the agreed design contract to the verified build output.

Open the exported PPTX in local PowerPoint software only when needed, for example when the user asks for actual rendered inspection or when a concrete risk makes the build result alone insufficient to judge wrapping, embedded fonts, formulas, native charts, or motion. If inspecting, check the affected pages or effects in the real exported file, fix defects, rebuild, and report what software and what effects were actually observed. If inspection is unnecessary or unavailable, finish after the build and say it was not visually inspected in PowerPoint. Never claim playback or rendering verification that did not happen.

Deliver absolute paths to the deck folder and generated PPTX. Summarize the agreed direction, chosen fonts, material limitations, and whether actual PowerPoint inspection occurred. Revise the same deck folder when the user requests changes.

## Hard rules

- **No invented facts or material.** Never fabricate data, citations, results, brands, logos, or sources. Keep missing evidence explicit as a placeholder or ask for it.
- **No presentation-template dump.** Follow the agreed design direction with the SDK's explicit semantic theme values. Do not silently import a stock deck or unrelated template.
- **CLI is the resource contract.** Resource names come from `list`; fonts are obtained only through explicit `fetch`. Never read implementation source to work around missing information.
- **Canonical names only.** Assign built-in fonts as exact family-name strings, local fonts as `{ file: "assets/fonts/Name.ttf" }`, and node fonts as theme role handles such as `theme.fonts.body`. The public types and compiler accept exactly these forms.
- **One build unit, one PPTX.** Each `<deck-name>/deck.ts` builds its own `<deck-name>.pptx`. Keep decks independent and never edit another deck as a side effect.
- **Verification honesty.** Report only the checks actually performed. Automated build success does not prove how a particular desktop PowerPoint renders or plays the file.

## Reference map

| File | Read when |
|---|---|
| [references/api.md](references/api.md) | Writing or revising SDK authoring code, theme values, fonts, charts, tables, formulas, motion, or diagnostics |
| [references/design.md](references/design.md) | Choosing visual direction, proposing font pairings, planning layouts, or deciding what to inspect after export |

CLI summary: `faslide build`, `faslide fonts list|fetch`, `faslide icons list|fetch`, `faslide shapes list`, `faslide skill install`, and `faslide --help`. Run `faslide --help` for the current command reference.
