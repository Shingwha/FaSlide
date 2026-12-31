import type { PresetConnectionSite } from "../presets/evaluate";
import type { ConnectorAxis, ConnectorRouting, ConnectorSide } from "../values/types";

export type { ConnectorAxis, ConnectorRouting, ConnectorSide } from "../values/types";

export interface ConnectorRoutePoint {
  x: number;
  y: number;
}

/** Resolved connector geometry in frame-local pixels (already accounting for flips). */
export interface ConnectorRoute {
  kind: ConnectorRouting;
  /** 2 points for straight; 4 bend/control points for elbow (polyline) and curved (cubic). */
  points: readonly ConnectorRoutePoint[];
}

/** Compute the canonical frame-local route for a connector from its routing, axis, and flips. */
export function connectorRoute(
  routing: ConnectorRouting,
  axis: ConnectorAxis | undefined,
  flipH: boolean | undefined,
  flipV: boolean | undefined,
  width: number,
  height: number,
): ConnectorRoute {
  const x1 = flipH ? width : 0;
  const y1 = flipV ? height : 0;
  const x2 = flipH ? 0 : width;
  const y2 = flipV ? 0 : height;
  if (routing === "straight") {
    return { kind: "straight", points: [{ x: x1, y: y1 }, { x: x2, y: y2 }] };
  }
  const vertical = axis === "vertical";
  const mid = vertical ? (y1 + y2) / 2 : (x1 + x2) / 2;
  return {
    kind: routing,
    points: vertical
      ? [{ x: x1, y: y1 }, { x: x1, y: mid }, { x: x2, y: mid }, { x: x2, y: y2 }]
      : [{ x: x1, y: y1 }, { x: mid, y: y1 }, { x: mid, y: y2 }, { x: x2, y: y2 }],
  };
}

const SIDE_ANGLES: Record<ConnectorSide, number> = {
  right: 0,
  bottom: 5400000,
  left: 10800000,
  top: 16200000,
};

const SIDE_DIRECTIONS: Record<ConnectorSide, { x: number; y: number }> = {
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function angleMatch(siteAngle: number, sideAngle: number): number {
  return Math.cos(((siteAngle - sideAngle) / 60000) * (Math.PI / 180));
}

function positionMatch(site: PresetConnectionSite, side: ConnectorSide): number {
  const dx = site.x - 0.5;
  const dy = site.y - 0.5;
  const length = Math.hypot(dx, dy);
  if (length < 1e-9) return 0;
  const direction = SIDE_DIRECTIONS[side];
  return (dx * direction.x + dy * direction.y) / length;
}

/**
 * Pick a connection site by explicit index or by side.
 *
 * Side matching uses the native connection angle first (ECMA-376 `cxn/@ang`), then the site's
 * position relative to the shape centre as a tie-breaker (for example the three down-facing
 * ellipse sites resolve to the bottom cardinal site). Ties keep the lower native index.
 */
export function pickConnectionSite(
  sites: readonly PresetConnectionSite[],
  side: ConnectorSide,
  siteIndex?: number,
): PresetConnectionSite | undefined {
  if (siteIndex !== undefined) return sites[siteIndex];
  let best: PresetConnectionSite | undefined;
  let bestAngle = -Infinity;
  let bestPosition = -Infinity;
  for (const site of sites) {
    const angle = angleMatch(site.angle, SIDE_ANGLES[side]);
    const position = positionMatch(site, side);
    const betterAngle = angle > bestAngle + 1e-6;
    const tiedAngle = Math.abs(angle - bestAngle) <= 1e-6;
    if (betterAngle || (tiedAngle && position > bestPosition + 1e-6)) {
      best = site;
      bestAngle = angle;
      bestPosition = position;
    }
  }
  return best;
}
