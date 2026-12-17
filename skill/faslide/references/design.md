# FaSlide Visual Design Guide

This is design judgment, not a preset catalog. Technical behavior lives in [api.md](api.md). The SDK provides neutral defaults and a theme authored from your brief.

### Consult before choosing

For a new deck or substantial redesign, ask one round of questions with a concrete recommendation for every topic. Propose two or three complete visual directions rather than adjectives alone: name the intended impression, light or dark tone, palette direction, density, typographic character, and a font pairing. At most two font families is a useful default. Let the user choose a direction or defer to your recommendation; do not ask them to pick low-level spacing values or SDK identifiers.

Before proposing a pairing, run `faslide fonts list`. The canonical family names printed there are the real built-in choices. You may discuss a font by a familiar human name, but write the listed canonical family in the design contract and code. For a project-local font, describe the supplied file and brand role. When a direction is accepted, run `faslide fonts fetch` for the selected library families before building.

Treat evidence, brand requirements, and supplied assets differently from taste. Offer defaults for style and scope, but ask for missing real data, logos, and evidence rather than filling them in. Speaker notes default to none. Motion and other optional features need a content reason, not a default decoration budget.

## 1. Design the theme for this material

1. Read the brief: audience, decision, setting, brand constraints. Name the intended impression in one or two sentences.
2. Choose a palette from content/brand: usually a quiet dominant ground, one primary brand/action color, a restrained accent and semantic status colors. Use `#RRGGBB`; contrast matters more than novelty.
3. Choose fonts by role: `heading`, `body`, optional `emphasis`, `mono`, or any valid custom role token. MiSans is the default, not a required style. Assign either an exact library family string from `faslide fonts list` or `{ file: "assets/fonts/Name.ttf" }` for a project-local TTF/OTF. Family metadata for a local font comes directly from the supplied file. Use script coverage, weights, licensing, and glyph availability when judging a candidate. In nodes and local style helpers, refer to `theme.fonts.<role>`.
4. Define only reusable decisions in `theme.ts`:
   - colors: semantic foundation plus custom tokens only when reused;
   - fonts and text styles: named typographic roles (`display`, `heading`, `body`, `caption`, etc.) with font/size/lineHeight/tracking/color;
   - surface styles: fill/stroke/radius/shadow/padding for common containers;
   - spacing/radii/strokeWidths/shadows: tokens used across layout and shapes;
   - chart styles: explicit palettes and text/grid colors;
   - table styles: header/body surfaces and text/cell rules.
5. Most colors, type sizes, spacing and corners should come from explicit theme handles. A raw hex/px is fine for a one-off annotation, illustration tint or isolated dark overlay; do not turn every exception into a token.
6. **Theme definitions are opt-in.** Passing `theme` to `defineDeck` makes handles usable; it does not silently restyle unstyled elements or components. For each text/shape/table/chart explicitly reference the style you want. Unstyled content uses neutral SDK baseline. This is intentional: a special page can use only the tokens it needs.

## 2. Color

- Semantic foundation colors: `background` (page ground), `surface` (cards/panels), `text`, `muted` (secondary copy/captions), `primary`, `onPrimary`, `border`, optional `accent/onAccent`, `positive/warning/danger/info`.
- Always judge contrast against the actual backdrop: text and type on background/surface, `onPrimary` on primary solid fills, and light text on dark/photo panels. Dark backgrounds do not automatically invert existing text; set explicit light colors on dark surfaces.
- Color is never the only carrier: pair status with labels/icons/shape. Avoid using red/green semantics decoratively.
- Accent is a focal resource. Usually one accent + dominant neutral carries a page; rainbow charts, gradients behind every card and glow effects reduce hierarchy.
- Use theme color handles for repeated semantics. Use direct six-digit hex for genuine local exceptions. Do not write bare token strings in node props.

## 3. Typography

- Use named text styles for hierarchy and reuse: cover assertion/display, page assertion/h1, section headings, lead, body, small support, captions/sources, metrics, table header/body. Add custom styles when the content has a recurring need (e.g. pull quote, callout, code snippet).
- Inline emphasis is semantic and typed: `span(text, { font?, color?, italic?, underline? })`. Choose colors/styles deliberately; do not apply emphasis to whole paragraphs. For paragraph-level lead-in styles or spacing, configure `paragraph`.
- Body copy must remain comfortably readable. Captions can be smaller but should still be legible on the target display; never hide material limitations or units in tiny/low-contrast text.
- Text boxes measure with real fonts. When content does not fit, shorten or restructure, enlarge the box or use layout with room. FaSlide does not auto-shrink text. `fit:"growShape"` only grows height and does not move neighbors.
- Wrapping can differ in PowerPoint even with embedded fonts. Font adoption can vary by PowerPoint version/device; choose `fontEmbedding: "none" | "subset" | "full"` in `defineDeck` (default `"subset"` embeds used-glyph MTX subsets of only the faces actually used by the Scene; `"none"` must be explicit to disable embedding, and `"full"` embeds complete used faces). Leave horizontal slack for substitution. When real rendering matters or the user asks for rendered inspection, open the exported file in local PowerPoint software and look at the affected text; otherwise report that rendered glyphs were not inspected.

## 4. Layout, whitespace, groups

