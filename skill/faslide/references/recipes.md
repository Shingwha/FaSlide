# FaSlide Recipes

Task-oriented, copyable examples. Exact types and semantics live in [api.md](api.md).

## 1. Minimal deck

`theme.ts` defines one palette, one type system, and named styles; `deck.ts` holds metadata, sections and page order. Later recipes import `theme` from `./theme`.

```ts
// theme.ts
import { defineTheme } from "@faslide/sdk";

export const palette = {
  background: "#F6F7F9", surface: "#FFFFFF", text: "#14213D", muted: "#5B6770",
  primary: "#1758C7", onPrimary: "#FFFFFF", accent: "#B3462F", onAccent: "#FFFFFF",
  border: "#D8DEE8", soft: "#EEF3FA", positive: "#15803D", gold: "#B98900", teal: "#0F766E",
} as const;

export const theme = defineTheme({
  id: "starter",
  colors: palette,
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
  textStyles: {
    title: { fontFamily: "heading", fontSize: 56, fontWeight: "bold", lineHeight: 1.12, color: "text" },
    h2: { fontFamily: "heading", fontSize: 34, fontWeight: "bold", lineHeight: 1.25, color: "text" },
    body: { fontFamily: "body", fontSize: 20, lineHeight: 1.6, color: "text" },
    small: { fontFamily: "body", fontSize: 15, lineHeight: 1.5, color: "muted" },
    caption: { fontFamily: "body", fontSize: 13, lineHeight: 1.45, color: "muted" },
    label: { fontFamily: "body", fontSize: 12, fontWeight: "bold", letterSpacing: 1.4, lineHeight: 1.35, color: "muted" },
    metric: { fontFamily: "heading", fontSize: 52, lineHeight: 1.05, color: "primary" },
    quote: { base: "body", fontSize: 26, lineHeight: 1.55 },
    code: { fontFamily: "body", fontSize: 13, lineHeight: 1.4, color: "muted" },
  },
  shapeStyles: {
    card: { fill: "surface", stroke: { color: "border", width: 1 }, boxShadow: "soft", borderRadius: 18 },
    panel: { fill: "soft", borderRadius: 12 },
  },
  tableStyles: {
    report: {
      header: { fill: "primary", textStyle: { fontFamily: "body", fontSize: 14, fontWeight: "bold", color: "onPrimary" } },
      body: { fill: "surface", textStyle: { fontFamily: "body", fontSize: 14, color: "text" }, stripeFill: "soft", stripeRows: true },
      border: { color: "border", width: 1 },
      padding: { top: 10, right: 14, bottom: 10, left: 14 },
    },
  },
  chartStyles: {
    brand: {
      palette: ["primary", "accent", "gold", "teal"],
      fontFamily: "body",
      title: { fontSize: 18, color: "text" },
      label: { fontSize: 12, color: "text" },
      axis: { fontSize: 11, color: "muted" },
      legend: { fontSize: 12, color: "text" },
      grid: { color: "border" },
    },
  },
  chartPalettes: { categorical: ["primary", "accent", "gold", "teal"] },
});
```

```ts
// deck.ts
import { definePresentation, defineSection, defineSlide, text, roundRect } from "@faslide/sdk";
import { theme } from "./theme";

export default definePresentation({
  title: "Launch Review",
  author: "Product Strategy",
  language: "en-US",
  theme,
  sections: [defineSection({
    id: "review",
    slides: [defineSlide({
      id: "cover",
      notes: "Open with the decision this review must unlock.",
      children: [
        text({ frame: [88, 120, 1000, 150], text: "Launch Review", textStyle: theme.textStyles.title, verticalAnchor: "middle" }),
        text({ frame: [88, 286, 900, 80], text: "Ready to ship", textStyle: theme.textStyles.body, style: { fill: theme.colors.soft, borderRadius: 12 }, padding: 16 }),
        roundRect({ frame: [88, 400, 420, 150], style: theme.shapeStyles.card, textFrame: { text: "One clear takeaway", textStyle: theme.textStyles.body, padding: 24, verticalAnchor: "middle" } }),
      ],
    })] })],
});
```

Check, build, and render with `faslide check <deck-folder>`, `faslide build <deck-folder>`, and `faslide render <deck-folder>`; see [SKILL.md](../SKILL.md) for the workflow.

