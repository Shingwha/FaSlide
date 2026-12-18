# Project-Local Function Components

FaSlide has no component runtime or bundled component package. A component is an ordinary TypeScript function that accepts props and returns authoring nodes.

```ts
import type { AuthorChildren, AuthorNode, Component } from "@faslide/sdk";

const Badge: Component<{ label: string }> = ({ label }) =>
  text({ box: [0, 0, 160, 32], text: label, style: theme.textStyles.caption });

function Frame({ children }: { children: AuthorChildren }): AuthorChildren {
  return [Header(), children, false, [null, undefined]];
}
```

## Children rules

- `Slide`, `Group`, and `Container` accept `AuthorChildren`.
- The compiler flattens arrays depth-first from left to right.
- `false`, `null`, and `undefined` omit items.
- Other truthy values diagnose `DOC_INVALID` with the original path.
- A returned array is inline composition. Use `group(...)` only when a native PowerPoint group is intended.

## Identity and animation

- IDs are assigned after flattening.
- Repeated calls without explicit IDs are safe.
- Explicit duplicate IDs diagnose `DOC_DUPLICATE_ID`.
- Inline `animation` works on eligible nodes and native groups.
- Layout containers, equations, formula-bearing nodes, and children inside native groups cannot be individual animation targets.

## Example

```ts
import {
  Theme, Presentation, Section, Slide,
  text, paragraph, roundRect, container,
  type AuthorChildren, type AuthorNode, type BoxInput,
} from "@faslide/sdk";

const theme = Theme({
  colors: {
    background: "#0B1220",
    surface: "#142033",
    text: "#EAF1F8",
    muted: "#A8B7C8",
    primary: "#48C7B5",
    border: "#31465F",
  },
  fonts: { heading: "MiSans", body: "MiSans" },
  textStyles: {
    heading: { fontFamily: "heading", fontSize: 44, lineHeight: 1.15, color: "text" },
    metric: { fontFamily: "heading", fontSize: 50, lineHeight: 1.05, color: "text" },
    caption: { fontFamily: "body", fontSize: 16, lineHeight: 1.45, color: "muted" },
  },
  shapeStyles: {
    card: {
      fill: "surface",
      stroke: { color: "border", width: 1 },
      borderRadius: 20,
      padding: 24,
    },
  },
});

interface StatCardProps {
  box: BoxInput;
  label: string;
  value: string;
}

function StatCard({ box, label, value }: StatCardProps): AuthorNode {
  return roundRect({
    box,
    style: theme.shapeStyles.card,
    textFrame: {
      text: [
        paragraph({ parts: [label], style: theme.textStyles.caption }),
        paragraph({ parts: [value], style: theme.textStyles.metric }),
      ],
    },
  });
}

const slide = Slide({
  id: "overview",
  children: [
    text({ box: [72, 76, 980, 62], text: "Growth is efficient", style: theme.textStyles.heading }),
    container({
      frame: [72, 246, 1136, 168],
      display: "grid",
      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
      gap: 24,
      children: [
        StatCard({ box: [0, 0, 360, 168], label: "Gross margin", value: "42.6%" }),
        StatCard({ box: [0, 0, 360, 168], label: "Active teams", value: "1,284" }),
        StatCard({ box: [0, 0, 360, 168], label: "Payback", value: "7.4 mo" }),
      ],
    }),
  ],
});

export default Presentation({
  title: "Operating Review",
  theme,
  sections: [Section({ slides: [slide] })],
});
```

## Practical guidance

- Pass data and meaningful visual props explicitly.
- Defaults may close over the imported theme.
- Keep repeated anatomy inside the function.
- Return `group(...)` when pieces should move or animate as one native object.
- Use normal TypeScript modules for sharing; each build re-evaluates the module graph.
