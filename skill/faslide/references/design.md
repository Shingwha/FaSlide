# FaSlide Design Guide

Design judgment for decks built with FaSlide. This is the single design reference: direction, style, composition, rhythm, imagery, native graphics, charts and information design, motion, baselines, and the pre-delivery checklist. Technical behavior lives in [api.md](api.md); copyable code lives in [recipes.md](recipes.md).

## 1. Design stance

- **Every page has one visual subject and one reading path.** Decide what registers from across the room (a hero photo, a number, a shape, a map) and what a closer look reveals. If the page has no subject, it is a document, not a slide.
- **Reach beyond the default split.** "Image left / text right", "text top / image bottom", and rows of equal cards are partitions, not compositions. Use them only when the content genuinely is two parallel peers — never because they are the fastest layout to write.
- **Derive the form from the subject.** Let the material's own geometry organize the page: a river bend carries the eye, a timeline becomes the axis, an arch becomes the frame, a funnel becomes the chart. A visual metaphor that comes from the evidence beats decoration.
- **One coherent visual system per deck.** Pick one style (Section 2), one palette, one type pairing, one shape language, one image treatment, and carry them across every page. Vary the view, not the identity.
- **Contrast creates hierarchy.** Scale, weight, color, and space must make the primary claim obvious at thumbnail size. If everything is similar in size and tone, nothing is important.
- **Whitespace is content.** Open space frames a subject and isolates a claim. Do not fill space with boxes, badges, or icons; do not shrink type to fit more cards.
- **Editable by default.** Use native shapes, text, charts, tables, connectors, and clipped pictures. Use a picture asset only when the artwork itself is the unit (photograph, illustration, logo, screenshot).

## 2. Style reference

**The catalog is reference, not a whitelist.** Decide the visual direction freely from the content, audience, and medium first — invent a direction when the material calls for one. Borrow from this list only when it genuinely fits, and never default to these looks, or every deck converges on the same few styles.

In the consultation, offer 2–3 named candidates — from this catalog or invented for the material — each with a one-line impression and why it fits, and mark one as recommended. When you invent a direction, define its shape language, typography, color use, imagery, and texture so it is as concrete and repeatable as a catalog entry.

Choose one style per deck and state it in the theme. Mix at most two, with one clearly dominant. Each style shapes shape language, typography, color use, imagery, and texture — not only the palette.

### 2.1 Corporate / product

- **swiss-minimal** — Grid-locked, sharp, aggressive whitespace, near-zero ornament. Sans-serif headings in tight tracking, one accent color, thin rules, photographs cropped to strict rectangles. Fit: strategy, product, data-led talks.
- **soft-rounded** — Rounded cards, gentle elevation, approachable. Soft radii (16–24), pastel surfaces, friendly sans, one warm accent, rounded photos. Fit: product launches, community, onboarding.
- **glassmorphism** — Translucent panels over gradient light, floating depth. Dark or saturated ground, frosted surfaces (semi-transparent fills + soft glow), light type, restrained blur-like imagery. Fit: premium tech, mobile, AI products.
- **dark-tech** — Dark canvas, glow accents, geometric precision. Near-black ground, neon accent used sparingly, monospace labels, thin strokes, radial glows behind focal objects. Fit: engineering, security, developer tools.
- **blueprint** — Schematic line work on dark or tinted paper, annotated, isometric. Thin white/cyan strokes, grids, measurement ticks, callout labels, monospace. Fit: architecture, systems, process deep-dives.

### 2.2 Editorial / publication

- **editorial** — Magazine hierarchy, rules and columns, serif/sans interplay. Large serif headline, small caps labels, hairline rules, asymmetric columns, generous margins, duotone or muted photos. Fit: culture, research, long-form argument.
- **photo-editorial** — Full-bleed photography dominates, text points and captions. One large photo per page, type placed in calm regions, thin captions, minimal chrome. Fit: travel, brand stories, case studies.
- **data-journalism** — Multi-column micro-charts, sidebars, source lines, dense but ordered. Small multiples, annotated charts, compact tables, one strong headline claim. Fit: reports, investigations, market reviews.
- **brutalist** — Newsprint density, ruled boxes, raw structure, flat. Heavy black type, visible grid lines, no shadows, high-contrast blocks, unadorned tables. Fit: manifestos, culture commentary, bold statements.

### 2.3 Expressive / print

