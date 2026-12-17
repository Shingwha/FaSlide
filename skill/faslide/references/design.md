# FaSlide Visual Design Guide

This is design judgment, not a preset catalog. Technical behavior lives in [api.md](api.md). FaSlide provides neutral defaults and a theme authored from the brief; the design is expressed through explicit choices in the deck's TypeScript.

## 1. Choose a direction before choosing components

For a new deck or substantial redesign, make one round of concrete recommendations. Propose two or three complete directions rather than adjectives alone: intended impression, light or dark tone, palette direction, density, typographic character, and a font pairing by role. A useful default is at most two families: one for expressive headings and one for readable body text.

Run `faslide fonts list` before proposing families. Use the canonical names printed there in conversation notes, the design contract, and the code. A supplied project font is described by its brand role and file. Once the direction is accepted, fetch the selected missing library families explicitly with `faslide fonts fetch`; the build itself is offline.

Style and scope can have defaults; facts cannot. Ask for missing real data, logos, citations, and approved material instead of filling gaps with invented content. Speaker notes default to none. Charts, tables, formulas, images, and motion enter when they serve the message.

## 2. Design a theme for this material

1. **Read the brief.** Identify audience, setting, intended decision, and brand constraints. Name the intended impression in one or two sentences.
2. **Choose color by meaning.** Build a dominant ground, text hierarchy, one primary color, and a restrained accent. Add semantic status colors only where the content uses them. Start with `#RRGGBB` or semantic token handles; check contrast against the real backdrop.
3. **Choose fonts by role.** Typical roles are `heading`, `body`, optional `emphasis`, and `mono`; custom role names are fine. Assign a canonical library family or local `{ file }` in `defineTheme`. Refer to the role with `theme.fonts.<role>` in nodes and local styles. MiSans is the neutral default, not a required aesthetic.
4. **Define reusable decisions in `theme.ts`:**
   - colors, fonts, and named text styles with explicit size, line height, tracking, color, and emphasis;
   - surface styles for recurring containers, including fill, stroke, shadow, radius, and embedded-text padding;
   - spacing, radii, stroke widths, and shadows as semantic tokens;
   - grouped table styles for recurring data structures;
   - chart styles for categorical palettes and chart typography.
5. **Use explicit handles at the point of use.** `theme.colors.primary`, `theme.textStyles.heading`, `theme.surfaceStyles.card`, `theme.spacing.lg`, and similar handles connect content to decisions. Hex values and pixel numbers are appropriate for a one-off annotation or tint. Avoid turning every exception into a token.
6. **Theme definitions are opt-in.** Passing `theme` to `defineDeck` makes handles available; it does not restyle unstyled nodes. Reference the intended style explicitly. Unstyled content sits on the readable neutral baseline so isolated pages can use only the tokens they need.

## 3. Color

- Foundation tokens: `background` for page ground, `surface` for cards or panels, `text`, `muted`, `primary`, `onPrimary`, `border`, and optional `accent`, `onAccent`, `positive`, `warning`, `danger`, `info`. Custom keys are valid when they carry recurring meaning.
- Always judge foreground against its actual backdrop. Light text on a dark or photographic panel is set explicitly. `onPrimary` belongs on primary fills; `onAccent` belongs on accent fills. Dark grounds do not invert text automatically.
- Color is never the only status carrier. Pair it with text, an icon, or shape. Reserve red and green for meanings that deserve them.
- Accent is a focal resource. One accent against a quiet neutral ground usually creates clearer hierarchy than many equally loud colors. Gradients and shadows are strongest when used sparingly for depth or emphasis.
- Outside `defineTheme`, colors are six-digit hex strings or same-theme handles. Bare token names belong to theme configuration.

## 4. Typography

- Named text styles make hierarchy repeatable: cover assertion or display, page assertion or h1, section heading, lead, body, supporting detail, caption/source, metric, table header, and table body. Add names for recurring content types such as pull quotes or code captions.
- Use inline `span(text, { font?, color?, italic?, underline? })` for semantic emphasis within a paragraph. Use paragraph-level `style`, `align`, spacing, and color for larger shifts. A plain local text style is a patch: changing italic never resets inherited font, size, or color.
- Body copy stays comfortably readable at presentation distance. Captions remain legible; units, caveats, and sources are never hidden in tiny low-contrast type.
- Give text boxes room for the chosen font, size, line height, and wrapping. When content overflows, shorten or restructure it, widen the box, or give it more height. Text does not auto-shrink. `fit:"growShape"` increases only the node's own height.
- Use native lists for sequences. Numbered steps use `kind:"number"` and bullets use `kind:"bullet"`; parts carry the content itself. Choose explicit `start` only when the visible numbering needs it. Check wrapped items and restarted runs in rendered output when the list is central to the page.
- Typographic centering aligns line boxes. Large glyphs can have an optical offset between their ink and the line-box center; adjust placement intentionally when it matters visually.

## 5. Layout, whitespace, and groups

- Each page makes one clear point quickly: usually an assertion title, evidence, and an implication or next step. Keep a page map recording each judgment.
- Build on a consistent grid. For a 1280×720 canvas, side margins around 72–88 px are a useful starting point. Align headings, text columns, charts, and footers.
- Prefer proximity and spacing to boxed containers. Cards suit independent or comparable items; a card around every paragraph flattens hierarchy. Avoid repetitive rounded boxes that carry no grouping meaning.
- `stack`, `row`, and `grid` are compile-time layout helpers. Give them sensible boxes and room for wrapping and overflow. Use a shape's embedded text when a label belongs to that shape.
- `group(...)` is a selectable native unit whose children share canvas coordinates. Use it for objects that move or animate together, not as a substitute for layout.
- Whitespace should frame content deliberately. Align top edges, baselines, and optical centers with intent; check that empty areas read as breathing room rather than an accident.

