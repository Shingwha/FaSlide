import { group, type AnimationSpec, type AuthorChildren, type AuthorNode } from "@faslide/sdk";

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
  children: AuthorChildren;
  animation?: AnimationSpec;
}): AuthorNode {
  const [x, y] = frame;
  return group({
    id,
    frame,
    ...(animation ? { animation } : {}),
    children: stripAnimations(localizeNode(children, x, y)) as AuthorChildren,
  });
}
