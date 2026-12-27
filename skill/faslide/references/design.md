# FaSlide Visual Design Guide

This is design judgment, not a preset catalog. Technical behavior lives in [api.md](api.md).

## 1. Choose a direction before choosing reusable functions

Propose complete directions: intended impression, light/dark tone, palette, density, typography, and font pairing. Use at most two families unless the material requires more.

Run `faslide fonts list` before proposing families. Use canonical names in code and conversation.

Style and scope can have defaults; facts cannot. Never invent data, logos, citations, or approved material.

## 2. Build a theme for the material

1. Identify audience, setting, and intended decision.
2. Choose a dominant ground, text hierarchy, one primary color, and a restrained accent.
3. Choose fonts by role: `heading`, `body`, optional `emphasis` and `mono`.
4. Define reusable colors, fonts, text styles, shape styles, table styles, and chart styles.
5. Reference theme handles explicitly at the point of use.
6. Keep one-off literals for genuine exceptions.

Theme definitions are opt-in. Passing a theme to `Presentation` does not restyle unstyled content.

## 3. Color

- Foundation tokens: `background`, `surface`, `text`, `muted`, `primary`, `onPrimary`, `border`, optional `accent` and status colors.
- Judge foreground against the actual backdrop.
- Use `onPrimary` and `onAccent` for filled controls.
- Never use color as the only status carrier.
- Use gradients and shadows sparingly.
- Outside `Theme(...)`, use hex values or theme references.

## 4. Typography

- Named text styles create repeatable hierarchy.
- Use `fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `lineHeight`, `letterSpacing`, and `color`.
- Use inline spans for semantic emphasis. Spans support `fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `letterSpacing`, `color`, and `textDecoration`.
- `fontWeight: "bold"` and `textDecoration: "line-through"` export as native bold and strike.
- Plain style objects patch only written fields; `base` selects a named role.
- Give text enough room. FaSlide reports `LAYOUT_OVERFLOW` as a warning instead of auto-shrinking or blocking generation.
- Use native lists for sequences and verify wrapped/restarted numbering when it matters.
- Vertical anchoring centers typographic line boxes, not necessarily glyph ink.

## 5. Layout and groups

- Each page makes one clear point.
- Use a consistent grid and generous margins.
- Prefer proximity and whitespace to unnecessary cards.
- `Container` is the only flow layout node. Use Flex for rows/columns and Grid for equal-column structures.
- Use `frame` on Slides and inside Groups. Use `size` only for direct Container children; Container computes their positions.
- `Group` is a native selectable unit, not a layout substitute. Its children always use non-negative group-local coordinates.
- Align edges, baselines, and optical centers intentionally.

### Functions and abstraction

- Use functions to express repeatable design decisions, not to hide page content behind a generic renderer.
- Keep pure data transforms in `lib/`, reusable visual structures in `ui/`, and slide factories in `pages/`.
- Prefer small functions with explicit inputs such as `KpiCard`, `BrandFrame`, and `summarySlide`.
- Use functions for parametric patterns and generative geometry when mathematical variation improves the visual.
- Prefer `path()` for continuous curves and repeated native nodes for discrete elements; keep node counts intentional.
- Visual functions may call other visual functions, and page functions may combine them without a component runtime.
- Keep generated IDs stable and derive them from content keys rather than randomness.
- Do not introduce function registries, hidden context, lifecycles, or asynchronous visual functions.

## 6. Data and evidence

- Choose a native chart for the relationship: comparison → column/bar, change → line, part-to-whole → pie/doughnut, correlation → scatter, magnitude → bubble, profile → radar, OHLC → candlestick, mixed marks → combo.
- Combo charts share primary axes. Split differing units into aligned panels or normalize with labels.
- Start magnitude axes at zero unless truncation is justified and labeled.
- Label units, periods, sources, forecasts, and estimates.
- Waterfall is a stacked-column approximation; make subtotal construction clear.
- Treemap and sunburst use ChartEx and target modern desktop PowerPoint.
- Use `chartArea` and `plotArea` to separate the chart frame from the plotting region; avoid styling both when a flat chart is clearer.
- Keep grid and axis lines quiet. Use series stroke, marker, gap, and overlap choices to explain structure rather than decorate it.
- Choose data-label positions by chart family. Do not set an explicit position on doughnut charts: PowerPoint rejects `c:dLblPos` together with visible doughnut labels, so use the default centered labels.
- Use native tables for structured comparison. Right-align numeric values and state units once.

## 7. Visual representation

FaSlide combines native scene objects with picture assets. See [API Reference](api.md#8-pictures-and-equations) for exact picture fields and supported source formats.

| Creative intent | Representation |
|---|---|
| Editable geometry, diagrams, parametric patterns | Shape / Path / Group |
| Structured data and comparisons | Chart / Table |
| Supplied logo, map, illustration, icon set | Picture |
| Detailed vector artwork with an existing SVG source | Picture with SVG |

Native objects keep parts individually editable. Picture assets keep a composed artwork as one scalable unit.

- Use native objects when the parts, data, or behavior are the design.
- Use picture assets when the artwork is the visual unit.
- Use `contain` for screenshots and logos; `cover` for decorative fills.
- Add meaningful `alt` text.
- Use icons as semantic support, not decoration for every bullet.
- Preset shapes export as native `a:prstGeom`; custom paths export as `a:custGeom`.
- Use block `equation(...)` for display math and `inlineMath(...)` inside sentences.
- Inspect complex equations in PowerPoint when they matter.

## 8. Animation

- Animation should explain change or guide attention.
- Attach `animation` inline to eligible nodes or whole native groups.
- Avoid animating layout containers, equations, formula-bearing nodes, or children inside native groups.
- Verify playback in desktop PowerPoint when it matters.

## 9. Delivery review

- Every page makes one truthful point.
- Every number, chart, table, and source is real and labeled.
- Theme handles are explicit where intended.
- Contrast is checked against actual backgrounds.
- Hierarchy is clear at thumbnail size.
- Margins and whitespace are consistent.
- Charts use honest axes and label units.
- Pictures have alt text; fonts and assets live in the deck folder.
- Lists, equations, and animation are intentional.
- Capability and font embedding reports were reviewed; approximations and version requirements are disclosed.
- `faslide build` exits 0 and the PPTX exists.
- State exactly whether desktop PowerPoint inspection occurred.