## 2. Text + shape

Put text inside a shape with `textFrame`. Use `textFrame.padding`, `textAlign`, and `verticalAnchor` together.

```ts
import { roundRect } from "@faslide/sdk";
import { theme } from "./theme";

roundRect({
  frame: [88, 160, 520, 220],
  style: {
    base: theme.shapeStyles.card,
    fill: theme.colors.primary,
    borderRadius: 24,
  },
  textFrame: {
    text: "Ready to ship",
    textStyle: { base: theme.textStyles.body, color: theme.colors.onPrimary, fontSize: 28 },
    padding: 28,
    textAlign: "center",
    verticalAnchor: "middle",
  },
});
```

Useful variants:

```ts
// Dark card
roundRect({
  frame: [88, 160, 520, 220],
  style: { fill: theme.colors.text, borderRadius: 18 },
  textFrame: { text: "Dark card", textStyle: { color: theme.colors.surface }, padding: 24, verticalAnchor: "middle" },
});

// Pill
roundRect({
  frame: [88, 160, 320, 64],
  style: { fill: theme.colors.primary, borderRadius: 999 },
  textFrame: { text: "Schema-first", textStyle: { color: theme.colors.onPrimary }, padding: 12, textAlign: "center", verticalAnchor: "middle" },
});

// Outline card
roundRect({
  frame: [88, 160, 520, 220],
  style: { fill: "none", stroke: { color: theme.colors.primary, width: 2 }, borderRadius: 18 },
  textFrame: { text: "Editable", textStyle: { color: theme.colors.primary }, padding: 24, verticalAnchor: "middle" },
});
```

### Fills and effects

Radial gradients, preset patterns, and glow:

```ts
import { ellipse, rect } from "@faslide/sdk";
import { theme } from "./theme";

ellipse({
  frame: [80, 120, 220, 220],
  style: {
    fill: { kind: "radialGradient", focus: { x: 0.4, y: 0.35 }, stops: [{ position: 0, color: "#FFFFFF" }, { position: 1, color: theme.colors.primary }] },
    glow: { color: "#F59E0B", radius: 18, opacity: 0.8 },
  },
});

rect({
  frame: [360, 120, 260, 160],
  style: { fill: { kind: "pattern", pattern: "pct20", foreground: theme.colors.primary, background: "#FFFFFF" } },
});
```

### Boolean shapes

Combine rect, roundRect, ellipse, preset, or path shapes into one editable freeform path:

```ts
import { booleanOp, rect, ellipse } from "@faslide/sdk";
import { theme } from "./theme";

booleanOp({
  op: "subtract",
  shapes: [rect({ frame: [80, 120, 360, 240] }), ellipse({ frame: [200, 180, 240, 240] })],
  style: { fill: theme.colors.primary },
});
```

### Icons

Use canonical icon names from `faslide icons list`:

```ts
import { libraryIcon } from "@faslide/sdk/icons";
import { theme } from "./theme";

libraryIcon({ icon: "house", frame: [860, 180, 96, 96], style: { stroke: { color: theme.colors.primary, width: 2 } } });
```


## 3. Inline text styles

Mix normal text, color, italic, underline, strike, bold, size, tracking, and a different font in one paragraph.

```ts
import { paragraph, span, text } from "@faslide/sdk";
import { theme } from "./theme";

text({
  frame: [88, 160, 1050, 220],
  text: [paragraph({
    parts: [
      "普通文本 ",
      span("主题色", { color: theme.colors.primary }),
      " + ",
      span("斜体", { fontStyle: "italic" }),
      " + ",
      span("下划线", { textDecoration: "underline" }),
      " + ",
      span("删除线", { textDecoration: "line-through" }),
      span("粗体", { fontWeight: "bold" }),
      span("大字", { fontSize: 36, letterSpacing: 1 }),
      " + ",
      span("衬线字体", { fontFamily: theme.fonts.heading }),
      "。",
    ],
    textStyle: { base: theme.textStyles.body, fontSize: 28, lineHeight: 1.6 },
  })],
});
```

Native list:

