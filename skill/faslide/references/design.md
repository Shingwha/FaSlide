# FaSlide Visual Design Guide

Generic design guidance for decks built with FaSlide. Nothing here is a preset or a mandate: the brief, audience, content, and brand decide the palette, type pairing, density, and composition. For signatures, fields, defaults, and technical limits see [api.md](api.md); for setup and CLI see [SKILL.md](../SKILL.md). Pixel examples assume the default 1280x720 canvas at 96 DPI; scale proportionally for other sizes.

## 1. Design the theme for this deck

FaSlide ships no built-in theme presets. Every deck states its theme once at the top of `deck.ts` with `defineTheme({ colors, fonts })` and passes it to `defineDeck`. That makes the theme an explicit design decision rather than an inherited look.

1. **Read the brief for character.** Is this an internal operating review, an investor update, a research seminar, a cultural program, a product launch, a training workshop? What tone does the audience expect: precise, editorial, warm, technical, celebratory, formal? What brand assets must be respected? Write down the intended impression in one or two sentences before choosing values.
2. **Choose a palette from the content and context.** Establish the dominant temperature and contrast first (light or dark ground, restrained or expressive accents), then select specific `#RRGGBB` values. Draw from brand colors, the subject matter, the venue or medium, or a deliberately chosen mood. Name each color's job in the theme rather than scattering arbitrary colors page by page.
3. **Choose each font role deliberately.** MiSans is the default for all four font roles when omitted, so a deck with no `fonts` works and looks consistent. It is a neutral starting point, not an aesthetic prescription. Name `heading`, `body`, `emphasis`, and `mono` explicitly so the choice is intentional.
4. **Commit to one theme.** `defineTheme` accepts one palette per deck; there is no per-section theme switch. If the content genuinely needs a dark opening or an isolated dark panel, paint that panel and set its text colors explicitly. Recheck visual hierarchy and contrast there.
5. **Validate by eye on real pages.** The constructor rejects malformed values but does not judge taste or contrast. Check the actual preview and target PowerPoint.

## 2. Color principles

Theme color keys and their primary jobs:

| Key | Role in the system | Practice |
|---|---|---|
| `background` | Page ground | The largest area; usually quiet so text and data can lead. It can be light, dark, or saturated if the content and contrast support it. |
| `surface` | Raised panels, cards, callout blocks | Should be distinguishable from `background` without relying on heavy shadows; elevation can be subtle. |
| `text` | Primary copy, headlines, key figures | Highest practical contrast against `background` and `surface`. |
| `muted` | Secondary copy, captions, labels, sources | Still comfortably readable; do not use it for long body passages or critical caveats. |
| `primary` | Main brand/action color | Headings sparingly, emphasis rules, key marks, buttons, selected chart series. |
| `onPrimary` | Text on solid `primary` fills | Confirm contrast against `primary`, not against `background`. |
| `accent` | Optional secondary highlight | Defaults to `primary`. A distinct accent is useful for a second semantic role or focal point, not for decoration on every page. |
| `onAccent` | Text on solid `accent` fills | Derived automatically for contrast when omitted; set it when a tinted on-accent color suits the palette. |
| `border` | Hairlines, rules, dividers, grid lines | Keep it subordinate to content; strong borders on everything create noise. |
| `positive`, `warning`, `danger`, `info` | Optional semantic status colors | Defaults are tuned to the ground's lightness; override them for brand or accessibility. Pair every status with text, icon, or shape. |
| `chart` | Optional ordered data palette | Override when the default derived sequence is not harmonious with the deck. Assign stable meanings across charts. |

