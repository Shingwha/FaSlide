import type { HexColor } from "../values/color";
import type { MotionPathDef } from "./types";

/** Optional per-behavior timing overrides; defaults come from the effect's resolved timing. */
export interface MotionPrimitiveTiming {
  /** Start offset from the effect start, in milliseconds. */
  delay?: number;
  /** Behavior duration in milliseconds. */
  duration?: number;
  /** 0..1 fraction of the behavior duration. */
  accel?: number;
  decel?: number;
  /** Whether the behavior keeps its final state (`fill="hold"`). */
  hold?: boolean;
}

export interface MotionKeyframe {
  /** Normalized time in [0, 1]. */
  at: number;
  /** OOXML formula string, e.g. `#ppt_x` or `#ppt_x+0.1`. */
  value: string;
  /** Emit `<p:fltVal>` instead of `<p:strVal>`. */
  float?: boolean;
}

/**
 * Closed set of PowerPoint timing behaviors. Every animation preset is composed from
 * these primitives; the PPTX writer implements one serializer per kind.
 */
export type MotionPrimitive =
  | { kind: "set"; attr: string; value: string; timing?: MotionPrimitiveTiming }
  | {
      kind: "filter";
      transition?: "in" | "out";
      filter: string;
      prLst?: string;
      rctx?: "IE";
      timing?: MotionPrimitiveTiming;
    }
  | {
      kind: "animate";
      attr: string;
      keyframes: readonly MotionKeyframe[];
      valueType?: "num" | "str";
      discrete?: boolean;
      additive?: boolean;
      overrideChildStyle?: boolean;
      timing?: MotionPrimitiveTiming;
    }
  | { kind: "scale"; by: number; timing?: MotionPrimitiveTiming }
  | { kind: "rotate"; byDegrees: number; timing?: MotionPrimitiveTiming }
  | {
      kind: "color";
      attr: "fillcolor" | "style.color";
      to: HexColor;
      overrideChildStyle?: boolean;
      timing?: MotionPrimitiveTiming;
    }
  | { kind: "motion"; path: MotionPathDef; rotateAlongPath?: boolean; timing?: MotionPrimitiveTiming };
