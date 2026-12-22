# FaSlide Recipes

Task-oriented, copyable examples. Exact types and semantics live in [api.md](api.md).

## 1. Minimal deck

A complete single-file Deck:

```ts
import {
  Theme, Presentation, Section, Slide,
  text, roundRect, container,
} from "@faslide/sdk";

const theme = Theme({
  id: "minimal",
  colors: {
    background: "#F7F3EB",
    surface: "#FFFFFF",
    text: "#1E2A2E",
    muted: "#647078",
    primary: "#0C615F",
    onPrimary: "#FFFFFF",
    accent: "#D05B3D",
    border: "#DED6C8",
    soft: "#EEF3F0",
  },
  fonts: { heading: "Source Han Serif CN", body: "MiSans" },
  textStyles: {
    title: { fontFamily: "heading", fontSize: 48, lineHeight: 1.1, color: "text" },
    body: { fontFamily: "body", fontSize: 20, lineHeight: 1.5, color: "text" },
    small: { fontFamily: "body", fontSize: 14, lineHeight: 1.45, color: "muted" },
    metric: { fontFamily: "heading", fontSize: 44, lineHeight: 1.05, color: "primary" },
  },
  shapeStyles: {
    card: {
      fill: "surface",
      stroke: { color: "border", width: 1 },
      boxShadow: "soft",
      borderRadius: 18,
      padding: 22,
    },
  },
  tableStyles: {
    report: {
      header: { fill: "primary", text: { fontFamily: "body", fontSize: 14, color: "onPrimary" } },
      body: { fill: "surface", text: { fontFamily: "body", fontSize: 14, color: "text" }, stripeFill: "soft", stripeRows: true },
      border: { color: "border", width: 1 },
      padding: { top: 10, right: 14, bottom: 10, left: 14 },
    },
  },
  chartStyles: {
    brand: {
      palette: ["#0C615F", "#D05B3D", "#D9A441", "#52796F"],
      fontFamily: "body",
      title: { fontSize: 18, color: "text" },
      label: { fontSize: 12, color: "muted" },
      axis: { fontSize: 11, color: "muted" },
      legend: { fontSize: 12, color: "text" },
      grid: { color: "border" },
    },
  },
});

export default Presentation({
  title: "Minimal Deck",
  theme,
  sections: [Section({
    slides: [Slide({
      id: "cover",
      children: [
        text({ frame: [72, 80, 1100, 90], text: "Minimal Deck", style: theme.textStyles.title }),
        roundRect({
          frame: [72, 220, 520, 180],
          style: theme.shapeStyles.card,
          textFrame: { text: "Native editable text", style: theme.textStyles.body, verticalAnchor: "middle" },
        }),
        container({
          frame: [72, 440, 1100, 100],
          display: "flex",
          flexDirection: "row",
          gap: 18,
          children: [
            text({ size: { width: 520, height: 60 }, text: "Left", style: theme.textStyles.body }),
            text({ size: { width: 520, height: 60 }, text: "Right", style: theme.textStyles.body }),
          ],
        }),
      ],
    })],
  })],
});
```

## 2. Text + shape

Put text inside a shape with `textFrame`. Use `padding`, `textAlign`, and `verticalAnchor` together.

```ts
import { roundRect } from "@faslide/sdk";
import theme from "./theme";

roundRect({
  frame: [88, 160, 520, 220],
  style: {
    base: theme.shapeStyles.card,
    fill: theme.colors.primary,
    borderRadius: 24,
    padding: 28,
  },
  textFrame: {
    text: "Ready to ship",
    style: { base: theme.textStyles.body, color: theme.colors.onPrimary, fontSize: 28 },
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
  style: { fill: theme.colors.text, borderRadius: 18, padding: 24 },
  textFrame: { text: "Dark card", style: { color: theme.colors.surface }, verticalAnchor: "middle" },
});

// Pill
roundRect({
  frame: [88, 160, 320, 64],
  style: { fill: theme.colors.primary, borderRadius: 999, padding: 12 },
  textFrame: { text: "Schema-first", style: { color: theme.colors.onPrimary }, textAlign: "center", verticalAnchor: "middle" },
});

// Outline card
roundRect({
  frame: [88, 160, 520, 220],
  style: { fill: "none", stroke: { color: theme.colors.primary, width: 2 }, borderRadius: 18, padding: 24 },
  textFrame: { text: "Editable", style: { color: theme.colors.primary }, verticalAnchor: "middle" },
});
```