- **Theme values are strict `#RRGGBB`.** No alpha hex inside `defineTheme`; express transparency as `opacity` in paints or as a lighter tint blended in advance. Use `solid(color, opacity)` or fill opacity for translucent washes.
- **Tokens for repeated colors, direct hex for exceptions.** Use tokens (`"primary"`, `"accent"`, `"background"`, ...) on nodes, paints, text, tables, charts, and icons so the palette is coherent and editable. A direct hex literal is appropriate for a one-off illustration tint, a uniquely meaningful annotation, or an isolated photographic overlay that should not become a theme token.
- **Judge contrast against the real backdrop.** Regular-size body text, captions, chart labels, table content, and text over tints should meet recognized accessibility guidelines (for example WCAG AA: at least 4.5:1 for normal text, at least 3:1 for large text and graphical objects) against the color actually behind them. Check `text`/`muted` on both `background` and `surface`, `onPrimary` on `primary`, `onAccent` on `accent`, and any direct hex fills or overlays. Semi-transparent fills, images, and gradients change the effective backdrop.
- **Do not rely on automatic inversion.** A dark `background` or dark direct fill does not recolor existing `text` roles. Choose a dark palette with light `text`/`muted` up front, or set light `color` explicitly on text, paragraphs, and runs placed over a dark panel or photo.
- **Accent is a focal resource.** Normally one accent color and one dominant primary, with accent covering only a small share of the page. Emphasis loses power when headings, icons, borders, and every chart series compete in the same saturated color. Let neutrals carry structure.
- **Status colors are not decoration.** Use `positive` for favorable movement/success, `warning` for caution, `danger` for critical risk or negative variance, and `info` for neutral notices. Keep meanings stable throughout. Never make color the only differentiator: add a label, sign, icon, shape, or position.
- **Gradients and shadows are optional and should have a job.** Subtle tonal transitions can guide the eye across a cover or a large area; they should not turn every surface into a rainbow or neon glow. Use the built-in `"soft"`/`"lifted"` shadows or an explicit `ShadowDef` sparingly to separate layers that genuinely need elevation.

## 3. Typography principles

### Choosing fonts by role

`defineTheme` maps four roles to the type system:

| Font role | Drives | Default | Selection thoughts |
|---|---|---|---|
| `heading` | `display`, `h1`, `h2`, `h3` | MiSans | The deck's voice at large sizes. A serif or distinctive display face can add editorial or cultural character; a clean sans can support neutral clarity. Ensure large headings still read at a glance. |
| `body` | `lead`, `body`, `small`, `caption`, `tableBody` | MiSans | Optimize for comfort across dense copy, tables, captions, and sources. Usually a highly legible family; avoid ornamental display faces here. |
| `emphasis` | `eyebrow`, `metric`, `tableHeader`, `strong()` | MiSans | Used for key numbers, labels, table headers, and inline emphasis. A bold or characterful face can be effective if it stays legible at label sizes. Alimama ShuHeiTi is an optional choice here only when you name it explicitly; it is never implicit. |
| `mono` | `code()`, code-like runs | MiSans | Set a distinct code face when the content includes identifiers, code, formulas in code style, or technical notation. MiSans is not declared monospaced, so do not expect a fixed-width grid unless the selected face provides it. |

- **MiSans everywhere is valid, not required.** Defaults make themes concise and robust; naming roles explicitly lets a deck convey more specific character. Examples of deliberate pairings to consider, not templates: an editorial report might pair Source Han Serif CN headings with MiSans body and emphasis; a clean product or operations deck might use MiSans throughout or choose a geometric emphasis face; a cultural program might consider LXGW ZhiSong MN or LXGW WenKai for display/heading with a sober body face. Fit the choice to the actual content and audience, not to an industry stereotype.
- **Alimama ShuHeiTi is optional display/emphasis only.** If used, assign it explicitly to `heading` or `emphasis`. Keep body, captions, and tables in a text face. Do not expect `strong()` to pick it automatically; with `emphasis: "MiSans"` (or omission), `strong()` is MiSans.
- **Check script coverage.** Some registered fonts target Latin text or limited character sets, and some display/pixel faces are unsuitable for long prose. Confirm that every character used renders with the chosen font; missing glyphs cause fallback and changed widths. Prefer a well-supported text family for body copy.
- **One or two families usually suffice.** A heading difference plus a steady body voice often creates enough hierarchy. Adding a third or fourth face rarely improves clarity.

### Hierarchy and wording