```ts
text({
  frame: [88, 160, 900, 320],
  text: [
    paragraph({ parts: ["第一项"], list: { type: "number" }, textStyle: theme.textStyles.body }),
    paragraph({ parts: ["第二项"], list: { type: "number" }, textStyle: theme.textStyles.body }),
    paragraph({ parts: ["子级说明"], list: { type: "bullet", level: 1 }, textStyle: theme.textStyles.body }),
    paragraph({ parts: ["从 3 重新开始"], list: { type: "number", start: 3 }, textStyle: theme.textStyles.body }),
  ],
});
```

Inline math and display equations use native OMML:

```ts
import { equation, inlineMath, paragraph, span, text } from "@faslide/sdk";
import { theme } from "./theme";

text({
  frame: [88, 160, 1050, 160],
  text: [
    paragraph({
      parts: ["In this example, ", span("T(n)"), " satisfies ", inlineMath("T(n)=2T(n-1)+O(1)"), "."],
      textStyle: theme.textStyles.body,
    }),
  ],
});

equation({ frame: [92, 360, 520, 80], latex: "T(n)=2T(n-1)+O(1)", fontSize: 30, color: theme.colors.primary });
```

## 4. Pictures

Native masks for photos — ellipse, rounded rect, any preset shape, or a custom path:

```ts
import { picture, type PictureClip } from "@faslide/sdk";

picture({ src: "assets/hero.jpg", frame: [0, 0, 560, 720], objectFit: "cover", style: { clip: { kind: "preset", name: "plaque" } } });
picture({ src: "assets/hero.jpg", frame: [40, 40, 320, 320], style: { clip: { kind: "ellipse" } } });
picture({ src: "assets/hero.jpg", frame: [400, 40, 320, 320], style: { clip: { kind: "roundRect", radius: 28 } } });
picture({
  src: "assets/hero.jpg", frame: [40, 400, 320, 320],
  style: { clip: { kind: "path", viewBox: { width: 100, height: 100 }, commands: [
    { type: "M", x: 0, y: 0 }, { type: "L", x: 100, y: 0 }, { type: "L", x: 100, y: 60 }, { type: "C", c1x: 60, c1y: 100, c2x: 40, c2y: 60, x: 0, y: 100 }, { type: "Z" },
  ] } },
});

// One source image across detached windows: reuse the same src with different clips.
export function photoWindows(src: string, windows: Array<{ frame: [number, number, number, number]; clip: PictureClip }>) {
  return windows.map(({ frame, clip }) => picture({ src, frame, objectFit: "cover", style: { clip } }));
}
```


## 5. Tables

Basic table with a theme style:

```ts
import { cell, table } from "@faslide/sdk";
import { theme } from "./theme";

table({
  frame: [88, 180, 1000, 300],
  columns: [500, 500],
  style: theme.tableStyles.report,
  rows: [
    [cell({ text: "Metric" }), cell({ text: "Value" })],
    [cell({ text: "Revenue" }), cell({ text: "22" })],
    [cell({ text: "Cost" }), cell({ text: "10" })],
  ],
});
```

Merged cells and patches:

```ts
table({
  frame: [88, 180, 1000, 360],
  columns: [250, 250, 250, 250],
  style: theme.tableStyles.report,
  rows: [
    [cell({ text: "季度指标", colSpan: 4, textStyle: { fontSize: 20, color: theme.colors.onPrimary } })],
    [cell({ text: "指标" }), cell({ text: "Q1" }), cell({ text: "Q2" }), cell({ text: "Q3" })],
    [cell({ text: "收入" }), cell({ text: "12" }), cell({ text: "18", textStyle: { color: theme.colors.accent, fontStyle: "italic" }, fill: theme.colors.soft }), cell({ text: "22" })],
    [cell({ text: "备注" }), cell({ text: "预算内", colSpan: 3, borders: { top: "none", bottom: "none" }, padding: { top: 14, right: 18, bottom: 14, left: 18 } })],
  ],
});
```

## 6. Charts

Column chart with a theme chart style:

```ts
import { chart } from "@faslide/sdk";
import { theme } from "./theme";

chart({
  frame: [88, 180, 620, 320],
  type: "column",
  title: "Revenue",
  categories: ["Q1", "Q2", "Q3"],
  series: [{ name: "Actual", values: [12, 18, 22] }],
  style: {
    base: theme.chartStyles.brand,
    title: { fontSize: 24, color: theme.colors.text },
    label: { fontSize: 12 },
  },
  showDataLabels: true,
});
```

Scatter chart:

