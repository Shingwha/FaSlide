import {
  diagnostic,
  type Diagnostic,
  type MotionCategory,
  type MotionDirection,
  type MotionEdge,
  type MotionEffectName,
  type MotionPathDef,
  type MotionPathSegment,
  type MotionPoint,
  type MotionStart,
  type ResolvedMotion,
} from "@faslide/core";

/** Static description of every supported native object animation. */
export interface MotionEffectInfo {
  category: MotionCategory;
  /** Default single-play duration in milliseconds. */
  defaultDuration: number;
  /** Instant effects only toggle visibility (appear/disappear). */
  instant?: boolean;
}

/**
 * Supported effect vocabulary. Each entry maps to native PowerPoint preset vocabulary:
 * presetClass entr/emph/exit/path plus the matching presetID and behavior tree.
 */
export const MOTION_EFFECT_INFO: Record<MotionEffectName, MotionEffectInfo> = {
  appear: { category: "entrance", defaultDuration: 1, instant: true },
  fadeIn: { category: "entrance", defaultDuration: 500 },
  flyIn: { category: "entrance", defaultDuration: 500 },
  wipe: { category: "entrance", defaultDuration: 500 },
  zoom: { category: "entrance", defaultDuration: 500 },
  pulse: { category: "emphasis", defaultDuration: 500 },
  grow: { category: "emphasis", defaultDuration: 2000 },
  spin: { category: "emphasis", defaultDuration: 2000 },
  fadeOut: { category: "exit", defaultDuration: 500 },
  disappear: { category: "exit", defaultDuration: 1, instant: true },
  flyOut: { category: "exit", defaultDuration: 500 },
  wipeOut: { category: "exit", defaultDuration: 500 },
  zoomOut: { category: "exit", defaultDuration: 500 },
  motionPath: { category: "path", defaultDuration: 2000 },
};

export const MOTION_EFFECTS = Object.keys(MOTION_EFFECT_INFO) as MotionEffectName[];
export const MOTION_STARTS: readonly MotionStart[] = ["onClick", "withPrevious", "afterPrevious"];
export const MOTION_EDGES: readonly MotionEdge[] = ["top", "right", "bottom", "left"];
export const MOTION_DIRECTIONS: readonly MotionDirection[] = ["up", "right", "down", "left"];

/** Accepted duration/delay window per effect (milliseconds). */
export const MOTION_MAX_TIME_MS = 600_000;
export const MOTION_MAX_PATH_SEGMENTS = 32;
/** Path coordinates are slide fractions; allow off-slide travel up to 4 slide widths/heights. */
export const MOTION_PATH_LIMIT = 4;

const BASE_KEYS = ["target", "effect", "start", "duration", "delay"] as const;
const EFFECT_PARAM_KEYS: Record<MotionEffectName, readonly string[]> = {
  appear: [],
  fadeIn: [],
  flyIn: ["from"],
  wipe: ["direction"],
  zoom: [],
  pulse: ["scale"],
  grow: ["scale"],
  spin: ["degrees"],
  fadeOut: [],
  disappear: [],
  flyOut: ["to"],
  wipeOut: ["direction"],
  zoomOut: [],
  motionPath: ["path"],
};

export interface MotionResolveContext {
  pageId: string;
  /** Ids of visual nodes that survived resolution into ScenePage.nodes. */
  nodeIds: ReadonlySet<string>;
  /** Ids of layout containers (stack/row/grid) that do not map to one native shape. */
  containerIds?: ReadonlySet<string>;
  /** Target id -> reason. Used for native nodes that cannot be referenced reliably by p:timing. */
  unsupportedTargetReasons?: ReadonlyMap<string, string>;
}