- **memphis** — Clashing color blocks, geometric confetti, bold outlines. Playful primaries, thick dark strokes, squiggles and dots, tilted shapes, flat fills. Fit: creative pitches, events, youth brands.
- **zine** — Riso misregistration, halftone, limited palette, print grit. Two-ink palette, offset layers, cut-out photos, hand labels, imperfect alignment. Fit: indie projects, music, community zines.
- **vintage-poster** — Mid-century flat blocks, halftone, retro-geometric warmth. Muted warm palette, bold condensed type, simple silhouettes, paper texture. Fit: heritage, anniversaries, retrospectives.
- **paper-cut** — Layered cut-paper sheets with soft inter-layer shadow. Stacked shapes in 3–5 tones, rounded contours, drop shadows between layers, organic edges. Fit: education, storytelling, friendly explainers.

### 2.4 Hand-drawn / brush

- **sketch-notes** — Warm paper, doodle line work, soft pastel blocks. Handwritten-feel headings, wobbly underlines, sticky-note blocks, simple icons. Fit: workshops, teaching, brainstorming summaries.
- **ink-notes** — Pale field, black hand-ink, sparse semantic accent. Brush-like strokes, one red seal accent, generous emptiness, vertical rhythm. Fit: humanities, reflections, concept notes.
- **chalkboard** — Dark slate, chalk strokes, powdery pastel accents. Textured dark ground, rough white strokes, colored chalk highlights. Fit: classrooms, tutorials, playful explainers.
- **ink-wash** — Rice-paper whitespace, brush marks, seal accent, stillness. Washes of gray-green, soft edges, minimal type, one vermilion accent. Fit: heritage, art, tea/landscape themes.

### 2.5 Specialty

- **pixel-art** — Strict pixel grid, blocky forms, limited palette, flat. Chunky pixels, hard edges, retro palette, pixel icons, game-UI framing. Fit: games, retro tech, playful launches.

## 3. Composition patterns

Patterns are starting points, not a menu. Combine them; break them when the content calls for it. Every page must still name its subject and its reading path.

### 3.1 Image-led

- **Full-bleed title field** — One canvas-filling photo with the title set directly over a quiet region; no card, no border. Add a translucent gradient scrim only where type needs contrast.
- **Edge bleed** — Let a full-height subject run off one or two canvas edges, cutting the page asymmetrically; place copy in the remaining calm field.
- **Sculptural aperture** — Reveal the photo through a circle, ellipse, preset shape (`clip`), or custom path. The opening is the composition; the frame carries meaning.
- **Multi-window reveal** — One source image seen through 2–4 detached clipped windows (reuse the same `src`, different `clip` + crop). Keep the subject whole across gaps.
- **Diagonal / slanted split** — An angled boundary between image and content that supports reading direction. Use a `path` clip or a slanted shape edge.
- **Overview → detail** — Show the whole image on one side and a second, tighter crop of the same source as a detail lens, linked by a leader or callout.

### 3.2 Subject as geometry

- **Subject as axis** — A timeline, road, river, or pipeline drawn as a native path; events, captions, and nodes attach along it.
- **Center stage** — A hero object or diagram at center; leaders and labels radiate outward to both flanks.
- **Arc / fan row** — Cards or photos arrayed along an arc or fan (see `recipes.md` §7); center items larger, outer items tilted or smaller.
- **Photo wall / curved lattice** — A row or grid of clipped photos sharing one contour or curve; gutters even; every cell stays an independent clipped picture.
- **Asymmetric collage** — One dominant image balanced by two or three smaller peers with consistent gaps; never equal-weight grid.
- **Mosaic with text cell** — A tiled field of images with one cell reserved for the headline or key number.

### 3.3 Evidence and comparison

- **Diptych** — Two images sharing one argument, aligned to a common horizon or eye line; label each state explicitly.
- **Before / after** — Twin frames with explicit state labels and one shared scale; highlight the changed region.
- **Small multiples** — Identical frames and caption grammar for peer comparison; vary the data, not the frame.
- **Annotated evidence** — A photo or chart as the base with native callouts, pins, and leader lines pointing to specific regions.
- **Dense synthesis** — A high-density native chart, borderless table, or annotated map carries the page; keep chrome quiet.
- **Monumental number** — One oversized numeral or short claim with deliberate emptiness around it; move the breakdown to a neighbouring page or notes.

### 3.4 Transitions and pace