```ts
chart({
  frame: [88, 180, 620, 320],
  type: "scatter",
  series: [{ name: "Points", xValues: [1, 2, 3, 4], values: [2, 5, 4, 8] }],
  style: theme.chartStyles.brand,
});
```

Combo chart:

```ts
chart({
  frame: [88, 180, 620, 320],
  type: "combo",
  categories: ["Q1", "Q2", "Q3"],
  series: [
    { name: "Revenue", type: "column", values: [12, 18, 22] },
    { name: "Margin", type: "line", values: [0.2, 0.25, 0.3] },
  ],
  style: theme.chartStyles.brand,
});
```

Circular point colors and expanded chart style:

```ts
chart({
  frame: [88, 180, 620, 320],
  type: "pie",
  categories: ["A", "B", "C", "D"],
  series: [{ name: "Share", values: [35, 25, 22, 18] }],
  pointColors: [theme.colors.primary, theme.colors.accent, theme.colors.gold, theme.colors.teal],
  showDataLabels: true,
  style: {
    base: theme.chartStyles.brand,
    chartArea: { fill: theme.colors.surface, stroke: { color: theme.colors.border, width: 1 } },
    plotArea: { fill: "none" },
    grid: { width: 0.75, dasharray: "dash", visible: true },
    axes: { value: { ticks: "outside", line: { color: theme.colors.muted, width: 1 } } },
    series: { lineWidth: 2.5, dasharray: "sysDot", marker: { symbol: "diamond", size: 7 } },
    dataLabels: { showValue: true, showPercent: false },
  },
});
```

ChartEx hierarchy:

```ts
chart({
  frame: [88, 180, 620, 320],
  type: "treemap",
  nodes: [
    { id: "root", name: "Root", children: [
      { id: "a", name: "Group A", children: [{ id: "a1", name: "A1", value: 30 }] },
      { id: "b", name: "Group B", value: 25 },
    ] },
  ],
  labelContent: "category",
  maxDepth: 3,
  style: theme.chartStyles.brand,
});
```

Reusable chart card:

```ts
import { chart, group, roundRect, type Chart } from "@faslide/sdk";
import { theme } from "./theme";

function ChartCard({ node }: { node: Chart }) {
  return group({
    frame: [88, 180, 620, 320],
    children: [
      roundRect({ frame: [0, 0, 620, 320], style: theme.shapeStyles.card }),
      { ...node, frame: { left: 12, top: 12, width: 596, height: 296 } },
    ],
  });
}

ChartCard({
  node: chart({
    type: "column",
    categories: ["Q1", "Q2", "Q3"],
    series: [{ name: "Actual", values: [12, 18, 22] }],
    style: theme.chartStyles.brand,
  }),
});
```

Chart with native annotation:

```ts
import { chart, group, text } from "@faslide/sdk";
import { theme } from "./theme";

group({
  frame: [88, 150, 720, 380],
  children: [
    text({ frame: [0, 0, 620, 34], text: "示例标题：用结论句代替名词标题", textStyle: { base: theme.textStyles.body, fontSize: 22, fontWeight: "bold" } }),
    chart({
      frame: [0, 48, 620, 280],
      type: "column",
      categories: ["示例 A", "示例 B", "示例 C"],
      series: [{ name: "示例值", values: [12, 18, 22] }],
      style: theme.chartStyles.brand,
      showDataLabels: true,
    }),
    text({ frame: [0, 338, 620, 24], text: "示意数据，非真实业务指标。", textStyle: theme.textStyles.code }),
  ],
});
```

## 7. Layout + functions

Flex row and Grid:

Use `frame` for the Container itself and `size` for its direct children. Container children cannot use `frame`; Group children use local `frame` instead.

```ts
import { container, roundRect, text } from "@faslide/sdk";
import { theme } from "./theme";

container({
  frame: [88, 180, 1100, 180],
  display: "flex",
  flexDirection: "row",
  gap: 20,
  alignItems: "stretch",
  children: [
    roundRect({ size: { width: 350, height: 180 }, style: theme.shapeStyles.card, textFrame: { text: "A", padding: 24 } }),
    roundRect({ size: { width: 350, height: 180 }, style: theme.shapeStyles.card, textFrame: { text: "B", padding: 24 } }),
    roundRect({ size: { width: 350, height: 180 }, style: theme.shapeStyles.card, textFrame: { text: "C", padding: 24 } }),
  ],
});

container({
  frame: [88, 400, 1100, 220],
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 20,
  children: [
    text({ size: { width: 520, height: 100 }, text: "Grid A", textStyle: theme.textStyles.body }),
    text({ size: { width: 520, height: 100 }, text: "Grid B", textStyle: theme.textStyles.body }),
  ],
});
```