export interface MotionResolveResult {
  animations: ResolvedMotion[];
  diagnostics: Diagnostic[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function formatNumber(value: number): string {
  const rounded = Math.round(value * 100000) / 100000;
  if (Object.is(rounded, -0) || rounded === 0) return "0";
  return rounded.toFixed(5).replace(/\.?0+$/, "");
}

/**
 * Serialize a relative motion path into OOXML animMotion@path syntax.
 * Example: origin (0,0) + one L (0.25, 0) -> "M 0 0 L 0.25 0 E".
 */
export function serializeMotionPath(origin: MotionPoint, segments: readonly MotionPathSegment[]): string {
  const parts: string[] = ["M", formatNumber(origin.x), formatNumber(origin.y)];
  for (const segment of segments) {
    if (segment.type === "L") {
      parts.push("L", formatNumber(segment.x), formatNumber(segment.y));
    } else {
      parts.push(
        "C",
        formatNumber(segment.c1x),
        formatNumber(segment.c1y),
        formatNumber(segment.c2x),
        formatNumber(segment.c2y),
        formatNumber(segment.x),
        formatNumber(segment.y),
      );
    }
  }
  parts.push("E");
  return parts.join(" ");
}

type Bad = (code: string, message: string) => void;

function coordinate(value: unknown): value is number {
  return isFiniteNumber(value) && Math.abs(value) <= MOTION_PATH_LIMIT;
}

function parsePoint(raw: unknown, label: string, bad: Bad): MotionPoint | null {
  if (!isPlainObject(raw)) {
    bad("MOTION_PARAM_INVALID", `${label} must be a coordinate object { x, y }.`);
    return null;
  }
  let ok = true;
  for (const key of Object.keys(raw)) {
    if (key !== "x" && key !== "y") {
      ok = false;
      bad("MOTION_PARAM_INVALID", `${label} contains unknown field ${key}.`);
    }
  }
  if (!coordinate(raw.x) || !coordinate(raw.y)) {
    ok = false;
    bad("MOTION_PARAM_INVALID", `${label}.x and ${label}.y must be finite numbers with absolute value at most ${MOTION_PATH_LIMIT} (fractions of the slide width and height).`);
  }
  return ok ? { x: raw.x as number, y: raw.y as number } : null;
}

function parseMotionPath(raw: unknown, bad: Bad): { path: MotionPathDef; pathData: string } | null {
  if (!isPlainObject(raw)) {
    bad("MOTION_PARAM_INVALID", "motionPath requires path: { origin?, segments: [...] }.");
    return null;
  }
  let ok = true;
  for (const key of Object.keys(raw)) {
    if (key !== "origin" && key !== "segments") {
      ok = false;
      bad("MOTION_PARAM_INVALID", `path contains unknown field ${key}.`);
    }
  }
  let origin: MotionPoint = { x: 0, y: 0 };
  if (raw.origin !== undefined) {
    const parsed = parsePoint(raw.origin, "path.origin", bad);
    if (parsed) origin = parsed;
    else ok = false;
  }
  const segments: MotionPathSegment[] = [];
  if (!Array.isArray(raw.segments) || raw.segments.length === 0) {
    ok = false;
    bad("MOTION_PARAM_INVALID", "path.segments must be a non-empty array of straight-line L or cubic Bezier C segments.");
  } else if (raw.segments.length > MOTION_MAX_PATH_SEGMENTS) {
    ok = false;
    bad("MOTION_PARAM_INVALID", `path.segments allows at most ${MOTION_MAX_PATH_SEGMENTS} segments (received ${raw.segments.length}).`);
  } else {
    for (let i = 0; i < raw.segments.length; i++) {
      const seg: unknown = raw.segments[i];
      const label = `path.segments[${i}]`;
      if (!isPlainObject(seg)) {
        ok = false;
        bad("MOTION_PARAM_INVALID", `${label} must be an object.`);
        continue;
      }
      if (seg.type === "L") {
        let segOk = true;
        for (const key of Object.keys(seg)) {
          if (key !== "type" && key !== "x" && key !== "y") {
            segOk = false;
            bad("MOTION_PARAM_INVALID", `${label} (L) contains field ${key}, which does not apply to a line segment.`);
          }
        }
        if (!coordinate(seg.x) || !coordinate(seg.y)) {
          segOk = false;
          bad("MOTION_PARAM_INVALID", `${label}.x and ${label}.y must be finite numbers with absolute value at most ${MOTION_PATH_LIMIT}.`);
        }
        if (segOk) segments.push({ type: "L", x: seg.x as number, y: seg.y as number });
        else ok = false;
      } else if (seg.type === "C") {
        let segOk = true;
        const allowed = new Set(["type", "c1x", "c1y", "c2x", "c2y", "x", "y"]);
        for (const key of Object.keys(seg)) {
          if (!allowed.has(key)) {
            segOk = false;
            bad("MOTION_PARAM_INVALID", `${label} (C) contains field ${key}, which does not apply to a cubic Bezier segment.`);
          }
        }
        for (const key of ["c1x", "c1y", "c2x", "c2y", "x", "y"] as const) {
          if (!coordinate(seg[key])) {
            segOk = false;
            bad("MOTION_PARAM_INVALID", `${label}.${key} must be a finite number with absolute value at most ${MOTION_PATH_LIMIT}.`);
          }
        }
        if (segOk) {
          segments.push({
            type: "C",
            c1x: seg.c1x as number,
            c1y: seg.c1y as number,
            c2x: seg.c2x as number,
            c2y: seg.c2y as number,
            x: seg.x as number,
            y: seg.y as number,
          });
        } else ok = false;
      } else {
        ok = false;
        bad("MOTION_PARAM_INVALID", `${label}.type must be "L" (straight line) or "C" (cubic Bezier).`);
      }
    }
  }
  if (!ok) return null;
  const path: MotionPathDef = { origin: { ...origin }, segments };
  return { path, pathData: serializeMotionPath(origin, segments) };
}

/**
 * Validate authoring MotionSpec[] against a slide's resolved nodes and produce plain
 * serializable ScenePage.motion data. Invalid entries are reported as diagnostics and skipped;
 * valid entries keep their authored order.
 */
export function resolveSlideMotion(input: unknown, ctx: MotionResolveContext): MotionResolveResult {
  const diagnostics: Diagnostic[] = [];
  const animations: ResolvedMotion[] = [];
  const containers = ctx.containerIds ?? new Set<string>();
  const add = (code: string, message: string, nodeId?: string) => {
    diagnostics.push(diagnostic("error", code, message, { pageId: ctx.pageId, ...(nodeId ? { nodeId } : {}) }));
  };
  if (input === undefined) return { animations, diagnostics };
  if (!Array.isArray(input)) {
    add("MOTION_INVALID", "Motion input must resolve to an array of MotionSpec objects.");
    return { animations, diagnostics };
  }

  for (let index = 0; index < input.length; index++) {
    const raw: unknown = input[index];
    const where = `motion[${index}]`;
    if (!isPlainObject(raw)) {
      add("MOTION_INVALID", `${where} must be a MotionSpec object.`);
      continue;
    }
    const targetRaw = raw.target;
    const nodeId = typeof targetRaw === "string" && targetRaw.trim() ? targetRaw : undefined;
    let ok = true;
    const bad: Bad = (code, message) => {
      ok = false;
      add(code, `${where}：${message}`, nodeId);
    };

    if (!nodeId) {
      bad("MOTION_INVALID", "target must be a non-empty node id.");
    } else if (!ctx.nodeIds.has(nodeId)) {
      if (containers.has(nodeId)) {
        bad("MOTION_TARGET_UNSUPPORTED", `Target ${nodeId} is a layout container; animate its expanded visual nodes instead.`);
      } else {
        bad("MOTION_TARGET_MISSING", `Target node ${nodeId} is not present on this page.`);
      }
    } else if (ctx.unsupportedTargetReasons?.has(nodeId)) {
      bad("MOTION_TARGET_UNSUPPORTED", ctx.unsupportedTargetReasons.get(nodeId)!);
    }

    const effectRaw = raw.effect;
    if (!isOneOf(effectRaw, MOTION_EFFECTS)) {
      bad("MOTION_EFFECT_UNSUPPORTED", `Unsupported motion effect ${JSON.stringify(effectRaw)}; supported effects: ${MOTION_EFFECTS.join(", ")}.`);
      continue;
    }
    const effect = effectRaw;
    const info = MOTION_EFFECT_INFO[effect];

    // Unknown or irrelevant fields are rejected so typos never silently disable an option.
    const allowed = new Set<string>([...BASE_KEYS, ...EFFECT_PARAM_KEYS[effect]]);
    for (const key of Object.keys(raw)) {
      if (!allowed.has(key)) bad("MOTION_PARAM_INVALID", `Field ${key} does not apply to ${effect}.`);
    }

    let start: MotionStart = "onClick";
    if (raw.start !== undefined) {
      if (isOneOf(raw.start, MOTION_STARTS)) start = raw.start;
      else bad("MOTION_PARAM_INVALID", `start must be one of ${MOTION_STARTS.join(" / ")}.`);
    }

    let duration = info.defaultDuration;
    if (raw.duration !== undefined) {
      if (info.instant) {
        bad("MOTION_PARAM_INVALID", `${effect} is instantaneous and does not accept duration.`);
      } else if (!isFiniteNumber(raw.duration) || raw.duration < 1 || raw.duration > MOTION_MAX_TIME_MS) {
        bad("MOTION_PARAM_INVALID", `duration must be a finite number from 1 through ${MOTION_MAX_TIME_MS} milliseconds.`);
      } else {
        duration = Math.round(raw.duration);
      }
    }

    let delay = 0;
    if (raw.delay !== undefined) {
      if (!isFiniteNumber(raw.delay) || raw.delay < 0 || raw.delay > MOTION_MAX_TIME_MS) {
        bad("MOTION_PARAM_INVALID", `delay must be a finite number from 0 through ${MOTION_MAX_TIME_MS} milliseconds.`);
      } else {
        delay = Math.round(raw.delay);
      }
    }

    let extra: Partial<ResolvedMotion> = {};
    switch (effect) {
      case "flyIn": {
        let from: MotionEdge = "bottom";
        if (raw.from !== undefined) {
          if (isOneOf(raw.from, MOTION_EDGES)) from = raw.from;
          else bad("MOTION_PARAM_INVALID", `flyIn.from must be one of ${MOTION_EDGES.join(" / ")}.`);
        }
        extra = { from };
        break;
      }
      case "flyOut": {
        let to: MotionEdge = "bottom";
        if (raw.to !== undefined) {
          if (isOneOf(raw.to, MOTION_EDGES)) to = raw.to;
          else bad("MOTION_PARAM_INVALID", `flyOut.to must be one of ${MOTION_EDGES.join(" / ")}.`);
        }
        extra = { to };
        break;
      }
      case "wipe":
      case "wipeOut": {
        let direction: MotionDirection = "down";
        if (raw.direction !== undefined) {
          if (isOneOf(raw.direction, MOTION_DIRECTIONS)) direction = raw.direction;
          else bad("MOTION_PARAM_INVALID", `${effect}.direction must be one of ${MOTION_DIRECTIONS.join(" / ")}.`);
        }
        extra = { direction };
        break;
      }
      case "pulse": {
        let scale = 1.08;
        if (raw.scale !== undefined) {
          if (!isFiniteNumber(raw.scale) || raw.scale > 4 || Math.round(raw.scale * 100000) <= 100000) {
            bad("MOTION_PARAM_INVALID", "pulse.scale must be a finite number greater than 1 and at most 4 (a peak multiplier; 1.08 grows to 108% and returns).");
          } else {
            scale = raw.scale;
          }
        }
        extra = { scale };
        break;
      }
      case "grow": {
        let scale = 1.5;
        if (raw.scale !== undefined) {
          const by = isFiniteNumber(raw.scale) ? Math.round(raw.scale * 100000) : NaN;
          if (!isFiniteNumber(raw.scale) || by < 1000 || by > 1000000 || by === 100000) {
            bad("MOTION_PARAM_INVALID", "grow.scale must be from 0.01 through 10 and must not equal 1 (target multiplier; 0.5 shrinks to 50%, 1.5 grows to 150%).");
          } else {
            scale = raw.scale;
          }
        }
        extra = { scale };
        break;
      }
      case "spin": {
        let degrees = 360;
        if (raw.degrees !== undefined) {
          if (!isFiniteNumber(raw.degrees) || raw.degrees === 0 || Math.abs(raw.degrees) > 3600 || Math.round(raw.degrees * 60000) === 0) {
            bad("MOTION_PARAM_INVALID", "spin.degrees must be a non-zero finite number with absolute value at most 3600 (positive rotates clockwise).");
          } else {
            degrees = raw.degrees;
          }
        }
        extra = { degrees };
        break;
      }
      case "motionPath": {
        if (raw.path === undefined) {
          bad("MOTION_PARAM_INVALID", "motionPath requires path: { origin?, segments: [...] }.");
        } else {
          const parsed = parseMotionPath(raw.path, bad);
          if (parsed) extra = { path: parsed.path, pathData: parsed.pathData };
        }
        break;
      }
      default:
        break;
    }

    if (!ok || !nodeId) continue;
    const span = effect === "pulse" ? duration * 2 : duration;
    animations.push({ target: nodeId, effect, start, duration, delay, span, ...extra });
  }
  return { animations, diagnostics };
}