## 6. Data and evidence

- Choose a native editable chart for the relationship: few categories compare → column or bar; change over time → line; part-to-whole with few slices → pie or doughnut; correlation → scatter; third magnitude → bubble; profile → radar; OHLC → candlestick; a same-unit mixture of marks → combo on one shared scale.
- The combo model uses primary axes. When units differ, split into aligned panels, normalize with clearly labeled indices, or use annotations rather than implying a dual scale.
- Start magnitude axes at zero unless truncation is analytically justified and visibly labeled. Percent formats use decimal inputs (`0.25` displays 25%). Label units, periods, and sources; mark forecasts or estimates. Never fabricate data or provenance.
- `waterfall` is a native stacked-column approximation with derived signed labels and no native connectors or total bars. Make the subtotal construction clear when the approximation would matter.
- `treemap` and `sunburst` use native ChartEx and target modern desktop PowerPoint. PowerPoint controls final layout and label placement. Keep hierarchy labels sparse and verify the target rendering when hierarchy charts matter.
- Define chart styles explicitly when the deck reuses a palette or typography, and pass the handle. Unstyled charts use a neutral baseline. Keep color meanings stable across pages.
- Use native tables for structured comparison. Right-align numeric values, left-align text, and state units once in headers. Table styles reveal structure through header/body roles, stripes, borders, and padding; cell text patches should highlight only meaningful exceptions. Let rows grow with wrapped content and give columns enough width.
- Custom dark header fills need explicitly chosen light header text. Contrast is a design decision, not something to leave to accidental defaults.

## 7. Images, icons, shapes, formulas

- **Images:** use relevant, licensed, sufficiently sharp evidence. `cover` fills the frame and crops overflow; `contain` keeps the full asset visible. Use `contain` for screenshots, logos, and whole charts. Write meaningful `alt` text. Place text over images on a scrim with verified contrast. GIF renders statically.
- **Icons:** run `faslide icons list` for the actual outline names accepted by `libraryIcon`. Use them as semantic support, not as every bullet. Keep stroke weight and size coherent. Status never depends on an icon alone, and decoration should not imply unearned certification. When the library lacks a suitable symbol, choose another honest visual or explain the limitation.
- **Shapes:** `rect`, `roundRect`, and `ellipse` provide disciplined structure. `faslide shapes list` shows 177 official non-connector presets accepted by `presetShape`; they export as native PowerPoint preset geometry and use the preset's native text rectangle. Use `adjustments` with official keys such as `adj1` or `adj2` to move PowerPoint's native control points. Lines remain straight editable connectors. Keep labels inside silhouettes short, or use an independent text box when intentionally placing text outside the native text area.
- **Formulas:** use block `formula()` for display equations and `inlineMath()` inside sentences. Define symbols and assumptions nearby. Matrices, large operators, and complex equation layout deserve actual PowerPoint inspection when they matter to delivery.
- **Reusable UI:** when a card, header, footer, or data display repeats with the same anatomy, extract an ordinary project function returning authored nodes. Pass explicit props and styles. See [components.md](components.md).

## 8. Motion

- Motion explains change or guides attention. Short fades, wipes, or fly-ins suit reveals; pulse, grow, and spin belong to genuinely dynamic ideas. Sequence by narrative order through declaration order and start mode.
- Attach `motion` inline to the intended eligible node or whole native group. Formula-bearing objects, layout containers, and children inside native groups reject individual motion; choose an ordinary element or animate the whole group instead. Unsupported targets are reported, never silently ignored.
- Transitions (`fade`, `push`, `wipe`, `cover`, `dissolve`, `zoom`) support pacing. Consistent transitions or none often read best. Motion is optional; verify playback in desktop PowerPoint when it matters to the request and report only what was observed.

## 9. Delivery review

Use this checklist while designing and after a successful build. Rendered-appearance items become observed facts only after inspecting the exported file in desktop PowerPoint.

- [ ] Each page makes one clear truthful point; every number, chart, table, and source is real and labeled.
- [ ] Theme handles are explicit where intended; repeated styles cohere and local exceptions are deliberate.
- [ ] Contrast is checked against actual backgrounds, tints, and images; status has a non-color cue.
- [ ] Hierarchy is clear at thumbnail size; body and captions are readable with no unintended clipping or overlap.
- [ ] Margins, alignment, and whitespace are consistent; there is no unnecessary card wall, glow, gradient clutter, or icon noise.
- [ ] Charts fit the data and task, use honest axes, and label units, periods, and estimates. Waterfall approximation and ChartEx target limits are clear when relevant.
- [ ] Images are meaningful and legible with alt text; icons come from the catalog; fonts and assets live in the deck folder.
- [ ] Lists and numbered runs read correctly, including wrapped items and restarts.
- [ ] Formulas and motion are intentional; inspect them in PowerPoint when complex layout or playback matters.
- [ ] `faslide build` exits 0 and the authoritative PPTX exists. State exactly whether and how desktop PowerPoint inspection was performed.