- Use built-in text roles for hierarchy: `display` for cover/closing statements, `h1` for the page's assertion, `h2`/`h3` for sections and card titles, `lead` for a deck or page subtitle, `body` for paragraphs, `small` for dense supporting copy, `caption` for sources/dates/footnotes, `metric` for key figures, and `tableHeader`/`tableBody` inside tables. Typical readable sizes are relative: display and h1 dominate, h2/h3 step down, body remains comfortable, captions are noticeably smaller but still legible. Size and line height come from the SDK roles, not per-node font size options.
- **Titles should assert.** Prefer a specific judgment, finding, or question over a generic category: "Revenue grew while cash flow weakened" rather than "Financial overview". Cover lines can be shorter and more evocative; inner-page titles should orient the viewer to the takeaway. Subtitles add scope, period, or method rather than repeating the title.
- **Emphasis should be selective.** `strong()` uses the `emphasis` font; `accent("keyword")` and `muted(...)` recolor; `em(...)` italicizes; `code()` switches to the mono role. Highlight a few words or one key figure, not whole paragraphs. Prefer structural hierarchy (role, size, spacing) over decorating every phrase.
- **Optional `color` is for exceptions and contrast.** Roles and marks already supply palette-driven colors. Use `color` on `text`, paragraphs (`p(..., { color })`), or runs (`run(text, marks, color)`) to differentiate a specific line, place light text on an isolated dark panel, or set a one-off hex. Remember precedence: run over paragraph over body over role/mark.
- **Write for reading from a distance.** Keep sentences tight, trim redundancy, and use parallel phrasing for parallel items. For multi-style paragraphs, use `textBody`/`p` or embed text in its carrying Shape so the card is one native object. Use paragraph spacing and real list markers rather than stacks of blank lines.
- **Fitting beats shrinking.** Text is measured with real fonts; a fixed-height box that cannot fit reports `LAYOUT_OVERFLOW`. Shorten copy, widen or heighten the box, or choose a more compact role. `fit:"growShape"` only increases that Shape's height and never moves neighbors. Leave roughly 10-15% width slack for font fallback between machines.
- **Be honest with fine print.** Sources, periods, sample sizes, definitions, and caveats belong near the data in readable `caption` or `small` text. Do not hide material limitations in tiny, low-contrast type. Keep units and decimal precision consistent.

## 4. Layout, hierarchy, and composition

- **One job per page.** Decide what the audience should take away in a glance: usually a clear assertion, one main piece of evidence, and enough context to trust it. Give that evidence the largest area and strongest contrast; secondary points support it. A page that tries to say everything says little.
- **Start from a grid and consistent margins.** A common starting point on 1280x720 is a 12-column grid with side margins around 76-88 px and 20-28 px gutters; align titles, body copy, charts, and footer to shared left and right guides. Use the same vertical rhythm for eyebrow, title, lead, content, and footer zones across pages. These numbers are conveniences; a deliberately wider or tighter system works if it is consistent.
- **Space is structure.** Use spacing, alignment, and proximity to group related items before adding boxes or rules. A spacing scale in multiples of 4/8 px (for example 4, 8, 16, 24, 32, 48, 64) helps rhythm. Whitespace that surrounds the focal element is active composition, not wasted room. When content overflows, split the page or cut material rather than shrinking everything into a crowded center.
- **Depth through surface, not noise.** Choose one or two levels of layering (ground plus `surface`, optionally a tinted callout). Cards are appropriate when items are independent, comparable, or actionable; not every paragraph needs a container. Avoid rows of nearly identical rounded boxes that flatten hierarchy into a card wall.
- **Balance and direction.** Consider where the eye enters (usually the title or largest number), where it travels (diagram, chart, comparison), and where it lands (takeaway, recommendation, source). Strong left alignment is easy to scan; centered layouts can suit ceremonial covers or short quotes. Intentional asymmetry, generous negative space, or a single anchoring visual can be more memorable than uniform columns.
- **Shapes and presets should carry meaning.** Lines and arrows indicate real sequence, connection, movement, or contrast. Use native `rect`/`roundRect` for containers, flow presets for process steps, callouts for annotations, and only the decorative presets that support the concept. Text inside non-rectangular presets is still laid out in a rectangular inner area, so put only short labels there. Scattered geometric ornament, starbursts, and stickers quickly become noise.

### Page archetypes (options, not templates)

