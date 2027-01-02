import { group, line, rect, roundRect, defineSlide, type AnimationSpec, type Slide, text, type AuthorChild, type AuthorNode, type TransitionSpec } from "@faslide/sdk";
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

export function pageGroup({ id, children }: { id: string; children: AuthorChild }): AuthorNode {
  return group({
    id,
    frame: [0, 0, 1280, 720],
    animation: { effect: "fade", start: "withPrevious", duration: 450 },
    children: stripAnimations(children) as AuthorChild,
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
  children: AuthorChild;
  animation: { effect: "fade" | "wipe" | "zoom"; start?: "onClick" | "withPrevious" | "afterPrevious"; duration?: number; delay?: number };
}): AuthorNode {
  const [x, y] = frame;
  return group({
    id,
    frame,
    animation,
    children: stripAnimations(localizeNode(children, x, y)) as AuthorChild,
  });
}

export function stagger(_index: number, _step = 120, duration = 350) {
  return { effect: "fade" as const, start: "onClick" as const, duration };
}

export function ArcadeHeader({ index, label }: { index: string; label: string }): AuthorChild[] {
  return [
    text({ id: `header-${index}-label`, frame: [48, 30, 940, 24], text: label, textStyle: theme.textStyles.label }),
    text({ id: `header-${index}-number`, frame: [1100, 22, 132, 44], text: index, textStyle: theme.textStyles.digital, textAlign: "right" }),
    line({ id: `header-${index}-rule`, from: [48, 66], to: [1232, 66], style: { stroke: { color: theme.colors.ink, width: 2 } } }),
  ];
}

export function ArcadeFooter({ index, code }: { index: string; code: string }): AuthorChild[] {
  return [
    line({ id: `footer-${index}-rule`, from: [48, 672], to: [1232, 672], style: { stroke: { color: theme.colors.ink, width: 2 } } }),
    text({ id: `footer-${index}-code`, frame: [48, 684, 980, 20], text: code, textStyle: theme.textStyles.code }),
    text({ id: `footer-${index}-page`, frame: [1120, 682, 112, 20], text: `${index} / 12`, textStyle: theme.textStyles.code, textAlign: "right" }),
  ];
}

export function arcadeSlide({
  id,
  index,
  label,
  code,
  children,
  notes,
  transition = { effect: "fade" },
}: {
  id: string;
  index: string;
  label: string;
  code: string;
  children: AuthorChild;
  notes?: string;
  transition?: TransitionSpec;
}): Slide {
  return defineSlide({
    id,
    transition,
    background: theme.colors.background,
    notes,
    children: [
      ...ArcadeHeader({ index, label }),
      ...(Array.isArray(children) ? children : [children]),
      ...ArcadeFooter({ index, code }),
    ],
  });
}

export function PixelButton({
  id,
  frame,
  label,
  fill = "red",
  textColor = "white",
  animation,
}: {
  id: string;
  frame: [number, number, number, number];
  label: string;
  fill?: "red" | "blue" | "yellow" | "ink";
  textColor?: "white" | "ink";
  animation?: Extract<AnimationSpec, { effect: "fade" | "pulse" | "zoom" }>;
}): AuthorChild[] {
  const [x, y, width, height] = frame;
  const color = theme.colors[fill];
  return [
    rect({ id: `${id}-shadow`, frame: [x + 8, y + 8, width, height], style: { fill: theme.colors.ink, stroke: "none" } }),
    roundRect({
      id,
      frame,
      style: { fill: color, stroke: { color: theme.colors.ink, width: 3 }, borderRadius: 8 },
      textFrame: {
        padding: 12,
        text: label,
        textStyle: { base: theme.textStyles.digital, color: theme.colors[textColor], fontSize: 24 },
        textAlign: "center",
        verticalAnchor: "middle",
      },
      animation,
    }),
  ];
}

export function KeyCap({ id, frame, label, active = false }: { id: string; frame: [number, number, number, number]; label: string; active?: boolean }): AuthorChild {
  return roundRect({
    id,
    frame,
    style: {
      fill: active ? theme.colors.yellow : theme.colors.surface,
      stroke: { color: theme.colors.ink, width: 2 },
      borderRadius: 6,

    },
    textFrame: {
      padding: 6,
      text: label,
      textStyle: { base: theme.textStyles.digital, fontSize: 20, color: theme.colors.ink },
      textAlign: "center",
      verticalAnchor: "middle",
    },
  });
}
