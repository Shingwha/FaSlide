# Project-Local Function Components

FaSlide has no component runtime or bundled component package. A component is an ordinary TypeScript function that accepts props and returns author nodes. It can live beside pages in `components/`, import the deck theme, call other functions, and return arrays at any depth.

```ts
import type { AuthorChildren, AuthorNode, Component } from "@faslide/sdk";

type BadgeProps = { label: string };
const Badge: Component<BadgeProps> = ({ label }) => text({ box: [0, 0, 160, 32], text: label, style: theme.textStyles.caption });

function Frame({ children }: { children: AuthorChildren }): AuthorChildren {
  return [Header(), children, false, [null, undefined]];
}
```

`Component<Props>` is a type alias for `(props: Props) => AuthorChildren`. SDK builders only construct plain values. The compiler flattens children recursively in order and treats the returned nodes as if they were written inline.

## 1. Children rules

- `slide.children`, `group.children`, `stack.children`, `row.children`, and `grid.children` accept `AuthorChildren`: a node, `false`, `null`, `undefined`, or nested arrays of those.
- The compiler flattens depth-first from left to right. `false`, `null`, and `undefined` omit an item, which makes conditional UI direct. Empty arrays contribute nothing.
- Other truthy values or plain objects that are not SDK constructor results diagnose `DOC_INVALID` with the original child path. Return nodes from `text`, `rect`, `roundRect`, `chart`, `table`, and the other SDK constructors.
- A returned array is inline composition. It does not create a new Scene node type or a PowerPoint group. Return `group({ children })` explicitly when one native selectable group is desired.
- The function runs once while the author module is evaluated. There are no hooks, state, registration, or hidden theme context. Pass styles or data through props, or reference the normal imported theme and helper values.

## 2. Identity and motion

IDs are assigned by the compiler after flattening. On each page, every node without an explicit `id` receives a deterministic preorder ID such as `overview:n0`, `overview:n1`, including layout containers and children of native groups. Explicit IDs are preserved.

- Calling the same function repeatedly without IDs is safe: each returned node receives its own generated ID.
- Two explicit IDs that collide on the same page diagnose `DOC_DUPLICATE_ID`. Keep IDs unique when a component accepts an `id` prop, or forward `undefined` so the compiler assigns one.
- `motion` specified by a returned node is treated exactly like motion written at the page level. It works on eligible visual nodes and groups. Native group children, formula-bearing targets, and layout containers diagnose `MOTION_TARGET_UNSUPPORTED`.

## 3. Complete project example

The following is a self-contained `deck.ts`. `StatCard`, `SectionHeader`, and `Footer` come from the project's own code and use explicit theme handles.