- **Dramatic pivot** — Change ground polarity (dark page mid-deck) or go full-bleed atmospheric at a reversal or reveal; carry identity through type and accents.
- **Section divider** — A full-bleed image, oversized numeral, or sculptural cutout marks a chapter; do not reuse the cover layout.
- **Quiet breathing page** — A single quotation, claim, or image with generous space; low cognitive load between dense pages.
- **Closing call** — End on the decision, ask, or takeaway. Never "Thank you" alone and never a cover reprise.

## 4. Rhythm and narrative

### 4.1 Page rhythm

Tag every page before authoring: `anchor` (cover, section, TOC, closing), `dense` (synthesis, data, reference), or `breathing` (single-focus pause). Rhythm is a bias, not a quota — never add filler pages to manufacture pauses.

- **Whole-deck check** — After the roster is set, look at the sequence: no more than two dense pages in a row without a visual reset; vary focal points and reading paths between adjacent pages; keep a shared axis only where comparison needs it.
- **Cover impact** — The first page must land a concrete hook: a full-bleed photo with monumental type, a sculptural cutout, a sweeping clipped image wall, or an oversized numeral. Avoid timid side-by-side splits and generic card covers.
- **Section dividers** — Reset the scene at chapter changes; use them to introduce a new visual world or tone, not as enlarged titles alone.
- **Cross-slide continuity** — When adjacent pages share a scene or subject, plan the transition: same image pulling into a tighter frame, an overview that zooms into a detail, or a persistent diagram with advancing highlights.
- **Closing** — End on the strongest takeaway or explicit ask; if the deck is a leave-behind, make the final page scannable on its own.

### 4.2 Narrative skeletons

Pick one per deck; it shapes page order and title voice, not visuals.

- **Pyramid (conclusion first)** — Lead with the recommendation, then 2–4 structured arguments with evidence. Titles are claims. Fit: decisions, strategy, board reports.
- **Narrative (story arc)** — Situation → tension → resolution; create suspense and turns, reveal data at the turning point. Fit: pitches, case studies, brand journeys.
- **Instructional (step by step)** — Decompose the concept, then sequence steps with worked examples and checks. Fit: training, tutorials, explainers.
- **Showcase (visual-led impact)** — Big imagery, big numbers, short copy, emotional rhythm; each page is one beat. Fit: launches, reveals, event decks.
- **Briefing (neutral and complete)** — Topic titles, even weight, scannable structure, no thesis. Fit: status updates, research digests, reference packs.

## 5. Images and native graphics

### 5.1 When to use what

| Creative intent | Use |
|---|---|
| Editable geometry, diagrams, parametric patterns, connectors | `shape` / `path` / `presetShape` / `booleanOp` / `connector` |
| Structured data and comparisons | `chart` / `table` |
| Photograph, illustration, logo, screenshot, artwork as a unit | `picture` (with `style.clip` when the frame is not a rectangle) |
| Detailed vector artwork with an existing SVG source | `picture` with SVG |

- Use native objects when the parts, data, or behavior are the design; use picture assets when the artwork is the visual unit.
- Real subjects — people, landmarks, products, artworks — need real photographs or official assets. Never fabricate a real person or product with generated imagery.
- **Agent image capability**: if your environment provides image generation or image search tools, use them to create or source backgrounds, atmosphere, textures, illustrations, and spot imagery; save results under the deck's `assets/` folder and reference them from `picture(...)`. Deterministic processing (crop, blur, duotone, cutout) is outside FaSlide — prepare those assets with your own tools before authoring.
- Decorative backgrounds: prefer a prepared soft texture, blurred photo, or restrained gradient over a flat solid fill when the deck's style calls for atmosphere; keep contrast under text intact.

### 5.2 Shaping pictures

- `style.clip` masks a picture natively: `ellipse`, `roundRect`, any preset shape name, or a custom `path`. The mask and stroke outline share one contour in PowerPoint and the preview.
- Use `objectFit: "cover"` with a mask so the photo fills the contour; use `contain` for logos and screenshots.
- Same source, multiple windows: reuse one `src` across several clipped `picture` nodes (each with its own `clip` and crop) to build panoramas, arches, and photo walls.
- To cut a real hole in a foreground panel, `booleanOp({ op: "subtract", ... })` the opening out of the panel and layer the picture beneath it.
- Always give pictures meaningful `alt` text.

### 5.3 Native graphic vocabulary