## 3. Inline text styles

Mix normal text, color, italic, underline, strike, bold, size, tracking, and a different font in one paragraph.

```ts
import { paragraph, span, text } from "@faslide/sdk";
import theme from "./theme";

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
    style: { base: theme.textStyles.body, fontSize: 28, lineHeight: 1.6 },
  })],
});
```

Native list:

```ts
text({
  frame: [88, 160, 900, 320],
  text: [
    paragraph({ parts: ["第一项"], list: { type: "number" }, style: theme.textStyles.body }),
    paragraph({ parts: ["第二项"], list: { type: "number" }, style: theme.textStyles.body }),
    paragraph({ parts: ["子级说明"], list: { type: "bullet", level: 1 }, style: theme.textStyles.body }),
    paragraph({ parts: ["从 3 重新开始"], list: { type: "number", start: 3 }, style: theme.textStyles.body }),
  ],
});
```

## 4. Tables

Basic table with a theme style:

```ts
import { cell, table } from "@faslide/sdk";
import theme from "./theme";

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
    [cell({ text: "季度指标", colSpan: 4, style: { fontSize: 20, color: theme.colors.onPrimary } })],
    [cell({ text: "指标" }), cell({ text: "Q1" }), cell({ text: "Q2" }), cell({ text: "Q3" })],
    [cell({ text: "收入" }), cell({ text: "12" }), cell({ text: "18", style: { color: theme.colors.accent, fontStyle: "italic" }, fill: theme.colors.soft }), cell({ text: "22" })],
    [cell({ text: "备注" }), cell({ text: "预算内", colSpan: 3, borders: { top: "none", bottom: "none" }, padding: { top: 14, right: 18, bottom: 14, left: 18 } })],
  ],
});
```

## 5. Charts

Column chart with a theme chart style:

```ts
import { chart } from "@faslide/sdk";
import theme from "./theme";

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
  pointColors: [theme.colors.primary, theme.colors.accent, theme.colors.blue, theme.colors.violet],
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
import theme from "./theme";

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

## 6. Layout + functions

Flex row and Grid:

Use `frame` for the Container itself and `size` for its direct children. Container children cannot use `frame`; Group children use local `frame` instead.

```ts
import { container, roundRect, text } from "@faslide/sdk";
import theme from "./theme";

container({
  frame: [88, 180, 1100, 180],
  display: "flex",
  flexDirection: "row",
  gap: 20,
  alignItems: "stretch",
  children: [
    roundRect({ size: { width: 350, height: 180 }, style: theme.shapeStyles.card, textFrame: { text: "A" } }),
    roundRect({ size: { width: 350, height: 180 }, style: theme.shapeStyles.card, textFrame: { text: "B" } }),
    roundRect({ size: { width: 350, height: 180 }, style: theme.shapeStyles.card, textFrame: { text: "C" } }),
  ],
});

container({
  frame: [88, 400, 1100, 220],
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 20,
  children: [
    text({ size: { width: 520, height: 100 }, text: "Grid A", style: theme.textStyles.body }),
    text({ size: { width: 520, height: 100 }, text: "Grid B", style: theme.textStyles.body }),
  ],
});
```

Reusable visual function:

```ts
import { container, roundRect, text, type AuthorNode } from "@faslide/sdk";
import theme from "./theme";

