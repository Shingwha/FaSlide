import type { MotionEasing, MotionEffectId, MotionGroup, MotionParams, MotionStart } from "@faslide/contracts";

export type { MotionEasing, MotionEffectId, MotionNodeType, MotionPathDef, MotionPathSegment, MotionPoint, MotionStart } from "@faslide/contracts";

/** Fully resolved timing of one object animation. */
export interface MotionTimingDef {
  start: MotionStart;
  /** Delay in milliseconds before the effect starts within its beat. */
  delay: number;
  /** Effective single-play duration in milliseconds; 1 for instant appear/disappear. */
  duration: number;
  repeat: number | "untilEndOfSlide";
  autoReverse: boolean;
  /** Rewind when done playing (`fill="remove"` instead of `fill="hold"`). */
  rewind: boolean;
  easing: MotionEasing;
}

/** Discriminated effect instance: PowerPoint preset id plus its resolved parameters. */
export type MotionEffectInstance = {
  [K in MotionEffectId]: { target: string; effect: K; params: MotionParams[K] };
}[MotionEffectId];

/** Normalized authoring animation stored in SlideDoc.animations. */
export type MotionSpec = MotionTimingDef & MotionEffectInstance;

/** Resolved animation ready for scheduling and serialization; `span` is computed once by the compiler. */
export type ResolvedMotion = MotionSpec & { span: number };

export type ResolvedMotionGroup = MotionGroup<ResolvedMotion>;

/** Scheduled main-sequence timeline stored in ScenePage.motion. */
export interface SceneMotion {
  groups: ResolvedMotionGroup[];
}
