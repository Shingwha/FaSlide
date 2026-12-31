import type { MotionKeyframe, MotionPrimitive } from "./primitives";
import type { MotionParams, MotionEffectId } from "./params";
import type { MotionCategory, MotionEdge, MotionGallery } from "./types";

/** PowerPoint preset metadata written on the effect's `<p:cTn>` element. */
export interface MotionPresetMeta {
  presetClass: "entr" | "exit" | "emph" | "path";
  presetId: number;
  presetSubtype: number;
}

export interface MotionEffectDef<P> {
  /** Gallery the effect lives in; "dual" = PowerPoint reuses the preset name in entrance and exit (picked by `category`). */
  gallery: MotionCategory | "dual";
  /** Default single-play duration in milliseconds. */
  defaultDuration: number;
  /** Instant effects only toggle visibility. */
  instant?: boolean;
  /** Effects that oscillate by design (pulse, teeter) always auto-reverse. */
  intrinsicAutoReverse?: boolean;
  preset(params: P): MotionPresetMeta;
  /** Primitive composition of the effect; `duration` is the resolved effect duration in ms. */
  behaviors(params: P, duration: number): MotionPrimitive[];
}

const EDGE_SUBTYPE: Record<MotionEdge, number> = { top: 1, right: 2, bottom: 4, left: 8 };
const SPLIT_SUBTYPE = { "horizontal-in": 26, "horizontal-out": 42, "vertical-in": 21, "vertical-out": 37 } as const;
const WIPE_SUBTYPE: Record<MotionEdge, number> = { top: 1, right: 2, bottom: 4, left: 8 };
const WIPE_FILTER: Record<MotionEdge, string> = { top: "up", right: "right", bottom: "down", left: "left" };

const galleryClass = (category: MotionGallery): "entr" | "exit" => (category === "exit" ? "exit" : "entr");
const preset = (presetClass: MotionPresetMeta["presetClass"], presetId: number, presetSubtype = 0): MotionPresetMeta => ({
  presetClass,
  presetId,
  presetSubtype,
});

const visible = (): MotionPrimitive => ({ kind: "set", attr: "style.visibility", value: "visible" });
const hidden = (): MotionPrimitive => ({ kind: "set", attr: "style.visibility", value: "hidden" });
/** Exit effects hide the shape one millisecond before the effect ends, like PowerPoint. */
const hiddenAtEnd = (duration: number): MotionPrimitive => ({
  kind: "set",
  attr: "style.visibility",
  value: "hidden",
  timing: { delay: Math.max(0, duration - 1) },
});
const filter = (transition: "in" | "out", value: string): MotionPrimitive => ({ kind: "filter", transition, filter: value });
const animate = (
  attr: string,
  keyframes: readonly MotionKeyframe[],
  options: { additive?: boolean; hold?: boolean; delay?: number; duration?: number } = {},
): MotionPrimitive => ({
  kind: "animate",
  attr,
  keyframes,
  ...(options.additive ? { additive: true } : {}),
  ...(options.hold === false || options.delay !== undefined || options.duration !== undefined
    ? {
        timing: {
          ...(options.hold === false ? { hold: false } : {}),
          ...(options.delay !== undefined ? { delay: options.delay } : {}),
          ...(options.duration !== undefined ? { duration: options.duration } : {}),
        },
      }
    : {}),
});

/** Off-slide edge formulas for fly / float: entrance moves from the edge to the layout position, exit reverses. */
function edgeMotion(edge: MotionEdge, direction: "in" | "out", distance: string): { x: [string, string]; y: [string, string] } {
  const axis = edge === "left" || edge === "right" ? "x" : "y";
  const near = edge === "top" || edge === "left" ? "-" : "+";
  const mark = direction === "in" ? "#" : "";
  const displaced = `${mark}ppt_${axis}${near}${distance}`;
  const rest = `${mark}ppt_${axis}`;
  if (direction === "in") {
    return axis === "x" ? { x: [displaced, rest], y: ["#ppt_y", "#ppt_y"] } : { x: ["#ppt_x", "#ppt_x"], y: [displaced, rest] };
  }
  return axis === "x" ? { x: ["ppt_x", displaced], y: ["ppt_y", "ppt_y"] } : { x: ["ppt_x", "ppt_x"], y: ["ppt_y", displaced] };
}

