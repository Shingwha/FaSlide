# FaSlide Visual Design Guide

Generic visual design guidance for decks built with FaSlide. Theme, palette, typography, and page archetypes here are optional starting points, not mandates. For signatures, fields, defaults, and technical limits see [api.md](api.md); for setup and CLI see [SKILL.md](../SKILL.md). px values assume the default 1280x720 canvas at 96 DPI; scale proportionally for other sizes.

## 1. Built-in themes (optional)

The SDK ships two complete, validated themes. Pick one `theme` per deck and switch `colorScheme` by section or slide for contrast and pacing.

| Theme | Character | Schemes | Typography and table header |
|---|---|---|---|
| **Atelier** `atelierTheme` | Warm paper, terracotta accent, editorial and humanistic | `paper` (default), `midnight` | Serif display/headings, humanist sans body, bold display accent; dark ink table header with inverse text |
| **Signal** `signalTheme` | Cool white and navy, bold geometric sans, crisp and analytical | `daylight` (default), `navy` | Bold geometric headings, metrics, and table headers; sans body; accent-blue table header |

- Use the default light scheme (`paper`/`daylight`) for light content pages. Use the dark scheme (`midnight`/`navy`) for covers, section dividers, key conclusions, and closings; semantic roles automatically lighten for dark surfaces.
- `colorScheme` may be set on a section or slide; children override parents, otherwise it inherits from section, deck defaults, then the theme default. Do not mix a scheme name from one theme into the other.
- Changing only `background:"surface.inverse"` does not invert text. Deep background with light text requires switching to a dark `colorScheme`. When switching themes or schemes, recheck contrast, text widths, and table headers.
- To go beyond the built-ins, supply a custom `Theme` that passes `validateTheme` ([api.md](api.md)); never mutate the built-in objects or write hex colors in author code.

## 2. Semantic color roles

Author code uses role names only; hex literals live only inside a Theme definition. `solid()`/`gradient()` throw on hex and nodes report `THEME_UNKNOWN_ROLE`.

| Role | Purpose |
|---|---|
| `surface.canvas`, `surface.raised`, `surface.subtle`, `surface.inverse` | Page ground / raised card / secondary block / inverse high-contrast surface; one or two depth levels are enough |
| `ink.primary`, `ink.secondary`, `ink.muted`, `ink.inverse` | Headlines and key figures / body copy / captions, sources, footers / text on inverse surfaces; do not set long body copy in `muted` |
| `accent.base`, `accent.onBase`, `accent.soft` | Emphasis / text on solid accent / soft accent wash (use normal ink on it) |
| `border.subtle`, `border.strong` | Fine dividers and hairline card edges / strong dividers, chart and geometric lines |
| `status.positive`, `status.caution`, `status.critical`, `status.info` with `.fg`/`.bg` | Paired foreground/background for growth, risk, negative values, notices; never decorative or a second accent |
| `data.categorical.N`, `data.sequential.N`, `data.diverging.*` | Categories / ordered magnitude / diverging magnitude; same meaning uses the same color across charts |

- Usually one accent per page, covering roughly 10% or less of its area; do not color every heading with the accent.
- Judge contrast on the preview and in real PowerPoint: body text, chart labels, and text over gradients or images need sufficient contrast against their actual background (reference: large text >= 3:1, regular text >= 4.5:1; theme validation already enforces core pairs).
- Use the spacing scale 4/8/16/24/32/48/64. Card radii 18-24 and tag radii 12-16 are typical. Use only the `soft`/`lifted` shadows and only on cards that must lift. Gradients, if any, stay subtle within one color family; avoid rainbow/neon gradients and glowing decorative orbs.
- Encode status with more than color: pair `status.*.fg` with its `.bg` and a label, shape, or icon. Do not use red/green alone. Reserve data roles for data; avoid `data.categorical.*` as random decoration.

## 3. Grid, whitespace, and density

