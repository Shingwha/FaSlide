import {
  connectorRoute,
  diagnostic,
  evaluatePreset,
  pickConnectionSite,
  type ConnectorSide,
  type Diagnostic,
  type DiagnosticLocator,
  type PresetShapeName,
  type Rect,
} from "@faslide/contracts";
import type { ConnectorAnchorDef, ConnectorAxis, ConnectorBind, SceneGeometryDef } from "@faslide/ir";

import type { FramedVisualNode } from "./layout/index";
import { nodeDiagnosticLocator } from "./locator";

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

/** Map a bindable shape geometry to the preset whose native connection sites it uses. */
function presetForShape(target: FramedVisualNode): { name: PresetShapeName; adjustments?: Readonly<Record<string, number>> } | undefined {
  if (target.kind !== "shape") return undefined;
  const geometry = target.geometry;
  switch (geometry.kind) {
    case "rect": return { name: "rect" };
    case "roundRect": return { name: "roundRect" };
    case "ellipse": return { name: "ellipse" };
    case "preset": return { name: geometry.name, ...(geometry.adjustments ? { adjustments: geometry.adjustments } : {}) };
    default: return undefined;
  }
}

function resolveEndpoint(anchor: ConnectorAnchorDef, defaultSide: ConnectorSide, selfId: string, byId: Map<string, FramedVisualNode>, ctx: ConnectorContext, locator?: DiagnosticLocator): Endpoint | undefined {
  if (!("node" in anchor)) return { x: anchor.x, y: anchor.y };
  const target = byId.get(anchor.node);
  if (!target) {
    ctx.diagnostics.push(diagnostic("error", "CONNECTOR_ANCHOR", `Connector ${selfId} references missing node ${JSON.stringify(anchor.node)}.`, {
      phase: "compile",
      ...(locator ? { locator } : {}),
    }));
    return undefined;
  }
  const requestedSide = anchor.side ?? defaultSide;
  const nodeId = target.id ?? anchor.node;
  const preset = presetForShape(target);
  const sites = preset ? evaluatePreset(preset.name, { width: target.frame.width, height: target.frame.height, ...(preset.adjustments ? { adjustments: preset.adjustments } : {}) }).connectionSites : [];
  if (sites.length > 0) {
    const site = pickConnectionSite(sites, requestedSide, anchor.site);
    if (site) {
      return {
        x: target.frame.x + target.frame.width * site.x,
        y: target.frame.y + target.frame.height * site.y,
        side: requestedSide,
        bind: { nodeId, site: site.index },
      };
    }
    ctx.diagnostics.push(diagnostic("warning", "CONNECTOR_UNBOUND", `Connector ${selfId}: site ${anchor.site} is not a valid connection site on ${anchor.node}; anchoring visually.`, {
      phase: "compile",
      ...(locator ? { locator } : {}),
    }));
    return { ...sidePoint(target.frame, requestedSide), side: requestedSide };
  }
  ctx.diagnostics.push(diagnostic("warning", "CONNECTOR_UNBOUND", `Connector ${selfId} anchors visually to ${anchor.node}; only top-level rect, roundRect, ellipse, and preset shapes expose native connection sites.`, {
    phase: "compile",
    ...(locator ? { locator } : {}),
  }));
  return { ...sidePoint(target.frame, requestedSide), side: requestedSide };
}

/** Resolve authored connector anchors into absolute frames, flips, and native binding metadata. */
export function resolveConnectors(nodes: FramedVisualNode[], ctx: ConnectorContext): Map<string, ResolvedConnector> {
  const byId = new Map<string, FramedVisualNode>();
  for (const node of nodes) if (node.id) byId.set(node.id, node);
  const out = new Map<string, ResolvedConnector>();
  for (const node of nodes) {
    if (node.kind !== "shape" || node.geometry.kind !== "connector") continue;
    const selfId = node.id ?? "connector";
    const locator = nodeDiagnosticLocator(node.origin, ctx.pageId, node.id);
    const from = resolveEndpoint(node.geometry.from, "right", selfId, byId, ctx, locator);
    const to = resolveEndpoint(node.geometry.to, "left", selfId, byId, ctx, locator);
    if (!from || !to) continue;
    const routing = node.geometry.routing;
    const axis: ConnectorAxis = from.side ? sideAxis(from.side) : to.side ? sideAxis(to.side) : "horizontal";
    const frame = {
      x: Math.min(from.x, to.x),
      y: Math.min(from.y, to.y),
      width: Math.abs(to.x - from.x),
      height: Math.abs(to.y - from.y),
    };
    const flipH = to.x < from.x;
    const flipV = to.y < from.y;
    out.set(selfId, {
      frame,
      geometry: {
        kind: "connector",
        routing,
        ...(routing !== "straight" ? { axis } : {}),
        ...(flipH ? { flipH: true } : {}),
        ...(flipV ? { flipV: true } : {}),
        route: connectorRoute(routing, routing !== "straight" ? axis : undefined, flipH, flipV, frame.width, frame.height),
        ...(from.bind ? { bindFrom: from.bind } : {}),
        ...(to.bind ? { bindTo: to.bind } : {}),
      },
    });
  }
  return out;
}