- One page should make one clear point quickly: usually an assertion title, evidence, and an implication/next step. Page map should record that judgment.
- Build from a consistent grid (for 1280×720, side margins often around 72–88px and a 12-column rhythm works; these are starting points, not prescriptions). Align titles, body, charts and footers.
- Prefer proximity and spacing to boxed containers. Cards are appropriate for independent/comparable items, not for wrapping every paragraph. Avoid rows of identical rounded boxes that flatten hierarchy.
- Stack/Row/Grid compute layout at compile time. Use them for structured groups of content; supply sensible boxes and keep room for wrapping/overflow. Do not overlay paragraphs manually when one shape's embedded text communicates the object better.
- Native `group` is a logical/selectable unit. Children share the same canvas coordinates; compiler derives bounds and nested layouts. Use groups for semantic objects you may animate/move together, not as a substitute for layout.
- Check whitespace: large empty areas should frame content, not look accidental. Align top edges, baselines and optical centers intentionally.

## 5. Data and evidence

- Use native editable data charts for quantitative relationships:
  - few categories compare → column/bar; change over time → line; part-to-whole with few slices → pie/doughnut; correlation → scatter; third magnitude → bubble; profile → radar; OHLC → candlestick; same-unit mix → combo with primary axis.
- Secondary-axis requests currently render on the primary axis; do not put unlike units on one axis pretending it is dual. Split charts, normalize with clear labels, or annotate.
- Start magnitude axes at zero. Truncate only when analytically justified and visibly labeled. `%` format uses decimal input (0.25→25%). Label units/period/source and mark forecasts/estimates. Never fabricate data or provenance.
- `waterfall` exports as a stacked-bar approximation with no native connectors or totals; explain or label subtotal construction. Native ChartEx treemap/sunburst require modern Microsoft PowerPoint and are best for hierarchical data; PowerPoint controls layout and global label styling, so keep labels sparse and verify target rendering. Use a table or ordinary shapes with clear values for heatmap and sankey views.
- Define explicit `chartStyles` in the theme for your data palette/typography and pass `style: theme.chartStyles.x` where intended. Otherwise charts use neutral baseline. Keep color meanings stable across pages; don't cycle random hues without semantic reason.
- Tables: native grids for structured comparison. Right-align numbers, left-align text, state units once in headers. Use table styles or explicit cell overrides only to reveal structure (grouping/highlight), not confetti. Allow rows to grow and verify column widths/content fit.

## 6. Images, icons, shapes, formulas

- Images: relevant, licensed, sufficiently sharp evidence over generic decoration. `cover` crops to fill, `contain` fits entire asset (use for screenshots/logos/charts). Write meaningful `alt`. Text over images needs a solid/gradient scrim with verified contrast. GIF is static.
- Icons: run `faslide icons list` to see the real names accepted by `libraryIcon`. These are Lucide outline icons for semantic support, not every bullet. Keep stroke width/size coherent and color them with explicit color handles/values. Do not use icons as the sole carrier of status, or decorative symbols to imply unearned certification. If the needed symbol or a filled, colored, or brand-logo style is unavailable, say so and discuss an alternative instead of making up a name.
- Shapes: rect/roundRect/ellipse for disciplined structure; run `faslide shapes list` to see the native preset names accepted by `presetShape`, and use one when its geometry adds meaning to a diagram or callout. Straight `line` connectors only—keep arrows aligned with actual flow, avoid crossings. Preset text remains rectangular inside silhouette: use short labels, not paragraphs inside diamonds/stars.
- Formulas: block `formula()` for display math; `inlineMath()` for short expressions in sentences. Define symbols/assumptions nearby. Complex matrices/large operators need real PowerPoint verification.
- Optional components (`@faslide/components`): use when their structure fits; pass explicit appearance/text styles for themed look. If the design needs different anatomy or colors, compose SDK primitives rather than fighting hidden defaults.

## 7. Motion

- Motion should explain change or guide attention, not decorate. Short fades/wipes/fly-ins for reveals; pulse/grow/spin reserved for genuinely dynamic concepts. Sequence by narrative order using node declaration order and start semantics.
- Attach motion inline to the intended node/group. Formula-bearing objects and children inside native groups are ignored targets; animate an ordinary object/whole group instead.
- Transitions (fade/push/wipe/cover/dissolve/zoom) should support pacing; consistent or none often best. No looping, sound, trigger or morph. Motion is optional and should be verified in local PowerPoint when playback is material to the request; never claim playback was observed otherwise.

## 8. Delivery review

Use this checklist while designing and after a successful build. Items about rendered appearance are design checks until the exported file has actually been inspected in desktop PowerPoint.

- [ ] Page makes one clear, truthful point; every chart/table/source is real and labeled.
- [ ] Theme definitions used explicitly where intended; repeated colors/styles coherent; one-off exceptions intentional.
- [ ] Contrast checked against actual backgrounds/images/tints; status not color-only.
- [ ] Hierarchy clear at thumbnail size; body/captions readable; no overflow, clipping, unintended overlap or awkward wrapping.
- [ ] Margins/alignment/whitespace consistent; no unnecessary card wall, decorative glow/gradient, icon noise or star wallpaper.
- [ ] Charts fit data/task; axes honest; units/periods labeled; waterfall approximation limits acknowledged where relevant.
- [ ] Images meaningful and legible; alt text present; icons restrained from the real CLI catalog; fonts and assets present in the deck folder.
- [ ] Formulas and motion are intentional; inspect them in desktop PowerPoint when complex formulas or playback matter to the user's request.
- [ ] `faslide build` exits 0 and the authoritative PPTX exists. Open the exported PPTX in local PowerPoint software when the user asks for rendered inspection or a concrete rendering risk justifies it; otherwise finish after export. State clearly what was inspected and what was not.
