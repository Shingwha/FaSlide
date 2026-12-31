import type { Px } from "../units";

/** How an animation starts relative to the slide's click sequence. */
export type MotionStart = "onClick" | "withPrevious" | "afterPrevious";

/** PowerPoint animation gallery an effect belongs to. */
export type MotionCategory = "entrance" | "exit" | "emphasis" | "path";

/** Entrance/exit gallery for presets PowerPoint names identically in both galleries. */
export type MotionGallery = "entrance" | "exit";

/** Side an object enters from / exits to. */
export type MotionEdge = "top" | "right" | "bottom" | "left";

/** Travel direction for path presets. */
export type MotionDirection = "up" | "right" | "down" | "left";

export const MOTION_STARTS: readonly MotionStart[] = ["onClick", "withPrevious", "afterPrevious"];
export const MOTION_EDGES: readonly MotionEdge[] = ["top", "right", "bottom", "left"];
export const MOTION_DIRECTIONS: readonly MotionDirection[] = ["up", "right", "down", "left"];
/** Upper bound for duration and delay, in milliseconds. */
export const MOTION_MAX_TIME_MS = 600_000;
/** Upper bound for finite repeat counts. */
export const MOTION_MAX_REPEAT = 1000;

/** Relative point in logical pixels from the node's layout position. */
export interface MotionPoint {
  x: Px;
  y: Px;
}

export type MotionPathSegment =
  | { type: "L"; x: Px; y: Px }
  | { type: "C"; c1x: Px; c1y: Px; c2x: Px; c2y: Px; x: Px; y: Px };

/** Resolved motion path: origin offset plus straight and cubic Bezier segments. */
export interface MotionPathDef {
  origin: MotionPoint;
  segments: MotionPathSegment[];
}

/** Authoring input for `motionPath`: a preset generator or an explicit path. */
export type MotionPathInput =
  | { type: "custom"; origin?: MotionPoint; segments: readonly MotionPathSegment[] }
  | { type: "line"; direction: MotionDirection; distance: number }
  | { type: "arc"; width: number; height: number; direction?: "clockwise" | "counterclockwise" }
  | { type: "turn"; direction: MotionDirection; turn?: "left" | "right"; distance: number }
  | { type: "circle"; radius: number; startAngle?: number; sweep?: number };

/** Smooth start/end fractions (0..1) mapped to OOXML accel/decel. */
export interface MotionEasing {
  accel: number;
  decel: number;
}

export interface MotionTiming {
  start: MotionStart;
  delay: number;
  duration: number;
  repeat: number | "untilEndOfSlide";
  autoReverse: boolean;
  rewind: boolean;
  easing: MotionEasing;
}