| Situation | Composition ideas |
|---|---|
| Cover | Topic, occasion, and stance in a few seconds: large `display`, short eyebrow, one `lead`, and a restrained accent. A relevant image, diagram, or native geometric motif may anchor one side or the ground; keep text clear. |
| Section divider or transition | A single `display` phrase, small eyebrow, and one rule or quiet full-bleed visual. Useful in longer decks; short decks can move directly between sections. A dark panel may mark a shift if the theme supports it. |
| Agenda or contents | A handful of assertive short titles with optional one-line explanations, ordered by the audience's questions rather than generic chapter labels. |
| Key figures | A few comparable metrics with label, value, unit, period, and comparison baseline. Give the most decision-relevant figure the strongest emphasis; avoid a wall of equal numbers without interpretation. |
| Comparison or options | Parallel columns or a two-sided layout on the same criteria; show trade-offs honestly including your preferred option's weaknesses. Alignment matters more than decorative icons. |
| Timeline or roadmap | Real dates or stages on a clear line, with event and implication paired. Even spacing only when time intervals are even; label actual dates otherwise. |
| Process or workflow | Ordered steps or a diagram that reflects the real branching, loops, and handoffs. Avoid forcing complex logic into linear chevrons; use separate pages for detail. |
| Data story | Assertion title, one primary chart sized to its data, and a concise "so what" alongside or below. Supporting detail can move to notes or appendix. |
| Table or reference | Conclusion in the title, readable headers, right-aligned numbers, units stated once, and highlights only on key rows. Put interpretation beside the table, not on top of it. |
| Image-led or case study | A strong, relevant, licensed image with enough resolution and breathing room. Text left/image right, full-bleed with a contrast scrim, or a controlled multi-image comparison all work when the image is integral rather than decoration. |
| Quote or voice of customer | Short verbatim quote in a larger role with ample space and correct attribution. Only use real, attributable, permitted quotes; never invent testimonials. |
| Closing or call to action | Restate the core claim, then make the next step concrete: decision requested, owner, date, or discussion question. "Questions?" alone underuses the final page. |

## 5. Data visualization

| Information task | Often suitable | Cautions |
|---|---|---|
| Compare magnitudes across categories | `bar` for long or many labels; `column` for few short labels | Sort unless category order is inherent; start value axes at zero. |
| Change over time | `line` for trends and multiple periods; `column` for a few discrete periods | Keep time intervals honest; distinguish forecast points by label or style. |
| Part of a whole | `pie` or `doughnut` for a few non-negative parts with meaningful total; `bar` for many or close values | Explicit series color in pie/doughnut makes the whole chart one color; omit it to use the theme `chart` palette per slice. |
| Cumulative totals or overlapping volume | `area` | Multiple areas overlap; check that the comparison remains clear. Stacked areas are not supported. |
| Relationship or correlation | `scatter` with numeric X and Y | Correlation is not causation; label outliers and axes. |
| Third numeric dimension | `bubble` with `xValues`, `values`, `sizeValues` | Size is area-normalized and conveys magnitude coarsely; keep points distinguishable. |
| Multi-axis profile | `radar` with same-unit dimensions and explicit range | Labels crowd easily; use for shape comparison rather than precise reading. |
| Financial open-high-low-close | `candlestick` (`values`=close, `highValues`/`lowValues`, optional `openValues`) | Up/down colors are fixed by the SDK; data must satisfy OHLC or HLC consistency. |
| Same-unit column/line mix | `combo` on the primary axis with `column`, `line`, or `area` marks | Different units should be split or normalized, not forced onto one axis. |
| Invisible cumulative steps | `waterfall` of signed deltas from zero | Approximation in PPTX; no built-in total semantics; label how subtotals are built. |
| Matrix intensity | `heatmap` schematic | No native color-bar legend; state the range and provide exact values in text or a table when they matter. |
| Hierarchical share of whole | `treemap` (one level) or `sunburst` (two fixed levels) | Schematic, not dataset-editable in PowerPoint; fit labels or supply a table. |
| Flow between stages | `sankey` schematic | Positive directed values; check conservation and ordering; put displayed quantities in text or metrics. |