- **12-column grid**: side margins 76-88px; content spans x = 76 to 1204 (1128px wide). Three columns are about 360px each with 24px gaps; four columns about 267px each with 20px gaps; two columns commonly 690-730 / 360-396px or equal 552px with a 24px gap. Align title and body left edges to the same guide.
- **Vertical rhythm**: eyebrow around y = 80-112, h1 around 132-200, main content around 230-610, footer around 644-684. Leave 24-48px between body content and footer. `text()` has no default padding; give cards a consistent `inset` (for example 28-32px).
- **One visual focus per page**: a viewer should grasp one judgment in about 10 seconds: a title + one lead line + one main evidence element + one conclusion/source. The focal point gets the largest area, evidence second, sources/footer third.
- **Whitespace is not shrink-to-center**: when content overflows, split the page or move detail to an appendix. Do not scale everything to 60% and leave wide empty margins around a crowded center. Prefer whitespace and alignment for grouping over extra rules, boxes, and background fills.

## 4. Typography and paragraphs

| Role | Atelier px | Signal px | Typical use |
|---|---|---|---|
| `display` | 72 | 68 | Cover/section/closing assertion, <= 2 lines, once per page |
| `h1` | 48 | 46 | Assertion title, usually one line |
| `h2` | 34 | 32 | Insight or section heading |
| `h3` | 24 | 23 | Card title, node, action item |
| `eyebrow` | 14 | 14 | Small kicker, about one per page |
| `lead` | 26 | 25 | Subtitle/lead, 1-2 lines |
| `body` | 20 | 19 | Body copy, measure about 600-900px wide, 2-3 lines per paragraph |
| `small` | 16 | 15 | Dense insight copy or compact lists |
| `caption` | 13 | 12 | Source, footnote, footer; not for core information |
| `metric` | 50 | 52 | Key figure with label, unit, and comparison |
| `tableHeader` / `tableBody` | 15 / 15 | 14 / 15 | Table header and body |

- **Titles assert judgments**, not category labels: "Revenue rebounded, but cash flow remains the weak point" instead of "Business performance". Keep cover lines short (display is strongest at about one short phrase per line; one or two lines maximum) and h1 lines crisp. Subtitles only add scope, time, or measurement basis.
- **Color through `role` and marks only**: `text()` has no color parameter. Emphasize locally with `strong`, `accent("keyword")`, `muted`, or marks; highlight only keywords, never whole paragraphs. Unknown roles/marks report `THEME_UNKNOWN_TYPE`/`THEME_UNKNOWN_MARK`.
- **Paragraph model**: for multiple roles or spacing use `textBody([p(...), p(...)])` or embed `text` inside a `roundRect`/`shape` so a card is a single native Shape. Create rhythm with `spaceBefore`/`spaceAfter` or lists, not stacks of empty paragraphs.
- **Fitting beats shrinking**: text is shaped with real fonts; a fixed box that cannot fit reports `LAYOUT_OVERFLOW`. Trim copy, widen or heighten the box, or switch role (long insights use `small`, not `lead`). `fit:"growShape"` only grows its own Shape and never moves neighbors; do not use it when space below is tight. Leave 10-15% width slack for PowerPoint font fallback.
- **Sources and caveats**: place source, measurement basis, sample size, and date below data in `caption`. Never hide limiting conditions in very small, very pale text. Keep units and decimal precision consistent across the deck.

## 5. Page archetypes (optional composition recipes)

