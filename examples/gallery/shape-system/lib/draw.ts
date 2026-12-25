import { ellipse, line, path, roundRect, type AuthorChild, type ColorValue, type FillValue, type PathCommand } from "@faslide/sdk";

export interface Paint {
  fill?: ColorValue | "none";
  stroke?: ColorValue;
  width?: number;
  opacity?: number;
  dasharray?: string;
}

export interface BoxPaint {
  fill?: FillValue;
  stroke?: ColorValue;
  width?: number;
  radius?: number;
  opacity?: number;
  dasharray?: string;
}

export function box(id: string, x: number, y: number, width: number, height: number, paint: BoxPaint = {}): AuthorChild {
  return roundRect({
    id,
    frame: [x, y, width, height],
    style: {
      fill: paint.fill ?? "none",
      stroke: paint.stroke
        ? {
            color: paint.stroke,
            width: paint.width ?? 1.5,
            ...(paint.dasharray ? { dasharray: paint.dasharray } : {}),
          }
        : "none",
      borderRadius: paint.radius ?? 0,
    },
    ...(paint.opacity === undefined ? {} : { opacity: paint.opacity }),
  });
}

export function dot(id: string, cx: number, cy: number, rx: number, ry: number, fill: ColorValue | "none", options: { stroke?: ColorValue; width?: number; opacity?: number } = {}): AuthorChild {
  return ellipse({
    id,
    frame: [cx - rx, cy - ry, rx * 2, ry * 2],
    style: {
      fill,
      stroke: options.stroke ? { color: options.stroke, width: options.width ?? 1.5 } : "none",
    },
    ...(options.opacity === undefined ? {} : { opacity: options.opacity }),
  });
}

export function bar(id: string, x1: number, y1: number, x2: number, y2: number, stroke: ColorValue, width = 2, options: { opacity?: number; dasharray?: string } = {}): AuthorChild {
  return line({
    id,
    from: [x1, y1],
    to: [x2, y2],
    style: {
      stroke: {
        color: stroke,
        width,
        ...(options.opacity === undefined ? {} : { opacity: options.opacity }),
        ...(options.dasharray ? { dasharray: options.dasharray } : {}),
      },
    },
  });
}

export function starCommands(cx: number, cy: number, outer: number, inner: number, points = 5): PathCommand[] {
  const commands: PathCommand[] = [];
  for (let index = 0; index < points * 2; index++) {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (index * Math.PI) / points;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    commands.push({ type: index === 0 ? "M" : "L", x, y });
  }
  commands.push({ type: "Z" });
  return commands;
}

export const ICON_STROKE = 2.4;

function strokeWidth(size: number): number {
  return Math.max(1.5, (ICON_STROKE * size) / 48);
}

export function iRound(id: string, x: number, y: number, size: number, rx: number, ry: number, w: number, h: number, r: number, paint: Paint): AuthorChild {
  const k = size / 48;
  return roundRect({
    id,
    frame: [x + rx * k, y + ry * k, w * k, h * k],
    style: {
      fill: paint.fill ?? "none",
      stroke: paint.stroke ? { color: paint.stroke, width: strokeWidth(size), ...(paint.dasharray ? { dasharray: paint.dasharray } : {}) } : "none",
      borderRadius: r * k,
    },
    ...(paint.opacity === undefined ? {} : { opacity: paint.opacity }),
  });
}

export function iEll(id: string, x: number, y: number, size: number, cx: number, cy: number, rx: number, ry: number, paint: Paint): AuthorChild {
  const k = size / 48;
  return ellipse({
    id,
    frame: [x + (cx - rx) * k, y + (cy - ry) * k, rx * 2 * k, ry * 2 * k],
    style: {
      fill: paint.fill ?? "none",
      stroke: paint.stroke ? { color: paint.stroke, width: strokeWidth(size), ...(paint.dasharray ? { dasharray: paint.dasharray } : {}) } : "none",
    },
    ...(paint.opacity === undefined ? {} : { opacity: paint.opacity }),
  });
}

export function iLine(id: string, x: number, y: number, size: number, x1: number, y1: number, x2: number, y2: number, paint: Paint): AuthorChild {
  const k = size / 48;
  return line({
    id,
    from: [x + x1 * k, y + y1 * k],
    to: [x + x2 * k, y + y2 * k],
    style: {
      stroke: paint.stroke
        ? { color: paint.stroke, width: strokeWidth(size), opacity: paint.opacity ?? 1, ...(paint.dasharray ? { dasharray: paint.dasharray } : {}) }
        : "none",
    },
  });
}

export function iPath(id: string, x: number, y: number, size: number, commands: readonly PathCommand[], paint: Paint): AuthorChild {
  const k = size / 48;
  const scaled: PathCommand[] = commands.map((command) => {
    switch (command.type) {
      case "M":
      case "L":
        return { ...command, x: command.x * k, y: command.y * k };
      case "Q":
        return { ...command, cx: command.cx * k, cy: command.cy * k, x: command.x * k, y: command.y * k };
      case "C":
        return {
          ...command,
          c1x: command.c1x * k,
          c1y: command.c1y * k,
          c2x: command.c2x * k,
          c2y: command.c2y * k,
          x: command.x * k,
          y: command.y * k,
        };
      default:
        return command;
    }
  });
  return path({
    id,
    frame: [x, y, size, size],
    viewBox: { width: size, height: size },
    commands: scaled,
    style: {
      fill: paint.fill ?? "none",
      stroke: paint.stroke
        ? {
            color: paint.stroke,
            width: strokeWidth(size),
            opacity: paint.opacity ?? 1,
            linecap: "round",
            linejoin: "round",
            ...(paint.dasharray ? { dasharray: paint.dasharray } : {}),
          }
        : "none",
    },
  });
}
