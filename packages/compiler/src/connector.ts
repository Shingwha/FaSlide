import { diagnostic, type Diagnostic, type Rect } from "@faslide/contracts";
import type { ConnectorAnchorDef, ConnectorAxis, ConnectorBind, ConnectorSide, SceneGeometryDef } from "@faslide/ir";

import type { FramedVisualNode } from "./layout/index";

/**
 * One native connection site of a bindable shape.
 *
 * DrawingML preset geometries expose their connection sites in a fixed,
 * counter-clockwise order starting from the top. Rectangles and rounded
 * rectangles have 4 sites (top, left, bottom, right); ellipses have 8
 * (the four cardinal sides plus the four 45° points on the ellipse).
 */
interface ConnectionSite {
  /** Cardinal side when this site is one of the four side anchors. */
  side?: ConnectorSide;
  /** Position inside the target frame, 0..1 on each axis. */
  u: number;
  v: number;
}

/** Ellipse point along a 45° ray from the center: 0.5 - √2/4. */
const DIAG = 0.5 - Math.SQRT1_2 / 2;

const RECT_SITES: readonly ConnectionSite[] = [
  { side: "top", u: 0.5, v: 0 },
  { side: "left", u: 0, v: 0.5 },
  { side: "bottom", u: 0.5, v: 1 },
  { side: "right", u: 1, v: 0.5 },
];

const ELLIPSE_SITES: readonly ConnectionSite[] = [
  { side: "top", u: 0.5, v: 0 },
  { u: DIAG, v: DIAG },
  { side: "left", u: 0, v: 0.5 },
  { u: DIAG, v: 1 - DIAG },
  { side: "bottom", u: 0.5, v: 1 },
  { u: 1 - DIAG, v: 1 - DIAG },
  { side: "right", u: 1, v: 0.5 },
  { u: 1 - DIAG, v: DIAG },
];

const CONNECTION_SITES: Record<"rect" | "roundRect" | "ellipse", readonly ConnectionSite[]> = {
  rect: RECT_SITES,
  roundRect: RECT_SITES,
  ellipse: ELLIPSE_SITES,
};

export interface ResolvedConnector {
  frame: Rect;
  geometry: Extract<SceneGeometryDef, { kind: "connector" }>;
}

export interface ConnectorContext {
  pageId: string;
  diagnostics: Diagnostic[];
}

interface Endpoint {
  x: number;
  y: number;
  side?: ConnectorSide;
  bind?: ConnectorBind;
}

function sideAxis(side: ConnectorSide): ConnectorAxis {
  return side === "top" || side === "bottom" ? "vertical" : "horizontal";
}

function sidePoint(frame: Rect, side: ConnectorSide): { x: number; y: number } {
  switch (side) {
    case "top": return { x: frame.x + frame.width / 2, y: frame.y };
    case "bottom": return { x: frame.x + frame.width / 2, y: frame.y + frame.height };
    case "left": return { x: frame.x, y: frame.y + frame.height / 2 };
    default: return { x: frame.x + frame.width, y: frame.y + frame.height / 2 };
  }
}

function connectionSites(target: FramedVisualNode): readonly ConnectionSite[] | undefined {
  if (target.kind !== "shape") return undefined;
  const kind = target.geometry.kind;
  return kind === "rect" || kind === "roundRect" || kind === "ellipse" ? CONNECTION_SITES[kind] : undefined;
}

function resolveEndpoint(anchor: ConnectorAnchorDef, defaultSide: ConnectorSide, selfId: string, byId: Map<string, FramedVisualNode>, ctx: ConnectorContext): Endpoint | undefined {
  if (!("node" in anchor)) return { x: anchor.x, y: anchor.y };
  const target = byId.get(anchor.node);
  if (!target) {
    ctx.diagnostics.push(diagnostic("error", "CONNECTOR_ANCHOR", `Connector ${selfId} references missing node ${JSON.stringify(anchor.node)}.`, {
      pageId: ctx.pageId,
      nodeId: selfId,
    }));
    return undefined;
  }
  const requestedSide = anchor.side ?? defaultSide;
  const nodeId = target.id ?? anchor.node;
  const sites = connectionSites(target);
  if (sites) {
    const index = anchor.site ?? sites.findIndex((site) => site.side === requestedSide);
    const site = sites[index];
    if (site) {
      return {
        x: target.frame.x + target.frame.width * site.u,
        y: target.frame.y + target.frame.height * site.v,
        side: site.side ?? requestedSide,
        bind: { nodeId, site: index },
      };
    }
    ctx.diagnostics.push(diagnostic("warning", "CONNECTOR_UNBOUND", `Connector ${selfId}: site ${index} is not a valid connection site on ${anchor.node}; anchoring visually.`, {
      pageId: ctx.pageId,
      nodeId: selfId,
    }));
    return { ...sidePoint(target.frame, requestedSide), side: requestedSide };
  }
  const point = sidePoint(target.frame, requestedSide);
  if (anchor.site !== undefined) return { ...point, side: requestedSide, bind: { nodeId, site: anchor.site } };
  ctx.diagnostics.push(diagnostic("warning", "CONNECTOR_UNBOUND", `Connector ${selfId} anchors visually to ${anchor.node}; only top-level rect, roundRect, and ellipse shapes expose native connection sites.`, {
    pageId: ctx.pageId,
    nodeId: selfId,
  }));
  return { ...point, side: requestedSide };
}

/** Resolve authored connector anchors into absolute frames, flips, and native binding metadata. */
export function resolveConnectors(nodes: FramedVisualNode[], ctx: ConnectorContext): Map<string, ResolvedConnector> {
  const byId = new Map<string, FramedVisualNode>();
  for (const node of nodes) if (node.id) byId.set(node.id, node);
  const out = new Map<string, ResolvedConnector>();
  for (const node of nodes) {
    if (node.kind !== "shape" || node.geometry.kind !== "connector") continue;
    const selfId = node.id ?? "connector";
    const from = resolveEndpoint(node.geometry.from, "right", selfId, byId, ctx);
    const to = resolveEndpoint(node.geometry.to, "left", selfId, byId, ctx);
    if (!from || !to) continue;
    const routing = node.geometry.routing;
    const axis: ConnectorAxis = from.side ? sideAxis(from.side) : to.side ? sideAxis(to.side) : "horizontal";
    out.set(selfId, {
      frame: {
        x: Math.min(from.x, to.x),
        y: Math.min(from.y, to.y),
        width: Math.abs(to.x - from.x),
        height: Math.abs(to.y - from.y),
      },
      geometry: {
        kind: "connector",
        routing,
        ...(routing !== "straight" ? { axis } : {}),
        ...(to.x < from.x ? { flipH: true } : {}),
        ...(to.y < from.y ? { flipV: true } : {}),
        ...(from.bind ? { bindFrom: from.bind } : {}),
        ...(to.bind ? { bindTo: to.bind } : {}),
      },
    });
  }
  return out;
}