| Page | Goal and recipe |
|---|---|
| **Cover** | Convey topic, occasion, and stance in about 3 seconds: large `display` + eyebrow + one `lead` + a short accent rule or date caption. The right side may stay open or carry a real key visual or native geometric group; decoration covers at most about one third and never overlaps text. |
| **Agenda / contents** | 3-5 entries: number + assertive short title (`h3`) + optional explanation. Avoid empty generic labels such as "Background / Analysis / Plan / Summary". |
| **Section divider** | Dark scheme + large `display` across 1-2 lines + small eyebrow + one short rule; almost no body text. Short decks may omit dividers. |
| **KPI overview** | Assertive `h1` + measurement basis; 3-4 equal-width `metricCard`s where label is the basis, value carries the unit, detail gives year-over-year/baseline. Keep 4-5 key figures at most and emphasize the primary reading. |
| **Option comparison** | Equal columns or 55/45 split: option name + 2-3 comparison points on the **same dimensions** + advantages/trade-offs. Differentiate with surface and accent; no straw-man options, do not hide trade-offs. |
| **Timeline** | 3-4 nodes: native `line` + dots/numbers + `h3` + `small` description; or a vertical date column + events. Space evenly but label real dates; each node says what happened and what it means. |
| **Process / steps** | 3-5 linear steps, equal width and spacing, short verb title + one sentence, connected with simple lines. Emphasize the key step; split complex branching onto another page; avoid crossing connectors. |
| **Data chart page** | Assertive `h1` + basis; one primary chart takes 60-70% of content width (around x 76, y 230-250, w 650-730, h 340-400) + a right-side "so what" card (`h2`/`h3` + `small` + at most one key figure). Avoid three equally weighted charts. |
| **Table page** | Title states the conclusion; 4-6 columns, <= 7-8 rows. First text column left-aligned; numbers right-aligned with one unit and precision in headers; highlight only key rows; place the takeaway card beside the table, never over it. |
| **Image page** | Text-left/image-right (text 560-650px, image w ~360-520, h ~500-560); or full-bleed image + solid/dark scrim + high-contrast large text; or a wall of 3-4 equal-size evidence images. One strong image beats many small ones. |
| **Quote / testimonial** | Quote in `display`/`h2` across 2-4 lines with ample whitespace; attribution and role in `small`/`caption`; accent at most one keyword. Use only real, attributable, permitted quotes; otherwise delete the page rather than fabricate. |
| **Closing / action** | Dark scheme echoing the cover; `display` restates the claim + `lead` invitation + concrete next step (date, decision requested, contact, discussion question). Never only "Thank you". |

## 6. Data visualization

| Information task | Preferred type and cautions |
|---|---|
| Compare category magnitudes | `column` for few short labels, `bar` for many or long labels; sort unless there is a natural or temporal order |
| Change over time | `line` for many periods/series or single-series `column`; keep intervals even and label forecasts |
| Part-to-whole | `pie`/`doughnut` for <= 5-6 non-negative parts summing to 100%; use sorted `bar` when there are many parts or shares are close |
| Cumulative change over time | `area`; overlap is easy to misread, usually 1-2 series; do not assume stacked areas are supported |
| Relationship / outliers | `scatter` with numeric X and Y per point (`xValues` + `values`); correlation is not causation |
| Three numeric dimensions | `bubble`; size only conveys coarse magnitude, keep point count low |
| Multidimensional profile | `radar` with 5-8 same-scale axes and units; avoid `filled` for precise reading |
| Financial OHLC/HLC | `candlestick`: `values` = close, required `highValues`/`lowValues`, optional `openValues`; prices must be internally consistent |
| Same-axis column/line mix | `combo` with only `column`/`line`/`area` on the primary axis; split charts or use a table when units differ |
| Bridge / waterfall | `waterfall`: single series of signed deltas accumulated from zero; no total field, write totals separately; approximate rendering |
| Row x column intensity | `heatmap`: `data.sequential` coloring, no native color scale; explain the range in text and give exact values in a table |
| Hierarchical composition / area | `treemap` (single series) or `sunburst` (fixed two levels); schematics, not for precise reading |
| Stage flows | `sankey`: `categories` are nodes, `flows` are positive directed values; flow values are not printed, put conversion rates in text/metric cards |