function Card({ label, value }: { label: string; value: string }): AuthorNode {
  return roundRect({
    size: { width: 340, height: 180 },
    style: theme.shapeStyles.card,
    textFrame: {
      text: [
        paragraph({ parts: [label], style: theme.textStyles.small }),
        paragraph({ parts: [value], style: theme.textStyles.metric }),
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
import { path, type AuthorChildren, type PathCommand } from "@faslide/sdk";
import theme from "./theme";

export function radialPetals(count = 24, radius = 180): AuthorChildren {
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
import { Slide, cell, table, text, type AuthorNode } from "@faslide/sdk";
import theme from "./theme";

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
  return Slide({
    id: "results",
    children: [
      text({ frame: [88, 80, 1000, 70], text: "Results", style: theme.textStyles.title }),
      rowsToCells(rows),
    ],
  });
}
```

Conditional content uses normal TypeScript. Falsy returned items are omitted:

```ts
Slide({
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
import theme from "./theme";

group({
  frame: [300, 200, 360, 180],
  children: [
    roundRect({ frame: [0, 0, 360, 180], style: theme.shapeStyles.card }),
    text({ frame: [24, 24, 312, 60], text: "Group card", style: theme.textStyles.body }),
  ],
});
```

## 7. Animation

```ts
import { rect, roundRect, text } from "@faslide/sdk";
import theme from "./theme";

rect({
  frame: [88, 180, 120, 120],
  style: { fill: theme.colors.primary },
  animation: { effect: "fadeIn", duration: 400 },
});

roundRect({
  frame: [240, 180, 320, 120],
  style: theme.shapeStyles.card,
  textFrame: { text: "Fly in", style: theme.textStyles.body },
  animation: { effect: "flyIn", from: "bottom", duration: 500, delay: 100 },
});

text({
  frame: [88, 340, 600, 80],
  text: "Fade text",
  style: theme.textStyles.body,
  animation: { effect: "fadeIn", start: "withPrevious", duration: 300 },
});
```

Instant effects do not accept `duration`:

```ts
rect({
  frame: [88, 180, 120, 120],
  style: { fill: theme.colors.primary },
  animation: { effect: "appear" },
});

rect({
  frame: [240, 180, 120, 120],
  style: { fill: theme.colors.accent },
  animation: { effect: "disappear", delay: 200 },
});
```

Motion paths use logical pixel offsets:

```ts
ellipse({
  frame: [88, 360, 96, 96],
  style: { fill: theme.colors.blue, stroke: "none" },
  animation: {
    effect: "motionPath",
    path: { segments: [{ type: "L", x: 320, y: 0 }] },
    duration: 1200,
  },
});
```

## 8. Common errors

| Error | Typical fix |
|---|---|
| `UNKNOWN_OPTION: stroke` on a line | Use `style: { stroke: ... }` |
| `GROUP_COORDINATE_INVALID` | Group children must use non-negative local coordinates |
| `FONT_MISSING` | Run `faslide fonts fetch "<exact family>"` |
| `FONT_MISSING_GLYPH` | Choose a font that contains the characters |
| `LAYOUT_OVERFLOW` | Warning only; review the layout, increase the frame, reduce font size, or shorten text |
| `THEME_REFERENCE_FOREIGN` | Use a handle from the same theme |
| `DOC_MISSING_FRAME` | Add `frame` on Slides or in Groups; use `size` in Containers |
| `OUTPUT_WRITE_FAILED` | Close the PPTX in PowerPoint or check output permissions, then retry |
| `OPACITY_UNSUPPORTED` | Remove opacity from tables, charts, or unsupported groups |
| `CHART_INVALID_DATA` | Check category/XY lengths, finite values, and `pointColors` length |
| `CAPABILITY_APPROXIMATION` | Review the capability report; the feature uses a documented approximation |
| `CAPABILITY_VERSION` | Use a target version that supports the feature, such as modern PowerPoint for ChartEx |
| `MOTION_PARAM_INVALID` | Remove `duration` from instant effects or use the documented parameter range |
