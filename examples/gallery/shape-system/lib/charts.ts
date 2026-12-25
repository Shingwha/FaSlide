import { path, type AuthorChild, type ColorValue, type PathCommand } from "@faslide/sdk";

function arcTo(commands: PathCommand[], cx: number, cy: number, radius: number, start: number, end: number): void {
  const delta = end - start;
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2)));
  const step = delta / steps;
  for (let index = 0; index < steps; index++) {
    const a0 = start + index * step;
    const a1 = a0 + step;
    const k = (4 / 3) * Math.tan((a1 - a0) / 4);
    const p0x = cx + Math.cos(a0) * radius;
    const p0y = cy + Math.sin(a0) * radius;
    const p3x = cx + Math.cos(a1) * radius;
    const p3y = cy + Math.sin(a1) * radius;
    commands.push({
      type: "C",
      c1x: p0x - Math.sin(a0) * radius * k,
      c1y: p0y + Math.cos(a0) * radius * k,
      c2x: p3x + Math.sin(a1) * radius * k,
      c2y: p3y - Math.cos(a1) * radius * k,
      x: p3x,
      y: p3y,
    });
  }
}

export function donutSegment(
  id: string,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  startDegrees: number,
  endDegrees: number,
  fill: ColorValue,
): AuthorChild {
  const start = (startDegrees * Math.PI) / 180;
  const end = (endDegrees * Math.PI) / 180;
  const size = outer * 2;
  const lcx = outer;
  const lcy = outer;
  const commands: PathCommand[] = [
    { type: "M", x: lcx + Math.cos(start) * outer, y: lcy + Math.sin(start) * outer },
  ];
  arcTo(commands, lcx, lcy, outer, start, end);
  commands.push({ type: "L", x: lcx + Math.cos(end) * inner, y: lcy + Math.sin(end) * inner });
  arcTo(commands, lcx, lcy, inner, end, start);
  commands.push({ type: "Z" });
  return path({
    id,
    frame: [cx - outer, cy - outer, size, size],
    viewBox: { width: size, height: size },
    commands,
    style: { fill, stroke: "none" },
  });
}
