import { ellipse, rect, text, type AuthorChild, type AuthorNode, type ColorValue } from "@faslide/sdk";
import { theme } from "../theme";

/** Small native bar sparkline with year labels. */
export function sparkBars({
  id,
  x,
  y,
  w,
  h,
  values,
  labels,
  highlight = theme.colors.oxblood!,
  base = "#D2D0CA",
}: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  values: readonly number[];
  labels?: readonly string[];
  highlight?: ColorValue;
  base?: ColorValue;
}): AuthorChild[] {
  const max = Math.max(...values) * 1.14;
  const count = values.length;
  const gap = 10;
  const barWidth = (w - gap * (count - 1)) / count;
  const nodes: AuthorChild[] = [
    rect({ id: `${id}-baseline`, frame: [x, y + h, w, 1], style: { fill: theme.colors.hairline!, stroke: "none" } }),
  ];

  values.forEach((value, index) => {
    const barHeight = Math.max(4, (value / max) * h);
    const barX = x + index * (barWidth + gap);
    const isLast = index === count - 1;
    nodes.push(
      rect({
        id: `${id}-bar-${index}`,
        frame: [Math.round(barX * 10) / 10, Math.round((y + h - barHeight) * 10) / 10, Math.round(barWidth * 10) / 10, Math.round(barHeight * 10) / 10],
        style: { fill: isLast ? highlight : base, stroke: "none" },
      }),
    );
    if (labels) {
      nodes.push(
        text({
          id: `${id}-year-${index}`,
          frame: [Math.round(barX - 6), y + h + 7, Math.round(barWidth + 12), 12],
          text: labels[index]!,
          textStyle: { base: theme.textStyles.caption, fontSize: 8.5 },
          textAlign: "center",
        }),
      );
    }
  });

  return nodes;
}

/** Circular initials monogram used for contributor portraits. */
export function monogram({ id, x, y, size, initials }: { id: string; x: number; y: number; size: number; initials: string }): AuthorNode[] {
  return [
    ellipse({
      id: `${id}-disc`,
      frame: [x, y, size, size],
      style: { fill: theme.colors.surface!, stroke: { color: theme.colors.oxblood!, width: 1.2 } },
    }),
    text({
      id: `${id}-initials`,
      frame: [x, y, size, size],
      text: initials,
      textStyle: { base: theme.textStyles.subhead, fontSize: 18, color: theme.colors.oxblood! },
      textAlign: "center",
      verticalAnchor: "middle",
    }),
  ];
}