- **Know the representation.** `column`, `bar`, `line`, `area`, `pie`, `doughnut`, `scatter`, `bubble`, `radar`, `candlestick`, and `combo` are native PowerPoint charts with editable data. `waterfall` writes native chart parts as a stacked-bar approximation. `heatmap`, `treemap`, `sunburst`, and `sankey` are native-shape schematics: editable as drawings, but with no embedded data sheet, interactive tooltip, or full chart UI. There is no 3-D, funnel, map, stacked-area, or secondary-axis support.
- **Let the message choose the mark.** Start from the question the chart must answer and the data's structure, not from a favorite type. One main chart is often stronger than several small ones; side-by-side comparison is useful only when panels share the same question, units, and scale.
- **Title and annotate for insight.** Give the chart a precise title or unit where helpful, and make the page title, chart, and side takeaway agree. Direct labels or annotations can carry the conclusion better than a legend alone. Use `showDataLabels` for sparse values; state dense exact numbers in text, tables, or appendix. Note that schematics draw their own labels and ignore the label toggle.
- **Axes must be honest.** Column and bar charts start from zero. Line charts may use a non-zero minimum when justified, but label the truncated axis and avoid exaggerating small differences. `numberFormat:"percent"` expects decimal inputs (0.26 displays 26%); `integer` hides decimals for counts. Never mix units on one value axis; normalize only when that is analytically sound and explained.
- **Color with intent.** Ordinary chart series and flows take a theme token or one-off `#RRGGBB`; otherwise they cycle the theme `chart` palette. Keep one meaning attached to one color across the deck. Use accent or a single highlight series to focus attention, neutral or muted tones for context. Check that line styles, markers, and direct labels remain readable for viewers who cannot distinguish particular hues. Candlestick up/down colors and schematic palettes are SDK-determined; add explanatory labels where needed.
- **Respect label and data limits.** More categories and series increase overlap: rotate to `bar` for long labels, limit pie/doughnut to a digestible number of slices, keep radar dimensions modest and on one scale, and avoid overloading bubbles or candlestick series. Heatmap, treemap, sunburst, and sankey auto-layout labels and may hide some: verify in target PowerPoint and give exact values elsewhere when decisions depend on them. Chart text has fixed SDK sizes and does not shrink automatically in smaller boxes.
- **Never fabricate evidence.** Without real data, present a clearly labeled hypothetical example, a qualitative framework, or omit the chart. Never invent sources, sample sizes, certifications, or "research shows". Mark forecasts as forecasts, estimates as estimates, and state period and basis.

## 6. Restraint with images, icons, tables, formulas, shapes, and motion