- **Capability boundaries**: `column/bar/line/area/pie/doughnut/scatter/bubble/radar/candlestick/combo` (11 native types) write ChartML + an embedded workbook, so data is editable in PowerPoint. `waterfall` is a native stacked-bar approximation. `heatmap/treemap/sunburst/sankey` are native-shape schematics, **not data charts**: no embedded data sheet, legend/color bar, or precise value labels; to change their data use a native chart type or a table. There is no 3D, funnel, map, stacking, or secondary axis.
- **Title = conclusion**: give the chart a clear judgment or basis/unit (for example "Year-over-year revenue change (USD m)"). Page title, chart, and side takeaway must express the same judgment.
- **Honest axes**: columns/bars start at the zero baseline. Lines may tune `yAxis.min/max`, but truncation must not exaggerate differences and must be labeled. Never squeeze different units onto one axis; `yAxis.numberFormat` changes display only. `percent` inputs are decimals (0.26 = 26%).
- **Color and labeling**: take categorical colors in order and keep the same meaning in the same color across the deck. Override a series color only to emphasize it (for example `accent.base`); for pie charts usually omit `series[0].color`, otherwise the whole pie becomes one color. Color must be backed by a legend, direct labels, or text. Use `showDataLabels` only with few points (about <= 6); typically keep <= 4-6 series. Put exact values in body copy, notes, or an appendix rather than relying only on area or color intensity.
- **Sensible quantities**: column/bar 5-8 categories; line <= 12 points and <= 4 series; pie <= 5 slices (doughnut 2-4; do not stuff text into the center hole); radar 4-7 dimensions and <= 3 series; scatter/bubble few and well separated, bubble areas visibly different; candlestick usually one series; waterfall <= 6-8 steps; heatmap <= about 8x8; treemap <= about 8 items; sunburst <= about 4-5 items per level; sankey 6-12 nodes and <= 4 layers. Built-in chart text sizes are title 20 / label 13 / axis 12 / legend 13 px; a smaller box does not auto-shrink text. Long labels wrap, compress, or are hidden by schematic auto-layout. Verify font sizes, label overlap, approximation range, and hidden schematic labels in target PowerPoint.
- **Do not fabricate data**: without real data, use a clearly labeled hypothetical example or a qualitative argument. Never invent sources, sample sizes, or "research shows". Label forecasts, estimates, and examples in the title or `caption` (for example `2026E`, n, basis, period).

## 7. Restraint with images, icons, tables, formulas, shapes, and motion

- **Images**: prefer real, relevant, licensed product/people/site/screenshots over irrelevant stock or fake 3D illustrations. `cover` crops proportionally around center; `crop` refines it without cutting heads or products. Screenshots and logos need `contain` and must never be stretched. Full-bleed text overlays need a solid scrim or high-contrast card because automated checks do not know the image background. Resolution should be >= 1.5-2x the display box; GIFs are static. Add `alt` for informative images. Never generate or restyle experimental figures, data charts, logos, real people, products, or archival documents; keep evidence figures complete, uncropped, high-resolution, and captioned with number, condition, source, and period.
- **Icons**: Lucide only, monochrome stroke paths via `libraryIcon`. Use semantic roles: `ink.secondary` for ordinary notes (`ink.primary`/`accent.base` near headings), `ink.muted` for subtle aids, `accent.base` for the 1-3 focal points per screen. On `accent.soft` use `accent.base`; on solid `accent.base` badges use `accent.onBase`; on `surface.inverse` use `ink.inverse`. For status use `status.*.fg` with the matching `.bg` plus text or a distinct outline, never red/green alone; do not assign random `data.categorical.*` colors to icons. Sizes: default 28px for body/cards, inline no smaller than 16-18px, beside `h3` 24-28px, large-number badges 36-48px, cover hero icons 64-96px. `strokeWidth` 2 suits 24-32px, 1.75-2 for 18-22px, 1.5-1.75 above 48px; keep it uniform within a class. Leave 8-12px between icon and text, 16-24px card inner margin; a rounded/circular badge extends 12-16px beyond the icon box on every side and stays concentric (28px icon in a 56x56 badge, offset 14px). One primary icon per card, never competing with a large `metric`. Restraint: 0-1 concept icons on a cover, 0-4 semantic icons per inner page, at most one per infographic module; do not stamp every bullet, cell, or heading. Icons are aids, not sole carriers of meaning, and never replace native charts, data, buttons, or official logos. Avoid `sparkles` for an AI look, `rocket` implying high growth, or `award`/`medal` implying unearned honors. Names such as `github`/`figma`/`slack` are generic monochrome line symbols, not official color logos and do not imply partnership; use licensed images for real logos. Do not mix thin Lucide icons at the same level with blocky preset shapes; a shape may serve as the badge behind an icon.
- **Tables**: the built-in theme already handles header contrast, zebra stripes, padding, and numeric right alignment; override fills/borders only when needed. Allocate column widths by content and keep their sum within the frame width; `rowHeights` are minimums and long content grows rows taller, so reserve space below. Keep only key rows and move detail to an appendix; set total rows apart with `surface.subtle` or bold. First column text left-aligned, numbers right-aligned with units in headers and consistent precision. Pair every table with a number, caption, measurement basis, and source.
- **Formulas**: block formulas get their own line; match `fontSize` to body text (26-36px is common when body is 19-20px) and give generous box height and whitespace. Inline formulas are only for short expressions; long fractions, matrices, or products move to block `formula()`. Define symbols and assumptions before a derivation. Use `String.raw` or doubled backslashes in TS source. Complex formulas must be tested in real PowerPoint; never assemble formulas from garbled Unicode.
- **Shapes and lines**: presets and lines serve real flows, direction, or relationships only. Do not put arrowheads on rectangles or other non-line strokes; `line()` is straight only. Scattered geometric circles, sparkles, stickers, and starbursts are common visual noise. Text inside a non-rectangular preset is still laid out in a rectangular inner area with fixed `inset`, so keep only one short label inside and put long explanations outside or in `rect`/`roundRect` cards. Use native charts for quantitative data, never preset shapes for fake trends or shares.
- **Motion and transitions**: animate only to guide attention or explain real movement. About 500ms is enough for entrances; a group of three items can appear sequentially `onClick`, or share a click with `withPrevious` plus 60-120ms stagger; `afterPrevious` auto-chains. Keep <= 4-5 object animations per page, moving in the same direction at the same time; use `pulse`/`spin`/`grow` sparingly. No looping, triggers, or sound. There are six native transitions: use one restrained transition throughout the deck, or none on most pages. Formula-related nodes cannot be animated (see [api.md](api.md)). Studio previews only basic motion; accept animation in target PowerPoint slideshow. Prioritize static readability.