Reusable visual function:

```ts
import { container, paragraph, roundRect, text, type AuthorNode } from "@faslide/sdk";
import { theme } from "./theme";

function Card({ label, value }: { label: string; value: string }): AuthorNode {
  return roundRect({
    size: { width: 340, height: 180 },
    style: theme.shapeStyles.card,
    textFrame: {
      padding: 24,
      text: [
        paragraph({ parts: [label], textStyle: theme.textStyles.small }),
        paragraph({ parts: [value], textStyle: theme.textStyles.metric }),
      ],
    },
  });
}

container({
  frame: [88, 180, 1100, 180],
  display: "flex",
  flexDirection: "row",
  gap: 20,
  children: [Card({ label: "Margin", value: "42.6%" }), Card({ label: "Growth", value: "+18%" })],
});
```

Generative visual function:

```ts
import { path, type AuthorChild, type PathCommand } from "@faslide/sdk";
import { theme } from "./theme";

export function radialPetals(count = 24, radius = 180): AuthorChild {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    const tip = { x: 640 + Math.cos(angle) * radius, y: 360 + Math.sin(angle) * radius };
    const control = {
      x: 640 + Math.cos(angle + 0.18) * radius * 0.45,
      y: 360 + Math.sin(angle + 0.18) * radius * 0.45,
    };
    const commands: PathCommand[] = [
      { type: "M", x: 640, y: 360 },
      { type: "Q", cx: control.x, cy: control.y, x: tip.x, y: tip.y },
      { type: "Q", cx: control.x, cy: control.y, x: 640, y: 360 },
      { type: "Z" },
    ];
    return path({
      id: `petal-${index}`,
      frame: [0, 0, 1280, 720],
      viewBox: { width: 1280, height: 720 },
      commands,
      style: {
        fill: { color: theme.colors.primary, opacity: 0.12 },
        stroke: { color: theme.colors.primary, width: 1 },
      },
    });
  });
}
```

Use seeded pseudo-randomness for variation, prefer `path()` for continuous curves, and keep node counts intentional. Visual functions may call other visual functions; page functions may combine them without a component runtime.

Data-driven page function:

```ts
import { defineSlide, cell, table, text, type AuthorNode, type Slide } from "@faslide/sdk";
import { theme } from "./theme";

type Row = { name: string; value: string };

function rowsToCells(rows: readonly Row[]): AuthorNode {
  return table({
    frame: [88, 180, 1000, 320],
    columns: [600, 400],
    style: theme.tableStyles.report,
    rows: rows.map((row) => [cell({ text: row.name }), cell({ text: row.value })]),
  });
}

function resultsSlide(rows: readonly Row[]): Slide {
  return defineSlide({
    id: "results",
    children: [
      text({ frame: [88, 80, 1000, 70], text: "Results", textStyle: theme.textStyles.title }),
      rowsToCells(rows),
    ],
  });
}
```

Conditional content uses normal TypeScript. Falsy returned items are omitted:

```ts
defineSlide({
  id: "review",
  children: [
    summarySlide(data),
    data.showAppendix ? appendixSlide(data) : null,
    data.rows.length > 0 ? resultsSlide(data.rows) : false,
  ],
});
```

Keep visual and page functions synchronous and deterministic. Do not use network requests, `Date.now()`, `Math.random()`, or hidden context inside them. Prepare asynchronous or remote data before authoring, then import the resulting local data.

Native group with local coordinates:

```ts
import { group, roundRect, text } from "@faslide/sdk";
import { theme } from "./theme";

group({
  frame: [300, 200, 360, 180],
  children: [
    roundRect({ frame: [0, 0, 360, 180], style: theme.shapeStyles.card }),
    text({ frame: [24, 24, 312, 60], text: "Group card", textStyle: theme.textStyles.body }),
  ],
});
```

Parametric composition helpers — reusable layout functions are ordinary TS; put them in `ui/` and return plain nodes:

