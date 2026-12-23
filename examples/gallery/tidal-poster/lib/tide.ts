import { ellipse, line, path, type AuthorNode, type ColorValue, type PathCommand } from "@faslide/sdk";

export function tideCurve({
  id,
  frame,
  color,
  accent,
}: {
  id: string;
  frame: [number, number, number, number];
  color: ColorValue;
  accent: ColorValue;
}): AuthorNode[] {
  const [x, y, width, height] = frame;
  const commands: PathCommand[] = [];
  for (let index = 0; index <= 96; index += 1) {
    const progress = index / 96;
    const py = height * 0.54 - Math.sin(progress * Math.PI * 4) * height * 0.28 - Math.sin(progress * Math.PI * 8) * height * 0.05;
    commands.push({ type: index === 0 ? "M" : "L", x: progress * width, y: py });
  }
  return [
    line({ id: `${id}-baseline`, from: [x, y + height * 0.54], to: [x + width, y + height * 0.54], style: { stroke: { color, width: 1, opacity: 0.35 } } }),
    path({ id, frame, viewBox: { width, height }, commands, style: { fill: "none", stroke: { color, width: 3 } } }),
    ...[0.18, 0.5, 0.82].map((progress, index) => {
      const py = height * 0.54 - Math.sin(progress * Math.PI * 4) * height * 0.28 - Math.sin(progress * Math.PI * 8) * height * 0.05;
      return ellipse({
        id: `${id}-marker-${index}`,
        frame: [x + progress * width - 6, y + py - 6, 12, 12],
        style: { fill: accent, stroke: "none" },
      });
    }),
  ];
}