```ts
import {
  defineDeck, defineTheme, section, slide, text, paragraph, rect, roundRect, grid,
  type AuthorChildren, type AuthorNode, type BoxInput, type ColorValue, type Paragraph,
  type SurfaceStyleLike, type TextStyleLike,
} from "@faslide/sdk";

const theme = defineTheme({
  colors: {
    background: "#0B1220", surface: "#142033", text: "#EAF1F8", muted: "#A8B7C8",
    primary: "#48C7B5", onPrimary: "#062B27", accent: "#FFB454", onAccent: "#291600", border: "#31465F",
  },
  fonts: { heading: "MiSans", body: "MiSans" },
  spacing: { sm: 8, md: 16, lg: 24 },
  textStyles: {
    eyebrow: { font: "body", size: 14, lineHeight: 1.35, tracking: 2, color: "accent", italic: false },
    heading: { font: "heading", size: 44, lineHeight: 1.15, color: "text" },
    lead: { font: "body", size: 24, lineHeight: 1.5, color: "muted" },
    metric: { font: "heading", size: 50, lineHeight: 1.05, color: "text" },
    caption: { font: "body", size: 16, lineHeight: 1.45, color: "muted" },
    body: { font: "body", size: 22, lineHeight: 1.5, color: "text" },
    footer: { font: "body", size: 13, lineHeight: 1.35, color: "muted" },
  },
  surfaceStyles: {
    card: {
      fill: "surface", stroke: { color: "border", width: "hairline" }, shadow: "soft", radius: "lg", padding: "lg",
    },
  },
  strokeWidths: { hairline: 1 },
});

interface StatCardProps {
  id?: string;
  box: BoxInput;
  label: string;
  value: string;
  detail?: string;
  style?: SurfaceStyleLike;
  valueStyle?: TextStyleLike;
}

/** A project-local component returning one native rounded rectangle with editable styled text. */
function StatCard({
  id, box, label, value, detail,
  style = theme.surfaceStyles.card,
  valueStyle = theme.textStyles.metric,
}: StatCardProps): AuthorNode {
  const content: Paragraph[] = [];
  if (label) content.push(paragraph({ parts: [label], style: theme.textStyles.caption }));
  content.push(paragraph({ parts: [value], style: valueStyle }));
  if (detail) content.push(paragraph({ parts: [detail], style: theme.textStyles.caption }));
  return roundRect({ id, box, style, inset: theme.spacing.lg, text: content });
}

interface SectionHeaderProps {
  title: string;
  eyebrow?: string;
  children?: AuthorChildren;
}

/** Returns nested AuthorChildren; false/null omit optional slots and arrays inline in order. */
function SectionHeader({ title, eyebrow, children }: SectionHeaderProps): AuthorChildren {
  return [
    eyebrow ? text({ box: [72, 42, 700, 30], text: eyebrow, style: theme.textStyles.eyebrow }) : false,
    text({ box: [72, 76, 980, 62], text: title, style: theme.textStyles.heading }),
    rect({ box: [72, 154, 72, 4], fill: theme.colors.accent }),
    children && [children],
  ];
}

interface FooterProps {
  page: number;
  total: number;
  note?: string;
  style?: TextStyleLike;
  ruleColor?: ColorValue;
}

/** Repeated calls without ids remain unique because IDs are assigned after flattening. */
function Footer({ page, total, note, style = theme.textStyles.footer, ruleColor = theme.colors.border }: FooterProps): AuthorNode[] {
  const pageNumber = `${String(page).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  return [
    rect({ box: [72, 656, 1136, 1], fill: ruleColor }),
    ...(note ? [text({ box: [72, 670, 820, 26], text: note, style })] : []),
    text({ box: [1040, 670, 168, 26], text: pageNumber, style, align: "end" }),
  ];
}

const metrics = [
  { label: "Gross margin", value: "42.6%", detail: "+2.1 pts year over year" },
  { label: "Active teams", value: "1,284", detail: "+18% across regions" },
  { label: "Payback", value: "7.4 mo", detail: "Median across new accounts" },
];

const overview = slide({
  id: "overview",
  notes: "Opening summary for the operating review.",
  transition: "fade",
  children: [
    SectionHeader({
      eyebrow: "OPERATING REVIEW",
      title: "Growth is efficient",
      children: text({ box: [72, 176, 1080, 46], text: "Revenue expanded while margins improved across every region.", style: theme.textStyles.lead }),
    }),
    grid({
      box: [72, 246, 1136, 168], columns: 3, gap: theme.spacing.lg,
      children: metrics.map((item) => StatCard({ box: [0, 0, 360, 168], ...item })),
    }),
    text({
      box: [72, 444, 900, 150], style: theme.textStyles.body,
      text: [
        paragraph({ parts: ["Protect margin discipline in new regions."], list: { kind: "number" } }),
        paragraph({ parts: ["Shorten onboarding for enterprise teams."], list: { kind: "number" } }),
      ],
    }),
    Footer({ page: 1, total: 2, note: "Source: management accounts; illustrative example." }),
  ],
});

const next = slide({
  id: "next",
  children: [
    SectionHeader({ title: "Two priorities for next quarter" }),
    text({ box: [72, 204, 1000, 180], style: theme.textStyles.lead, text: "Make the operating plan concrete with the deck's own evidence." }),
    Footer({ page: 2, total: 2 }),
  ],
});

export default defineDeck({
  title: "Operating Review",
  theme,
  language: "en-US",
  sections: [section({ id: "review", title: "Review", slides: [overview, next] })],
});
```

## 4. Practical guidance

- Pass data and meaningful visual props explicitly. Defaulting a prop to a concrete theme handle is fine because the component closes over its project theme; do not rely on the engine to discover theme values.
- Keep reusable anatomy inside the function: a stat card owns its padding and label/value hierarchy, while the caller supplies id, box, data, and optional styles.
- Return a native `group(...)` when the pieces should be moved, selected, or animated as one object. Returning an array leaves the included nodes independently editable and independently animatable when eligible.
- Use normal TypeScript modules for sharing. Each project build re-evaluates the imported module graph, so edits to component modules take effect on the next build.