## 8. Visual QA checklist

- [ ] **Message**: one judgment per page, graspable in about 10 seconds; title states the conclusion, not just a category; the strongest evidence owns the largest area.
- [ ] **Theme and roles**: one theme per deck; light/dark scheme fits the page; accent used sparingly (about one per page, <= ~10% area); no hex colors in author code; dark scheme used wherever text is light-on-dark.
- [ ] **Grid and whitespace**: title and body edges align to consistent guides; spacing follows a 4/8/16/24/32/48/64 rhythm; cards share padding/radius; no overlap, clipping, or overflow; content is not shrunk into a crowded center; deliberate whitespace remains.
- [ ] **Typography**: role hierarchy is obvious (display/h1/h2/h3/lead/body/small/caption/metric); body size is comfortable; captions are not carrying core information; sources and caveats are legible; units and decimals are consistent.
- [ ] **Contrast and color accessibility**: body, chart labels, and overlays are readable against their real background (including images/gradients); large text >= 3:1, regular text >= 4.5:1 by reference; color is never the only signal; status pairs include text or shape.
- [ ] **Data integrity**: chart type matches the information task; bars start at zero; truncated axes are labeled and not misleading; labels/legend readable and not overlapping; categorical colors mean the same thing across charts; exact values available in text or appendix; every chart has source and period; forecasts/estimates/hypothetical examples are labeled; no invented numbers, sources, or claims.
- [ ] **Images, icons, tables**: images are relevant, undistorted, appropriately cropped, adequately resolved, and informative images have `alt`; icons are aligned, consistent in size/stroke width/role color, and few enough to aid scanning; tables have clear headers, units, consistent alignment, highlighted key rows only, and no clipped or overflowing content.
- [ ] **Formulas and motion**: block formulas have enough height/width and whitespace; inline formulas are short; complex formulas and all motion were checked in real PowerPoint or marked unverified; no formula-bearing nodes are animation targets; transitions and effects are restrained.
- [ ] **Build and delivery**: `faslide build deck.ts -o deck.pptx` exits 0 with no errors; the actual `.pptx` was opened in target desktop PowerPoint to check layout, fonts, images, formulas, and animation; font fallback risk is known (10-15% width slack); Studio preview or build success is not reported as final visual acceptance; delivery states what was verified and what remains unverified.

Bottom line: **truthful content, a clear judgment, obvious hierarchy, consistent alignment, readable contrast, and real-device delivery**. If you can change only one thing, remove half the decoration and explanation, rewrite the title as the real conclusion, and give the most important evidence the most space.