- **Boolean shapes** — `booleanOp({ op, shapes })` combines rect / roundRect / ellipse / preset / path shapes into one editable freeform path. Use it for merged blobs, cut-out apertures, interlocking stage shapes, and glyph-like cutouts.
- **Paint** — solid, linear and radial gradients, 54 preset patterns, per-node opacity. Radial gradients suit focal orbs, spotlights, and soft depth; patterns suit texture bands, dividers, and themed surfaces — use sparingly and never behind body copy.
- **Effects** — outer shadow and glow (`style.glow`) for emphasis. One glow per focal object; do not outline everything.
- **Connectors** — `connector()` binds endpoints to top-level preset shapes with `{ node, side }` anchors (defaults `right` → `left`) and keeps lines attached when shapes move in PowerPoint. Use `elbow` for process flows, `curved` for organic links, `straight` for direct pointers; add `startArrow` / `endArrow` on strokes. Connection sites, explicit `site` indices, and fallbacks live in [api.md §10](api.md#10-connectors).
- **Charts and tables** — native and editable; choose the chart by relationship (see `recipes.md` §6). Keep axes honest and label units.
- **Equations** — native OMML; use block `equation(...)` for display math and `inlineMath(...)` inside sentences.

## 6. Preset shapes

Run `faslide shapes list` for the grouped English catalogue (name, purpose, adjustment hints). Prefer a fitting preset over a hand-built rectangle: PowerPoint users get adjustment handles and native editing.

| Need | Shapes to reach for |
|---|---|
| Direction, growth, flow | `rightArrow`, `upArrow`, `chevron`, `circularArrow`, `uturnArrow`, `swooshArrow`, `curvedRightArrow` |
| Sequence stages | `homePlate`, `chevron`, `pentagon`, `hexagon`, `parallelogram` |
| Callouts and annotations | `wedgeRectCallout`, `wedgeRoundRectCallout`, `wedgeEllipseCallout`, `cloudCallout`, `callout1–3` |
| Grouping and emphasis | `bracePair`, `bracketPair`, `leftBrace`, `rightBrace`, `frame`, `halfFrame` |
| Badges and banners | `ribbon`, `ribbon2`, `ellipseRibbon`, `plaque`, `star5`, `irregularSeal1`, `horizontalScroll`, `verticalScroll` |
| Rings and proportions | `blockArc`, `arc`, `donut`, `pie`, `pieWedge`, `chord` |
| Mechanics and metaphor | `gear6`, `gear9`, `lightningBolt`, `funnel`, `cloud`, `teardrop`, `cube`, `can` |
| Flowchart notation | `flowChartProcess`, `flowChartDecision`, `flowChartTerminator`, `flowChartDocument`, `flowChartInputOutput` |
| Corners and frames | `round1Rect`, `round2DiagRect`, `snip1Rect`, `snip2SameRect`, `snipRoundRect` |

- Adjustments are partial overrides; omitted guides inherit the official defaults. Query `shapes list` for which `adj*` knobs each shape exposes.
- Preset shapes can carry text (`textFrame`), fills, strokes, shadows, and glow like any other shape.
- Pictures can use any preset as a `clip` — the same vocabulary unifies shape and image language.

## 7. Charts and information design

- **Relationship first.** Change → line/area; rank/size → bar/column; composition → stacked bar or a few pie/doughnut slices; correlation/distribution → scatter/bubble; step change → waterfall; hierarchy → treemap/sunburst; lookup → table; mechanism → native diagram. Use only chart types the API supports.
- **Action title.** State the finding in the title ("Renewals grew 22%" is an example of a claim, not a neutral label), and let the chart carry the evidence. One chart should make its main relationship clear; a page can still hold multiple related charts, small multiples, or a supporting table when the material calls for it.
- **Reduce visual noise, not evidence.** Remove frames, heavy gridlines, repeated legends, and default color rain. Use direct labels on key points, keep secondary series quieter, and highlight with the accent. Bars and columns start at zero; if a line uses a non-zero axis, label it clearly. Keep the units, periods, and annotations needed to read the evidence.
- **Annotate natively.** There is no separate chart-annotation layer: place text, callouts, and reference lines around the chart inside a Group to form one reading unit. Keep labels, units, and sources close to the mark they explain.
- **Narrative charts.** Sequence background → tension/anomaly → evidence → implication. A findings page can carry several readings with a short explanation of why they matter. Mark illustrative, synthetic, or sampled data; never invent numbers or logos. Every chart states period, unit, and source.
- **Tables are design objects.** Use them when precise lookup or comparison matters; soften borders, right-align numbers, put units in the header, emphasize one row or column, and never paste a screenshot of a table.
- **Dense synthesis is still valid.** A high-density native chart, compact borderless table, or annotated map can carry the page; keep the chrome quiet and let hierarchy do the organizing. Density is not noise when every mark belongs to the reading path.

## 8. Motion and transitions

- Ask what the motion explains: change, order, or attention. If it explains none, remove it. Motion is a second reading path, not decoration.
- On a page, animate the **content relationship**: reveal items in reading order, replace a state, emphasize one change, or move along a process. One dominant motion plus at most two supporting motions per page; use consistent direction and duration for the same role; avoid every element flying in, endless pulses/spins, or random delays.
- Timing guidance (not API defaults): small entrances/emphasis roughly 200–400 ms; main changes roughly 400–700 ms; Morph roughly 800–1600 ms. Pause matters more than speed: show the complete static frame first, then let one beat change one thing so the audience can read. The final static page must make sense without animation.
- **Morph is narrative:** use it when the same subject transforms into a new state or concept, or to carry a thread across a chapter. Keep objects alive across the two slides, keep start and end legible, and let the audience track one change at a time. Morph needs PowerPoint 2019+ with a fade fallback; never make the only explanation depend on it.
- **Transitions carry meaning:** fade = time passing/quiet; push/wipe = movement/direction; cover = turning to the next layer; zoom = entering detail; dissolve = atmosphere/memory; morph = same object evolving. Use them at chapter/scene changes; do not change a flashy transition on every page.
- For leave-behinds, print and PDF, the deck must work without animation. Check that nothing important is hidden in an entrance effect. For API fields and supported effects, see [api.md §11](api.md#11-presentation-slides-animation-and-transitions).

## 9. Baselines

- **Contrast** — Body text at least 4.5:1 against the actual ground; never rely on color alone for critical meaning. Recheck after scrims, gradients, and image crops.
- **Type** — One or two families by role (heading/body, optional mono/emphasis). Titles noticeably larger than body; body large enough for the viewing distance (presentation decks: 16–22 px minimum for body, 28–48 px for titles on a 1280×720 canvas). Use weight, scale, color, and spacing before adding more fonts.
- **Line length** — Keep prose columns to roughly 40–70 characters; break lines at phrase boundaries; avoid orphan words.
- **Ground** — Unless the user asks for it, avoid pale-yellow, cream, or paper-toned warm backgrounds (for example `#F4F1EA`, beige, ivory). Derive the ground from the content or brand: white, a cool neutral, a dark ground, or a saturated brand color.
- **Color** — One dominant ground, one primary, one restrained accent; semantic status colors only for status. Tints of the palette are fine; avoid unrelated hues.
- **Spacing** — Reuse a small set of margins and gutters; align peer edges and baselines; keep related items closer than unrelated ones.
- **Whitespace** — When a page feels crowded, split it or move detail to speaker notes rather than shrinking type.

## 10. Pre-delivery checklist

After the whole deck is authored, run `faslide build`, then `faslide render`, and inspect **every page PNG in order**. Fix and re-render only the changed pages (`--pages`) until clean.

Use the checklist below as prompts for human judgment, not as a scoring rubric, a list of automatic failures, or composition quotas.

1. **Subject and path** — Every page has an obvious focal subject and a reading path that leads through the claim. Watch for pages that fall back to a default split or an equal-card grid without a reason.
2. **Variety** — Adjacent pages differ in composition and focal point; the cover lands a hook; section pages reset the scene; the closing states the takeaway.
3. **Identity** — One style, one palette, one type pairing, one shape language across all pages; accents used sparingly and consistently.
4. **Imagery** — Real subjects use real assets; images are clipped/shaped intentionally, not boxed by default; `alt` text present; contrast over images verified.
5. **Native quality** — Presets, connectors, boolean paths, gradients/patterns/glow, charts, and tables are used where they serve the content; no hand-drawn stand-ins for presets. Charts use a fitting type and tables remain readable.
6. **Truth** — Every number, label, unit, period, and source is real and consistent; no invented data or logos. Chart axes and scales are honest.
7. **Legibility** — No overflow, no clipped text, no colliding labels; hierarchy clear at thumbnail size; charts and tables readable; contrast checked on the rendered PNGs.
8. **Deliverables** — `faslide build` exits 0 and the PPTX exists; state which pages were inspected and any approximations. `render` reports `PREVIEW_APPROXIMATION` for pages whose glow or pattern fills the preview approximates; PowerPoint is the reference for those effects.
9. **Motion** — Every animation explains order, change, or attention; at most one dominant motion per page; the final static page is complete; Morph or effects have a target-version and fallback note when relevant.