/** PowerPoint's fly moves from just outside the slide edge. */
function flyBehaviors(edge: MotionEdge, direction: "in" | "out", duration: number): MotionPrimitive[] {
  const off = { top: "0-#ppt_h/2", bottom: "1+#ppt_h/2", left: "0-#ppt_w/2", right: "1+#ppt_w/2" }[edge];
  const isVertical = edge === "top" || edge === "bottom";
  const exitOff = off.replace(/#/g, "");
  const moveX = direction === "in" ? (isVertical ? ["#ppt_x", "#ppt_x"] : [off, "#ppt_x"]) : isVertical ? ["ppt_x", "ppt_x"] : ["ppt_x", exitOff];
  const moveY = direction === "in" ? (isVertical ? [off, "#ppt_y"] : ["#ppt_y", "#ppt_y"]) : isVertical ? ["ppt_y", exitOff] : ["ppt_y", "ppt_y"];
  const move = (attr: string, frames: string[]): MotionPrimitive =>
    animate(attr, frames.map((value, index) => ({ at: index, value })), { additive: true, hold: direction === "in" });
  if (direction === "in") return [visible(), move("ppt_x", moveX), move("ppt_y", moveY)];
  return [move("ppt_x", moveX), move("ppt_y", moveY), hiddenAtEnd(duration)];
}

/** Float: fade plus a short 10% slide drift along the chosen edge (PowerPoint's Float adds a rotation swing). */
function floatBehaviors(edge: MotionEdge, direction: "in" | "out", duration: number): MotionPrimitive[] {
  const motion = edgeMotion(edge, direction, "0.1");
  const move = (attr: string, frames: [string, string]): MotionPrimitive =>
    animate(attr, frames.map((value, index) => ({ at: index, value })), { additive: true, hold: direction === "in" });
  if (direction === "in") return [visible(), filter("in", "fade"), move("ppt_x", motion.x), move("ppt_y", motion.y)];
  return [filter("out", "fade"), move("ppt_x", motion.x), move("ppt_y", motion.y), hiddenAtEnd(duration)];
}

/** Every supported animation effect, keyed by its PowerPoint gallery name in camelCase. */
export const MOTION_EFFECTS = {
  appear: {
    gallery: "entrance",
    defaultDuration: 1,
    instant: true,
    preset: () => preset("entr", 1),
    behaviors: () => [visible()],
  },
  disappear: {
    gallery: "exit",
    defaultDuration: 1,
    instant: true,
    preset: () => preset("exit", 1),
    behaviors: () => [hidden()],
  },
  fade: {
    gallery: "dual",
    defaultDuration: 500,
    preset: ({ category }) => preset(galleryClass(category), 10),
    behaviors: ({ category }, duration) =>
      category === "exit" ? [filter("out", "fade"), hiddenAtEnd(duration)] : [visible(), filter("in", "fade")],
  },
  flyIn: {
    gallery: "entrance",
    defaultDuration: 500,
    preset: ({ from }) => preset("entr", 2, EDGE_SUBTYPE[from]),
    behaviors: ({ from }, duration) => flyBehaviors(from, "in", duration),
  },
  flyOut: {
    gallery: "exit",
    defaultDuration: 500,
    preset: ({ to }) => preset("exit", 2, EDGE_SUBTYPE[to]),
    behaviors: ({ to }, duration) => flyBehaviors(to, "out", duration),
  },
  floatIn: {
    gallery: "entrance",
    defaultDuration: 1000,
    preset: () => preset("entr", 30),
    behaviors: ({ from }, duration) => floatBehaviors(from, "in", duration),
  },
  floatOut: {
    gallery: "exit",
    defaultDuration: 1000,
    preset: () => preset("exit", 30),
    behaviors: ({ to }, duration) => floatBehaviors(to, "out", duration),
  },
  split: {
    gallery: "dual",
    defaultDuration: 500,
    preset: ({ category, orientation, variant }) => preset(galleryClass(category), 16, SPLIT_SUBTYPE[`${orientation}-${variant}`]),
    behaviors: ({ category, orientation, variant }, duration) => {
      const value = `barn(${variant}${orientation === "horizontal" ? "Horizontal" : "Vertical"})`;
      return category === "exit" ? [filter("out", value), hiddenAtEnd(duration)] : [visible(), filter("in", value)];
    },
  },
  wipe: {
    gallery: "dual",
    defaultDuration: 500,
    preset: ({ category, from }) => preset(galleryClass(category), 22, WIPE_SUBTYPE[from]),
    behaviors: ({ category, from }, duration) => {
      const value = `wipe(${WIPE_FILTER[from]})`;
      return category === "exit" ? [filter("out", value), hiddenAtEnd(duration)] : [visible(), filter("in", value)];
    },
  },
  wheel: {
    gallery: "dual",
    defaultDuration: 2000,
    preset: ({ category, spokes }) => preset(galleryClass(category), 21, spokes),
    behaviors: ({ category, spokes }, duration) => {
      const value = `wheel(${spokes})`;
      return category === "exit" ? [filter("out", value), hiddenAtEnd(duration)] : [visible(), filter("in", value)];
    },
  },
  zoom: {
    gallery: "dual",
    defaultDuration: 500,
    preset: ({ category }) => preset(galleryClass(category), 23, 16),
    behaviors: ({ category }, duration) => {
      const size = (attr: "ppt_w" | "ppt_h", direction: "in" | "out"): MotionPrimitive =>
        direction === "in"
          ? animate(attr, [{ at: 0, value: "0", float: true }, { at: 1, value: `#${attr}` }])
          : animate(attr, [{ at: 0, value: attr }, { at: 1, value: `4*${attr}` }], { hold: false });
      return category === "exit"
        ? [size("ppt_w", "out"), size("ppt_h", "out"), hiddenAtEnd(duration)]
        : [visible(), size("ppt_w", "in"), size("ppt_h", "in")];
    },
  },
  pulse: {
    gallery: "emphasis",
    defaultDuration: 500,
    intrinsicAutoReverse: true,
    preset: () => preset("emph", 6),
    behaviors: ({ scale }) => [{ kind: "scale", by: scale }],
  },
  teeter: {
    gallery: "emphasis",
    defaultDuration: 1000,
    preset: () => preset("emph", 32),
    behaviors: ({ degrees }, duration) => {
      const swing = (byDegrees: number, delay: number, span: number): MotionPrimitive => ({
        kind: "rotate",
        byDegrees,
        timing: { delay: Math.round(delay * duration), duration: Math.max(1, Math.round(span * duration)) },
      });
      return [
        swing(degrees / 2, 0, 0.1),
        swing(-degrees, 0.2, 0.2),
        swing(degrees, 0.4, 0.2),
        swing(-degrees, 0.6, 0.2),
        swing(degrees / 2, 0.8, 0.2),
      ];
    },
  },
  spin: {
    gallery: "emphasis",
    defaultDuration: 2000,
    preset: () => preset("emph", 8),
    behaviors: ({ degrees }) => [{ kind: "rotate", byDegrees: degrees }],
  },
  growShrink: {
    gallery: "emphasis",
    defaultDuration: 2000,
    preset: () => preset("emph", 6),
    behaviors: ({ scale }) => [{ kind: "scale", by: scale }],
  },
  transparency: {
    gallery: "emphasis",
    defaultDuration: 500,
    preset: () => preset("emph", 9),
    behaviors: ({ transparency }) => [
      { kind: "animate", attr: "style.opacity", keyframes: [{ at: 0, value: "1" }, { at: 1, value: String(1 - transparency) }] },
    ],
  },
  fillColor: {
    gallery: "emphasis",
    defaultDuration: 2000,
    preset: () => preset("emph", 1, 2),
    behaviors: ({ color }) => [
      { kind: "color", attr: "fillcolor", to: color },
      { kind: "set", attr: "fill.type", value: "solid" },
      { kind: "set", attr: "fill.on", value: "true" },
    ],
  },
  fontColor: {
    gallery: "emphasis",
    defaultDuration: 2000,
    preset: () => preset("emph", 3, 2),
    behaviors: ({ color }) => [{ kind: "color", attr: "style.color", to: color, overrideChildStyle: true }],
  },
  blink: {
    gallery: "emphasis",
    defaultDuration: 500,
    preset: () => preset("emph", 11),
    behaviors: () => [
      {
        kind: "animate",
        attr: "style.visibility",
        valueType: "str",
        discrete: true,
        keyframes: [
          { at: 0, value: "visible" },
          { at: 0.5, value: "hidden" },
          { at: 1, value: "visible" },
        ],
      },
    ],
  },
  motionPath: {
    gallery: "path",
    defaultDuration: 2000,
    preset: () => preset("path", 0),
    behaviors: ({ path, rotateAlongPath }) => [{ kind: "motion", path, rotateAlongPath }],
  },
} satisfies { [K in MotionEffectId]: MotionEffectDef<MotionParams[K]> };

export const MOTION_EFFECT_IDS = Object.keys(MOTION_EFFECTS) as MotionEffectId[];

export interface AnyMotionEffectDef extends MotionEffectDef<Record<string, any>> {}

/** Untyped view for callers that dispatch on a runtime effect id. */
export function motionEffect(effect: MotionEffectId): AnyMotionEffectDef {
  return MOTION_EFFECTS[effect] as unknown as AnyMotionEffectDef;
}
