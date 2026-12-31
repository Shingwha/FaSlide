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

const SIDE_DIRECTIONS: Record<ConnectorSide, { x: number; y: number }> = {
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/**
 * Direction of a site from the shape centre. Sites that sit exactly at the centre
 * (for example the chevron notch) fall back to their native connection angle.
 */
function siteDirection(site: PresetConnectionSite): { x: number; y: number } {
  let dx = site.x - 0.5;
  let dy = site.y - 0.5;
  if (Math.hypot(dx, dy) < 1e-6) {
    const radians = (site.angle / 60000) * (Math.PI / 180);
    dx = Math.cos(radians);
    dy = Math.sin(radians);
  }
  return { x: dx, y: dy };
}

/**
 * Pick a connection site by explicit index or by the side whose direction best matches the
 * site's position relative to the shape centre. Ties keep the lower (native) index.
 */
export function pickConnectionSite(
  sites: readonly PresetConnectionSite[],
  side: ConnectorSide,
  siteIndex?: number,
): PresetConnectionSite | undefined {
  if (siteIndex !== undefined) return sites[siteIndex];
  const direction = SIDE_DIRECTIONS[side];
  let best: PresetConnectionSite | undefined;
  let bestScore = -Infinity;
  for (const site of sites) {
    const vector = siteDirection(site);
    const length = Math.hypot(vector.x, vector.y);
    const score = length < 1e-9 ? 0 : (vector.x * direction.x + vector.y * direction.y) / length;
    if (score > bestScore + 1e-9) {
      best = site;
      bestScore = score;
    }
  }
  return best;
}
