import type { Px } from "@faslide/contracts";

export type MotionStart = "onClick" | "withPrevious" | "afterPrevious";

/** Entry edge for flyIn and exit edge for flyOut. */
export type MotionEdge = "top" | "right" | "bottom" | "left";

/** Travel direction of a wipe boundary; matches the native animEffect filter names. */
export type MotionDirection = "up" | "right" | "down" | "left";

/** Relative point in logical pixels from the node's layout position. */
export interface MotionPoint {
  x: Px;
  y: Px;
}

export type MotionPathSegment =
  | { type: "L"; x: Px; y: Px }
  | { type: "C"; c1x: Px; c1y: Px; c2x: Px; c2y: Px; x: Px; y: Px };

/**
 * Custom motion path relative to the node's layout position. Coordinates are logical pixel
 * offsets; the PPTX writer converts them to native OOXML slide fractions.
 */
export interface MotionPathDef {
  /** Starting offset; defaults to (0, 0) = the node's layout position. */
  origin?: MotionPoint;
  /** One or more straight or cubic-bezier segments, in drawing order. */
  segments: MotionPathSegment[];
}

/**
 * Native PowerPoint-compatible object animation.
 * Entrance: appear/fadeIn/flyIn/wipe/zoom · Emphasis: pulse/grow/spin ·
 * Exit: fadeOut/disappear/flyOut/wipeOut/zoomOut · Path: motionPath.
 */
export type MotionEffectName =
  | "appear"
  | "fadeIn"
  | "flyIn"
  | "wipe"
  | "zoom"
  | "pulse"
  | "grow"
  | "spin"
  | "fadeOut"
  | "disappear"
  | "flyOut"
  | "wipeOut"
  | "zoomOut"
  | "motionPath";

export interface MotionSpecBase {
  /** Target visual DocNode id on the same slide. */
  target: string;
  /** Start condition; defaults to "onClick". */
  start?: MotionStart;
  /** Delay in milliseconds before the effect starts within its beat. Defaults to 0. */
  delay?: number;
}

export type InstantMotionSpec = MotionSpecBase & {
  effect: "appear" | "disappear";
  duration?: never;
};

export type TimedMotionSpec = MotionSpecBase & (
  | { effect: "fadeIn" | "fadeOut" | "zoom" | "zoomOut"; duration?: number }
  | { effect: "flyIn"; from?: MotionEdge; duration?: number }
  | { effect: "flyOut"; to?: MotionEdge; duration?: number }
  | { effect: "wipe" | "wipeOut"; direction?: MotionDirection; duration?: number }
  | { effect: "pulse"; scale?: number; duration?: number }
  | { effect: "grow"; scale?: number; duration?: number }
  | { effect: "spin"; degrees?: number; duration?: number }
  | { effect: "motionPath"; path: MotionPathDef; duration?: number }
);

export type MotionSpec = InstantMotionSpec | TimedMotionSpec;

export type MotionCategory = "entrance" | "emphasis" | "exit" | "path";

/** Normalized, serializable animation stored in ScenePage.motion. */
export interface ResolvedMotion {
  target: string;
  effect: MotionEffectName;
  start: MotionStart;
  /** Effective single-play duration in ms; 1 for instant appear/disappear. */
  duration: number;
  /** Start delay in ms inside the effect's beat. */
  delay: number;
  /** Total time occupied on the timeline, including intrinsic auto-reverse (pulse = 2 × duration). */
  span: number;
  from?: MotionEdge;
  to?: MotionEdge;
  direction?: MotionDirection;
  scale?: number;
  degrees?: number;
  path?: MotionPathDef;
}

export interface SceneMotion {
  animations: ResolvedMotion[];
}