```ts
import { picture, text } from "@faslide/sdk";

export function arcRow(centerX: number, baseY: number, radius: number, items: { src: string; caption: string }[]) {
  return items.map((item, index) => {
    const angle = -Math.PI / 3 + (index / Math.max(1, items.length - 1)) * (Math.PI * 2) / 3;
    const x = centerX + Math.sin(angle) * radius;
    const y = baseY - Math.cos(angle) * radius;
    const frame: [number, number, number, number] = [x - 90, y - 120, 180, 240];
    return [
      picture({ src: item.src, frame, objectFit: "cover", style: { clip: { kind: "roundRect", radius: 18 } } }),
      text({ frame: [x - 90, y + 130, 180, 32], text: item.caption, textAlign: "center" }),
    ];
  });
}
```


## 8. Connectors

Bound flow lines — `side` anchors resolve to native connection sites on top-level shapes (see [api.md §10](api.md#10-connectors) for connection-site order):

```ts
import { connector, ellipse, roundRect } from "@faslide/sdk";
import { theme } from "./theme";

const a = roundRect({ id: "step-a", frame: [80, 160, 200, 96], style: theme.shapeStyles.card, textFrame: { text: "Input", padding: 20 } });
const b = roundRect({ id: "step-b", frame: [520, 320, 200, 96], style: theme.shapeStyles.card, textFrame: { text: "Output", padding: 20 } });
const wire = connector({
  from: { node: "step-a", side: "right" },     // roundRect right = site 3
  to: { node: "step-b", side: "left" },        // roundRect left = site 1
  routing: "elbow",
  endArrow: "triangle",
  style: { stroke: { color: theme.colors.primary, width: 2 } },
});

const oval = ellipse({ id: "oval", frame: [80, 460, 180, 96], style: theme.shapeStyles.card });
// Ellipse has 8 sites (0 top, 1 upper-left, 2 left, 3 lower-left, 4 bottom, 5 lower-right, 6 right, 7 upper-right).
const back = connector({ from: { node: "oval", side: "right" }, to: { node: "step-b", side: "bottom" }, routing: "curved" });
const diagonal = connector({ from: { node: "oval", site: 7 }, to: { node: "step-a", side: "bottom" }, routing: "straight" });

// Free points, no binding:
connector({ from: [120, 600], to: [520, 600] });
```

Use `side` anchors (defaults `right` → `left`) for ordinary flows; use `site` for the extra 45° points on ellipses (1/3/5/7) or a known native index on another preset shape. Bound endpoints stay glued when shapes move in PowerPoint, and elbow/curved geometry is re-routed natively when the layout changes. Non-preset targets (paths, lines, groups, tables, charts, pictures) anchor visually with `CONNECTOR_UNBOUND`.


## 9. Animation and transitions

Effect ids are PowerPoint gallery names; timing options, parameter ranges and target rules live in [api.md §11](api.md#11-presentation-slides-animation-and-transitions). Animation is inline on eligible nodes.

```ts
import { ellipse, rect, roundRect, defineSlide, text } from "@faslide/sdk";
import { theme } from "./theme";

rect({
  frame: [88, 180, 120, 120],
  style: { fill: theme.colors.primary },
  animation: { effect: "fade", duration: 400 }, // Fade (entrance)
});

roundRect({
  frame: [240, 180, 320, 120],
  style: theme.shapeStyles.card,
  textFrame: { text: "Fly in", textStyle: theme.textStyles.body, padding: 20 },
  animation: { effect: "flyIn", from: "bottom", duration: 500, delay: 100 },
});

rect({
  frame: [88, 340, 120, 120],
  style: { fill: theme.colors.accent },
  animation: { effect: "fade", category: "exit", duration: 300, start: "withPrevious" }, // Fade (exit)
});
```

Timing options (`start`, `delay`, `duration`, `repeat`, `autoReverse`, `rewind`, `easing`):

```ts
rect({
  frame: [240, 340, 120, 120],
  style: { fill: theme.colors.primary },
  animation: {
    effect: "spin",
    degrees: 180,
    duration: 600,
    repeat: 2,
    autoReverse: true,
    rewind: true,
    easing: { accel: 0.3, decel: 0.2 },
    start: "withPrevious",
  },
});
```

Emphasis and instant effects:

```ts
rect({ frame: [400, 180, 120, 120], style: { fill: theme.colors.primary }, animation: { effect: "pulse", scale: 1.08, duration: 600 } });
rect({ frame: [560, 180, 120, 120], style: { fill: theme.colors.primary }, animation: { effect: "transparency", transparency: 0.5, autoReverse: true } });
rect({ frame: [720, 180, 120, 120], style: { fill: theme.colors.accent }, animation: { effect: "fillColor", color: theme.colors.primary } });
rect({ frame: [400, 340, 120, 120], style: { fill: theme.colors.primary }, animation: { effect: "appear" } }); // instant: no duration
```

Motion paths: presets expand at compile time; `custom` takes L / C segments in pixel offsets:

```ts
ellipse({
  frame: [88, 480, 96, 96],
  style: { fill: theme.colors.primary, stroke: "none" },
  animation: {
    effect: "motionPath",
    path: { type: "line", direction: "right", distance: 320 },
    duration: 1200,
    easing: { accel: 0.25, decel: 0.25 },
  },
});

ellipse({
  frame: [88, 600, 96, 96],
  style: { fill: theme.colors.accent, stroke: "none" },
  animation: {
    effect: "motionPath",
    path: {
      type: "custom",
      segments: [
        { type: "L", x: 200, y: 0 },
        { type: "C", c1x: 260, c1y: 0, c2x: 300, c2y: -60, x: 320, y: -60 },
      ],
    },
    duration: 1200,
  },
});
```

Slide transitions are objects on `Slide`. `morph` interpolates shapes that share a `!!`-prefixed `name` on adjacent slides (PowerPoint 2019+, older versions fall back to `fade`):

```ts
import { defineSlide, rect, text } from "@faslide/sdk";
import { theme } from "./theme";

defineSlide({
  id: "cover",
  transition: { effect: "fade", duration: 600 },
  children: [text({ frame: [80, 80, 700, 80], text: "Cover", textStyle: theme.textStyles.title })],
});

defineSlide({
  id: "state-b",
  transition: { effect: "morph", duration: 900, advanceAfter: 1200 }, // auto-advances after 1.2s
  children: [
    rect({ id: "core", name: "!!core", frame: [100, 100, 200, 200], style: { fill: theme.colors.primary } }),
  ],
});
```

## 10. Common errors

| Error | Typical fix |
|---|---|
| `UNKNOWN_OPTION: stroke` on a line | Use `style: { stroke: ... }` |
| `VALUE_INVALID` | Check the `received` and `expected` fields and correct the value |
| `GROUP_COORDINATE_INVALID` | Group children must use non-negative local coordinates |
| `FONT_MISSING` | Run `faslide fonts fetch "<exact family>"` |
| `FONT_MISSING_GLYPH` | Choose a font that contains the characters |
| `LAYOUT_OVERFLOW` | Warning only; review the layout, increase the frame, split the content, or move detail to notes |
| `THEME_REFERENCE_FOREIGN` | Use a handle from the same theme |
| `DOC_MISSING_FRAME` | Add `frame` on positioned nodes and inside Groups; use `size` for direct `container` children |
| `OUTPUT_WRITE_FAILED` | Close the PPTX in PowerPoint or check output permissions, then retry |
| `OPACITY_UNSUPPORTED` | Remove opacity from tables, charts, or unsupported groups |
| `CHART_INVALID_DATA` | Check category/XY lengths, finite values, and `pointColors` length |
| `CAPABILITY_APPROXIMATION` | Review the diagnostic; the feature uses a documented approximation |
| `CAPABILITY_VERSION` | Use a target version that supports the feature, such as modern PowerPoint for ChartEx |
| `MOTION_PARAM_INVALID` | Remove `duration` from instant effects or use the documented parameter range |
| `CONNECTOR_ANCHOR` | The connector references a node id that is missing on the same slide |
| `CONNECTOR_UNBOUND` | Warning only; bind to a top-level rect, roundRect, ellipse, or preset shape, or pass a valid `site` |
| `PREVIEW_APPROXIMATION` | Warning (render only): inspect the PNG for chart/ChartEx layout, equation, pattern, glow, or radial-gradient approximations; the PPTX is the reference |

For the full list, see [api.md §12](api.md#12-build-diagnostics-and-preview-fidelity).