- **Images**: Prefer relevant, licensed, high-resolution product, people, place, or user evidence over generic stock imagery. `cover` crops to fill while preserving proportions and `contain` fits the whole asset; use `crop` refinements without cutting faces or critical content. Screenshots and logos normally use `contain`, never stretch them. Fill-rate should be sufficient for crisp projection at the placed size; GIFs are static. Add `alt` for informative images. Any text over an image needs a solid or gradient scrim with verified contrast. Do not redraw or "restyle" evidence figures, charts, official logos, or historical documents.
- **Icons**: Use Lucide via `libraryIcon` as consistent monochrome stroke symbols. Color them with tokens such as `"primary"`, `"accent"`, `"muted"`, `"onPrimary"` on primary fills, `"onAccent"` on accent fills, or semantic tokens for status; direct hex works for a deliberate exception. Keep stroke width and size coherent within a class (small inline glyphs, card icons, or larger badge/hero marks). Icons work best when they aid recognition or add semantic cues: a few deliberate icons rather than one on every bullet. Do not use icons as the only carrier of critical meaning, and avoid symbols that imply unearned status or misleading associations. A shape may serve as a badge behind an icon; do not mix delicate line icons with heavy blocky shapes at the same hierarchy without reason.
- **Tables**: Native tables suit structured comparison and exact values. Let content determine column widths within the frame; remember `rowHeights` are minimums and content grows rows taller, so allow space below. Left-align text, right-align numeric columns, state units in headers, and keep precision consistent. Header and body styling defaults come from the theme; override fills or borders only to improve grouping or focus. Highlight a key row with a subtle token fill or `strong()` rather than many colors. Avoid cramming every raw data point onto a slide; move detail to appendix.
- **Formulas**: Block `formula()` is native OMML for display mathematics; set `fontSize` in proportion to surrounding text and give generous width, height, and whitespace. Inline formulas (`formulaRun`, `inlineFormula`, or `\(latex\)`) serve short expressions within a sentence; long derivations, matrices, or stacked fractions belong in display formulas. Define symbols and assumptions before they appear. Complex LaTeX, large operators, and matrices need real PowerPoint verification; never fake math with garbled text or images.
- **Shapes and lines**: Use native geometry for structure, grouping, and relationships. Keep connector direction aligned with reading flow; straight connectors are simple but avoid crossings by rearranging content. Rounded corners and borders should be consistent across similar elements; vary radius by component class, not randomly. Use fills at reduced opacity for calm tinted panels. Avoid decorative chrome that competes with evidence.
- **Motion and transitions**: Motion should guide attention or explain change in time, space, or process. A restrained entrance (often a short fade, wipe, or fly-in) is enough for most reveals; reserve emphasis effects such as `pulse`, `spin`, or `grow` for genuinely dynamic concepts, and avoid continuous motion over text being read. Sequence only as many items as the narrative needs, using `onClick`, `withPrevious`, or `afterPrevious` deliberately. Transitions can unify pacing; one subtle choice throughout or no transition on most pages is rarely wrong. There is no sound, trigger, looping, or morph capability. Formula nodes and any Shapes, Tables, or Groups containing formulas cannot be animated. Always review animation in the target PowerPoint slideshow, not only in Studio.
- **Density overall**: Every element should earn its place. When a page feels crowded, first delete nonessential decoration and duplicate labels, then reduce detail or split the page. When it feels empty, enlarge the evidence or give it more presence before adding filler graphics. Consistency across pages matters more than any single page's cleverness.

## 7. Visual QA checklist

- [ ] **Purpose and message**: the page makes one clear point quickly; the title states it; visuals and words support the same conclusion; nothing fabricated.
- [ ] **Theme fit**: `defineTheme({ colors, fonts })` is declared once at the top; the palette and explicit font roles suit this brief and brand rather than imitating a stock preset; all repeated colors use tokens or direct hex consistently.
- [ ] **Contrast and color use**: text, labels, numbers, and icons meet readable contrast against their actual backdrops, including dark panels, gradients, tints, and images; color is never the sole status cue; accent is restrained.
- [ ] **Typography**: heading/body distinction is clear; body copy is comfortable; captions and sources remain legible; weight and emphasis emphasize the right words; no missing glyphs, awkward wraps, clipped text, or orphans.
- [ ] **Layout**: alignment and spacing are consistent across pages; hierarchy is visible at thumbnail size; nothing overlaps unintentionally; margins, safe zones, and footer clearance are respected; whitespace is intentional.
- [ ] **Charts and data**: chart type fits the task; axes are honest and labeled; units/period/source are present; label overlap or truncation absent; series colors have stable meaning; forecasts and hypotheticals are labeled; schematic limitations are acknowledged.
- [ ] **Media and supporting elements**: images are relevant, licensed, undistorted, sufficiently sharp, and have `alt` where informative; icons are consistent and purposeful; tables are well-aligned and readable; formulas are correct and display in real PowerPoint; shapes and connectors carry meaning.
- [ ] **Motion**: only if used, each effect has a purpose; entrance/order makes sense; no formula-bearing targets; playback verified in the target PowerPoint slideshow; slides remain readable as static frames.
- [ ] **Export and fidelity**: `faslide build deck.ts -o deck.pptx` exits `0` with no errors; the generated `.pptx` opens in the target desktop PowerPoint; fonts, wrapping, charts, images, formulas, and animation were checked there or explicitly reported as unverified; embedded font fallback risk is documented.

Bottom line: **truthful content, a clear point of view, a theme chosen for the material, obvious hierarchy, disciplined color and type, and verification on the real device.** If a page still feels weak, sharpen the title into the actual conclusion, remove decoration, and give the strongest evidence more room.
