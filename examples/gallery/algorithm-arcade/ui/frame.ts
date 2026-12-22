import { group, line, rect, roundRect, Slide, text, type AuthorChildren, type AuthorNode } from "@faslide/sdk";
import theme from "../theme";

function stripAnimations(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripAnimations);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => key !== "animation")
        .map(([key, child]) => [key, stripAnimations(child)]),
    );
  }
  return value;
}

export function pageGroup({ id, children }: { id: string; children: AuthorChildren }): AuthorNode {
  return group({
    id,
    frame: [0, 0, 1280, 720],
    animation: { effect: "fadeIn", start: "withPrevious", duration: 450 },
    children: stripAnimations(children) as AuthorChildren,
  });
}

function translatePoint(value: unknown, dx: number, dy: number): unknown {
  if (Array.isArray(value) && value.length === 2 && typeof value[0] === "number" && typeof value[1] === "number") {
    return [value[0] - dx, value[1] - dy];
  }
  if (value && typeof value === "object") {
    const point = value as Record<string, unknown>;
    if (typeof point.x === "number" && typeof point.y === "number") {
      return { ...point, x: point.x - dx, y: point.y - dy };
    }
  }
  return value;
}

function translateFrame(value: unknown, dx: number, dy: number): unknown {
  if (Array.isArray(value) && value.length === 4 && value.every((item) => typeof item === "number")) {
    return [value[0]! - dx, value[1]! - dy, value[2], value[3]];
  }
  if (value && typeof value === "object") {
    const frame = value as Record<string, unknown>;
    if (typeof frame.left === "number" && typeof frame.top === "number") {
      return { ...frame, left: frame.left - dx, top: frame.top - dy };
    }
  }
  return value;
}

function localizeNode(value: unknown, dx: number, dy: number): unknown {
  if (Array.isArray(value)) return value.map((child) => localizeNode(child, dx, dy));
  if (!value || typeof value !== "object") return value;
  const node = { ...(value as Record<string, unknown>) };
  if ("frame" in node) node.frame = translateFrame(node.frame, dx, dy);
  if ("box" in node) node.box = translateFrame(node.box, dx, dy);
  if ("from" in node) node.from = translatePoint(node.from, dx, dy);
  if ("to" in node) node.to = translatePoint(node.to, dx, dy);
  if (node.kind !== "group" && "children" in node) node.children = localizeNode(node.children, dx, dy);
  return node;
}

export function logicalGroup({
  id,
  frame,
  children,
  animation,
}: {
  id: string;
  frame: [number, number, number, number];
  children: AuthorChildren;
  animation: { effect: "fadeIn" | "wipe" | "zoom"; start?: "onClick" | "withPrevious" | "afterPrevious"; duration?: number; delay?: number };
}): AuthorNode {
  const [x, y, width, height] = frame;
  return group({
    id,
    frame,
    animation,
    children: stripAnimations(localizeNode(children, x, y)) as AuthorChildren,
  });
}

export function stagger(_index: number, _step = 120, duration = 350) {
  return { effect: "fadeIn" as const, start: "onClick" as const, duration };
}

export function ArcadeHeader({ index, label }: { index: string; label: string }): AuthorChildren {
  return [
    text({ id: `header-${index}-label`, box: [48, 30, 940, 24], text: label, style: theme.textStyles.label }),
    text({ id: `header-${index}-number`, box: [1100, 22, 132, 44], text: index, style: theme.textStyles.digital, textAlign: "end" }),
    line({ id: `header-${index}-rule`, from: [48, 66], to: [1232, 66], style: { stroke: { color: theme.colors.ink, width: 2 } } }),
  ];
}

export function ArcadeFooter({ index, code }: { index: string; code: string }): AuthorChildren {
  return [
    line({ id: `footer-${index}-rule`, from: [48, 672], to: [1232, 672], style: { stroke: { color: theme.colors.ink, width: 2 } } }),
    text({ id: `footer-${index}-code`, box: [48, 684, 980, 20], text: code, style: theme.textStyles.code }),
    text({ id: `footer-${index}-page`, box: [1120, 682, 112, 20], text: `${index} / 12`, style: theme.textStyles.code, textAlign: "end" }),
  ];
}

export function arcadeSlide({
  id,
  index,
  label,
  code,
  children,
  notes,
  transition = "fade",
}: {
  id: string;
  index: string;
  label: string;
  code: string;
  children: AuthorChildren;
  notes?: string;
  transition?: "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom";
}): Slide {
  return Slide({
    id,
    transition,
    background: theme.colors.background,
    notes,
    children: [
      ...ArcadeHeader({ index, label }),
      ...children,
      ...ArcadeFooter({ index, code }),
    ],
  });
}

export function PixelButton({
  id,
  box,
  label,
  fill = "red",
  textColor = "white",
  animation,
}: {
  id: string;
  box: [number, number, number, number];
  label: string;
  fill?: "red" | "blue" | "yellow" | "ink";
  textColor?: "white" | "ink";
  animation?: { effect: "fadeIn" | "pulse" | "zoom"; start?: "onClick" | "withPrevious" | "afterPrevious"; duration?: number; delay?: number };
}): AuthorChildren {
  const [x, y, width, height] = box;
  const color = theme.colors[fill];
  return [
    rect({ id: `${id}-shadow`, box: [x + 8, y + 8, width, height], style: { fill: theme.colors.ink, stroke: "none" } }),
    roundRect({
      id,
      box,
      style: { fill: color, stroke: { color: theme.colors.ink, width: 3 }, borderRadius: 8, padding: 12 },
      textFrame: {
        text: label,
        style: { base: theme.textStyles.digital, color: theme.colors[textColor], fontSize: 24 },
        textAlign: "center",
        verticalAnchor: "middle",
      },
      animation,
    }),
  ];
}

export function KeyCap({ id, box, label, active = false }: { id: string; box: [number, number, number, number]; label: string; active?: boolean }): AuthorChildren {
  return roundRect({
    id,
    box,
    style: {
      fill: active ? theme.colors.yellow : theme.colors.surface,
      stroke: { color: theme.colors.ink, width: 2 },
      borderRadius: 6,
      padding: 6,
    },
    textFrame: {
      text: label,
      style: { base: theme.textStyles.digital, fontSize: 20, color: theme.colors.ink },
      textAlign: "center",
      verticalAnchor: "middle",
    },
  });
}
